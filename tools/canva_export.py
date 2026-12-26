# /// script
# requires-python = ">=3.10"
# dependencies = ["playwright>=1.50"]
# ///
"""Saves a Canva design with its animations and page transitions as a zip that plays offline.

    uv run tools/canva_export.py "https://www.canva.com/design/.../view"

The link has to work for anyone (Share > Public view link). Only use it for designs that are yours.
It needs Chrome, Chromium or Edge. Unpack the zip and open index.html, the arrow keys change the page.
"""

import argparse
import base64
import hashlib
import json
import mimetypes
import os
import re
import shutil
import sys
import zipfile
from pathlib import Path
from urllib.parse import urljoin, urlparse

# The Node that comes with Playwright does not start on NixOS
if "PLAYWRIGHT_NODEJS_PATH" not in os.environ and shutil.which("node"):
    os.environ["PLAYWRIGHT_NODEJS_PATH"] = shutil.which("node")

from playwright.sync_api import Error, sync_playwright  # noqa: E402

# Runs in the page before Canva does. Every element gets a number, and every change to it is written down with its time.
RECORDER = r"""
(() => {
  const blobs = new Map(), fonts = []
  const createObjectURL = URL.createObjectURL
  URL.createObjectURL = (blob) => {
    const url = createObjectURL.call(URL, blob)
    if (blob instanceof Blob) blobs.set(url, blob)
    return url
  }
  const toBase64 = (blob) => new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve([blob.type, reader.result.split(',')[1] ?? ''])
    reader.onerror = reject
    reader.readAsDataURL(blob)
  })
  window.FontFace = class extends FontFace {
    constructor(family, source, descriptors = {}) {
      super(family, source, descriptors)
      fonts.push({ family, source: typeof source === 'string' ? source : new Blob([source], { type: 'font/woff2' }), descriptors })
    }
  }

  const SKIP = new Set(['SCRIPT', 'IFRAME', 'OBJECT', 'EMBED', 'NOSCRIPT', 'LINK'])
  // Files opened from a disk can't have crossorigin
  const IGNORED = /^(on.*|crossorigin)$/i
  let ids = new WeakMap(), count = 0, stage = null, start = 0, recording = null, lastMove = 0

  const describe = (node) => {
    if (node.nodeType === Node.TEXT_NODE) {
      ids.set(node, ++count)
      return { i: count, x: node.data }
    }
    if (node.nodeType !== Node.ELEMENT_NODE || SKIP.has(node.tagName)) return null
    ids.set(node, ++count)
    const saved = { i: count, t: node.localName }
    if (node.namespaceURI !== 'http://www.w3.org/1999/xhtml') saved.n = node.namespaceURI
    const attributes = [...node.attributes].filter(({ name }) => !IGNORED.test(name)).map(({ name, value }) => [name, value])
    if (node.tagName === 'VIDEO' && node.currentSrc && !node.getAttribute('src')) attributes.push(['src', node.currentSrc])
    if (attributes.length) saved.a = attributes
    const children = [...node.childNodes].map(describe).filter(Boolean)
    if (children.length) saved.c = children
    return saved
  }
  const forget = (node) => {
    ids.delete(node)
    node.childNodes.forEach(forget)
  }

  const onChanges = (changes) => {
    const parents = new Set(), attributes = new Map(), texts = new Set()
    for (const { type, target, attributeName, removedNodes } of changes) {
      if (type === 'childList') {
        parents.add(target)
        removedNodes.forEach((node) => node.isConnected || forget(node))
      } else if (type === 'characterData') texts.add(target)
      else attributes.set(target, (attributes.get(target) ?? new Set()).add(attributeName))
    }
    if (!recording) return
    const time = Math.round(performance.now() - start)
    const known = (node) => ids.has(node) && node.isConnected
    for (const [node, names] of attributes)
      if (known(node)) for (const name of names) if (!IGNORED.test(name)) {
        recording.push([time, 'a', ids.get(node), name, node.getAttribute(name)])
        if (name === 'style') lastMove = performance.now()
      }
    for (const node of texts) if (known(node)) recording.push([time, 't', ids.get(node), node.data])
    for (const node of parents) if (known(node))
      recording.push([time, 'c', ids.get(node), [...node.childNodes].map((child) => ids.get(child) ?? describe(child)).filter(Boolean)])
  }
  const observer = new MutationObserver(onChanges)

  window.canvaRecorder = {
    /** Starts a new recording from what is on the screen now. */
    begin() {
      onChanges(observer.takeRecords())
      ids = new WeakMap()
      count = 0
      const html = describe(stage)
      recording = []
      start = lastMove = performance.now()
      return html
    },
    end() {
      onChanges(observer.takeRecords())
      const events = recording
      recording = null
      return events
    },
    quietFor: () => performance.now() - lastMove,
    stage: () => stage && { width: stage.clientWidth, height: stage.clientHeight, canvases: stage.querySelectorAll('canvas').length },
    /** The classes around the slides, because the styles of Canva depend on them. */
    around() {
      const chain = []
      for (let node = stage.parentElement; node; node = node.parentElement) chain.unshift({ tag: node.localName, class: node.className, style: node.getAttribute('style') ?? '' })
      return chain
    },
    styles: () => [...document.styleSheets, ...document.adoptedStyleSheets].map((sheet) => {
      if (sheet.href) return { href: sheet.href }
      try {
        return { css: [...sheet.cssRules].map((rule) => rule.cssText).join('\n') }
      } catch {
        return { css: '' }
      }
    }),
    fonts: () => Promise.all(fonts.map(async ({ family, source, descriptors }) => ({ family, descriptors, ...(typeof source === 'string' ? { source } : { data: (await toBase64(source))[1] }) }))),
    fetchAll: (urls) => Promise.all(urls.map(async (url) => {
      try {
        if (blobs.has(url)) return await toBase64(blobs.get(url))
        const response = await fetch(url, { signal: AbortSignal.timeout(8000) })
        return response.ok ? await toBase64(await response.blob()) : null
      } catch {
        return null
      }
    })),
  }

  // The first page moves while it loads, so its recording has to start on its own
  const waiting = new MutationObserver(() => {
    const main = document.querySelector('main')
    if (!main) return
    waiting.disconnect()
    stage = main
    observer.observe(stage, { subtree: true, childList: true, attributes: true, characterData: true })
    window.canvaFirst = window.canvaRecorder.begin()
  })
  waiting.observe(document, { subtree: true, childList: true })
})()
"""

PLAYER = r"""<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>__TITLE__</title>
    <link rel="stylesheet" href="canva.css" />
    <style>
      html, body { width: 100%; height: 100%; margin: 0; overflow: hidden; background: #000; }
      #player { position: fixed; top: 50%; left: 50%; overflow: hidden; transform-origin: 0 0; user-select: none; }
      #player * { cursor: default; pointer-events: none; }
    </style>
  </head>
  <body>
    <div id="player"></div>
    <script src="slides.js"></script>
    <script>
      const { width, height, around, steps } = window.CANVA
      const player = document.getElementById('player')
      player.style.width = width + 'px'
      player.style.height = height + 'px'
      const fit = () => {
        const scale = Math.min(innerWidth / width, innerHeight / height)
        player.style.transform = `scale(${scale}) translate(-50%, -50%)`
      }
      addEventListener('resize', fit)
      fit()

      let inside = player
      for (const { tag, class: name, style } of around) {
        if (tag === 'html' || tag === 'body') {
          if (name) document.documentElement.classList.add(...name.split(/\s+/).filter(Boolean))
          continue
        }
        const box = document.createElement('div')
        box.className = name
        box.style.cssText = style
        inside.append(box)
        inside = box
      }

      let nodes = new Map()
      const setAttribute = (node, name, value) => {
        if (value === null) node.removeAttribute(name)
        else if (name.startsWith('xlink:')) node.setAttributeNS('http://www.w3.org/1999/xlink', name, value)
        else node.setAttribute(name, value)
      }
      const build = (saved) => {
        let node
        if (saved.x !== undefined) node = document.createTextNode(saved.x)
        else {
          node = saved.n ? document.createElementNS(saved.n, saved.t) : document.createElement(saved.t)
          for (const [name, value] of saved.a ?? []) setAttribute(node, name, value)
          if (saved.t === 'video') Object.assign(node, { muted: true, loop: true, autoplay: true, playsInline: true })
          node.append(...(saved.c ?? []).map(build))
        }
        nodes.set(saved.i, node)
        return node
      }
      const apply = ([, kind, id, first, second]) => {
        const node = nodes.get(id)
        if (!node) return
        if (kind === 'a') setAttribute(node, first, second)
        else if (kind === 't') node.data = first
        else {
          const children = first.map((child) => (typeof child === 'number' ? nodes.get(child) : build(child))).filter(Boolean)
          for (const child of [...node.childNodes]) if (!children.includes(child)) child.remove()
          children.forEach((child, index) => node.childNodes[index] !== child && node.insertBefore(child, node.childNodes[index] ?? null))
        }
      }

      let step = -1, frame = 0
      function show(next, animate = true) {
        if (next < 0 || next >= steps.length) return
        cancelAnimationFrame(frame)
        step = next
        const { start, events } = steps[step]
        nodes = new Map()
        inside.replaceChildren(build(start))
        history.replaceState(null, '', '#' + steps[step].page)
        let done = 0
        if (!animate) return events.forEach(apply)
        let began
        const play = (now) => {
          began ??= now
          while (done < events.length && events[done][0] <= now - began) apply(events[done++])
          if (done < events.length) frame = requestAnimationFrame(play)
        }
        frame = requestAnimationFrame(play)
      }
      const open = (animate) => show(Math.max(0, steps.findIndex(({ page }) => page === Number(location.hash.slice(1)))), animate)

      addEventListener('hashchange', () => open(true))
      addEventListener('click', () => show(step + 1))
      addEventListener('keydown', ({ key }) => {
        if (['ArrowRight', 'ArrowDown', 'PageDown', ' ', 'Enter'].includes(key)) show(step + 1)
        if (['ArrowLeft', 'ArrowUp', 'PageUp'].includes(key)) show(step - 1, false)
        if (key === 'Home') show(0)
        if (key === 'f') document.documentElement.requestFullscreen()
      })
      document.fonts.ready.then(() => open(true))
    </script>
  </body>
</html>
"""

URL_IN_CSS = re.compile(r"""url\(\s*(['"]?)(.*?)\1\s*\)""")
ADDRESS = re.compile(r"""(?:https?:|blob:https?:)//(?:(?!&quot;)[^\s"'()<>\\])+""")
FONT_FACE = re.compile(r"@font-face\s*{[^}]*}")
TYPES = {"image/webp": ".webp", "image/svg+xml": ".svg", "font/woff2": ".woff2", "font/woff": ".woff", "video/mp4": ".mp4", "image/jpeg": ".jpg"}


def squeeze(events, longest=400):
    """The first page is recorded while it loads. This takes out the time where it only waited for the internet."""
    saved, before = 0, 0
    for event in events:
        saved += max(0, event[0] - before - longest)
        before = event[0]
        event[0] -= saved
    return events


def main():
    parser = argparse.ArgumentParser(description="Saves a Canva design with its animations as a zip that plays offline.")
    parser.add_argument("link", help="public view link of the design")
    parser.add_argument("-o", "--output", type=Path, help="name of the zip (default: the title of the design)")
    parser.add_argument("--longest", type=float, default=12, help="seconds to record a page that never stops moving (default: 12)")
    parser.add_argument("--browser", default=os.environ.get("CHROME_PATH"), help="path of Chrome, Chromium or Edge")
    options = parser.parse_args()

    link = urlparse(options.link)
    match = re.match(r"/design/([\w-]+)/([\w-]+)/", link.path + "/")
    if link.scheme != "https" or link.hostname not in ("www.canva.com", "canva.com") or not match or match[2] == "edit":
        sys.exit("This is not a public Canva link. In Canva: Share > Public view link.")

    path = options.browser or next(filter(None, map(shutil.which, ("google-chrome", "google-chrome-stable", "chromium", "chromium-browser"))), None)
    with sync_playwright() as playwright:
        browser = None
        for how in [{"executable_path": path}] if path else [{"channel": "chrome"}, {"channel": "msedge"}, {}]:
            try:
                browser = playwright.chromium.launch(**how)
                break
            except Error:
                pass
        if not browser:
            sys.exit("No browser found. Install Chrome, or give its path with --browser.")
        context = browser.new_context(viewport={"width": 1600, "height": 900}, locale="en-US")
        page = context.new_page()
        page.add_init_script(RECORDER)
        loaded = []
        page.on("response", loaded.append)
        page.goto(f"https://www.canva.com/design/{match[1]}/{match[2]}/view?embed", wait_until="domcontentloaded")
        next_button = page.get_by_role("button", name="Next page")
        try:
            next_button.wait_for(timeout=30_000)
        except Error:
            sys.exit("The design did not open. Check that the link works in a private window.")
        title = page.title()

        def settle():
            page.wait_for_timeout(700)
            for _ in range(int(options.longest * 5)):
                if page.evaluate("canvaRecorder.quietFor()") > 1200:
                    return
                page.wait_for_timeout(200)
            print("  this page never stops moving, so only the start is saved", flush=True)

        files = {}

        def keep_files():
            """What the browser has loaded since the last time. It forgets old files, so this runs after every page."""
            while loaded:
                response = loaded.pop()
                if response.ok and response.request.resource_type in ("image", "font", "stylesheet", "media"):
                    try:
                        files[response.url] = response.headers.get("content-type", "").split(";")[0], response.body()
                    except Error:
                        pass

        def number():
            found = re.search(r"(\d+)\s*/\s*(\d+)", page.locator("footer").last.inner_text())
            return (int(found[1]), int(found[2])) if found else (len(steps) + 1, 0)

        steps = []
        page.wait_for_load_state("networkidle")
        settle()
        steps.append({"page": 1, "start": page.evaluate("canvaFirst"), "events": squeeze(page.evaluate("canvaRecorder.end()"))})
        keep_files()
        print(f"{title}: {number()[1]} pages\npage 1", flush=True)
        while next_button.is_enabled() and next_button.get_attribute("aria-disabled") != "true" and len(steps) < 500:
            start = page.evaluate("canvaRecorder.begin()")
            next_button.evaluate("(button) => button.click()")
            settle()
            steps.append({"page": number()[0], "start": start, "events": page.evaluate("canvaRecorder.end()")})
            keep_files()
            print(f"page {steps[-1]['page']}", flush=True)

        size = page.evaluate("canvaRecorder.stage()")
        if size["canvases"]:
            print("Some parts are drawn in a way that can't be recorded, so they may be missing.")
        around = page.evaluate("canvaRecorder.around()")
        sheets = page.evaluate("canvaRecorder.styles()")
        fonts = page.evaluate("canvaRecorder.fonts()")
        content = json.dumps({**size, "around": around, "steps": steps}, ensure_ascii=False, separators=(",", ":"))
        in_content = {address for address in ADDRESS.findall(content) if "www.w3.org" not in address}
        used = {name.strip(" '\"\\").lower() for family in re.findall(r"font-family:([^;}]+)", content) for name in family.split(",")}

        def needed(font_face):
            family = re.search(r"font-family:\s*([^;}]+)", font_face[0])
            return font_face[0] if family and family[1].strip(" '\"").lower() in used else ""

        # Canva has many fonts for its own buttons, those stay out
        css = []
        for sheet in sheets:
            text = sheet.get("css")
            if text is None:
                text = files[sheet["href"]][1].decode("utf-8", "replace") if sheet["href"] in files else ""
            css.append((FONT_FACE.sub(needed, text), sheet.get("href", page.url)))
        for font in fonts:
            source = font.get("source") or f"url(data:font/woff2;base64,{font['data']})"
            family = font["family"].strip("'\"")
            details = "".join(f"font-{name}:{value};" for name, value in font["descriptors"].items() if name in ("weight", "style", "stretch"))
            css.append((FONT_FACE.sub(needed, f'@font-face{{font-family:"{family}";src:{source};{details}}}'), page.url))

        def is_file(address):
            return address and not address.startswith(("data:", "#"))

        in_css = {urljoin(place, found[2]) for text, place in css for found in URL_IN_CSS.finditer(text) if is_file(found[2])}
        missing = []
        # A file from the styles that the browser never loaded was not on any page
        rest = [address for address in in_content if address not in files]
        for address, result in zip(rest, page.evaluate("(urls) => canvaRecorder.fetchAll(urls)", rest)):
            if result:
                files[address] = result[0], base64.b64decode(result[1])
            else:
                missing.append(address)
        browser.close()

    names = {}
    for address in (in_content | in_css) & files.keys():
        kind, data = files[address]
        ending = TYPES.get(kind) or Path(urlparse(address).path).suffix or mimetypes.guess_extension(kind) or ""
        names[address] = f"assets/{hashlib.sha256(data).hexdigest()[:16]}{ending}"
    content = ADDRESS.sub(lambda found: names.get(found[0], found[0]), content)
    styles = "\n".join(
        URL_IN_CSS.sub(lambda found: f'url("{names.get(urljoin(place, found[2]), found[2])}")' if is_file(found[2]) else found[0], text) for text, place in css
    )

    output = options.output or Path(re.sub(r'[\\/:*?"<>|]', "-", title).strip() + ".zip")
    with zipfile.ZipFile(output, "w", zipfile.ZIP_DEFLATED) as archive:
        archive.writestr("index.html", PLAYER.replace("__TITLE__", title.replace("&", "&amp;").replace("<", "&lt;")))
        archive.writestr("slides.js", f"window.CANVA = {content}\n")
        archive.writestr("canva.css", styles)
        for name, data in {names[address]: files[address][1] for address in names}.items():
            archive.writestr(name, data)
    if missing:
        print(f"{len(missing)} files did not download:", *missing[:5], sep="\n  ")
    print(f"Saved {output} ({output.stat().st_size / 1e6:.1f} MB, {len(steps)} steps)")


if __name__ == "__main__":
    main()
