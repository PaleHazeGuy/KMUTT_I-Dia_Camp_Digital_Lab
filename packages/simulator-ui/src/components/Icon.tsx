import type { ReactNode } from 'react'

// Our own drawings. Apple's SF Symbols may only be used in apps for Apple devices.
const ICONS = {
  home: (
    <>
      <path d="M3 11.6 11 4.4a1.5 1.5 0 0 1 2 0l8 7.2" />
      <path d="M5.5 9.8v8.7A1.5 1.5 0 0 0 7 20h10a1.5 1.5 0 0 0 1.5-1.5V9.8" />
      <path d="M9.8 20v-5a1 1 0 0 1 1-1h2.4a1 1 0 0 1 1 1v5" />
    </>
  ),
  file: (
    <>
      <path d="M13.5 3.5H7.5a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2h9a2 2 0 0 0 2-2V8.5Z" />
      <path d="M13.5 3.5v5h5" />
    </>
  ),
  open: <path d="M3.5 17.5V6.5a1.5 1.5 0 0 1 1.5-1.5h4.2l2.3 2.5H19a1.5 1.5 0 0 1 1.5 1.5v8.5A1.5 1.5 0 0 1 19 19H5a1.5 1.5 0 0 1-1.5-1.5ZM3.5 11h17" />,
  save: <path d="M12 3.5v11M7.5 10.5 12 15l4.5-4.5M4.5 16.5v2a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2v-2" />,
  globe: <path d="M12 3.5a8.5 8.5 0 1 0 0 17 8.5 8.5 0 0 0 0-17ZM3.5 12h17M12 3.5c2.3 2.3 3.4 5.1 3.4 8.5s-1.1 6.2-3.4 8.5c-2.3-2.3-3.4-5.1-3.4-8.5s1.1-6.2 3.4-8.5Z" />,
  hand: <path d="M7.5 12.5V6.2a1.4 1.4 0 0 1 2.8 0V11M10.3 10.5V4.7a1.4 1.4 0 0 1 2.8 0v5.8M13.1 10.8V5.9a1.4 1.4 0 0 1 2.8 0v6M15.9 11.5V8.6a1.4 1.4 0 0 1 2.8 0v5.6c0 3.9-2.3 6.3-5.8 6.3-2.7 0-4.2-1.1-5.5-3.3l-2.6-4.3a1.35 1.35 0 0 1 2.3-1.4l.4.6" />,
  search: <path d="M10.5 4a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13ZM15.3 15.3 20 20" />,
  usb: (
    <>
      <path d="M8.5 9.5v-5a1 1 0 0 1 1-1h5a1 1 0 0 1 1 1v5M10.8 6.5h.01M13.2 6.5h.01" />
      <path d="M6.5 9.5h11v4.5a3.5 3.5 0 0 1-3.5 3.5h-4A3.5 3.5 0 0 1 6.5 14ZM12 17.5v3.5" />
    </>
  ),
  upload: <path d="M12 15.5V4.5M7.5 8.5 12 4l4.5 4.5M4.5 16.5v2a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2v-2" />,
  undo: <path d="M8 4 3.5 8.5 8 13M4 8.5h10.5a5.5 5.5 0 0 1 0 11H10" />,
  redo: <path d="m16 4 4.5 4.5L16 13M20 8.5H9.5a5.5 5.5 0 0 0 0 11H14" />,
  rotate: <path d="M12 2.5 15 5.5 12 8.5M15 5.5h-3a7.5 7.5 0 1 0 7.5 7.5" />,
  cut: (
    <>
      <circle cx="6.5" cy="17.5" r="3" />
      <circle cx="17.5" cy="17.5" r="3" />
      <path d="M8.2 15 16.5 3.5M15.8 15 7.5 3.5" />
    </>
  ),
  copy: (
    <>
      <rect x="8.5" y="8.5" width="12" height="12" rx="2.5" />
      <path d="M5.5 15.5A2 2 0 0 1 3.5 13.5V6A2.5 2.5 0 0 1 6 3.5h7.5a2 2 0 0 1 2 2" />
    </>
  ),
  paste: (
    <>
      <path d="M8.5 5H7a2 2 0 0 0-2 2v11.5a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-1.5" />
      <rect x="8.5" y="3" width="7" height="4" rx="1.3" />
      <path d="M8.8 12h6.4M8.8 15.8h4" />
    </>
  ),
  flip: <path d="M12 3v18M8.5 7v10H3.2ZM15.5 7v10h5.3Z" />,
  trash: (
    <>
      <path d="M4 6.5h16M9 6.5V5a1.5 1.5 0 0 1 1.5-1.5h3A1.5 1.5 0 0 1 15 5v1.5" />
      <path d="m5.8 6.5.8 12.1A2 2 0 0 0 8.6 20.5h6.8a2 2 0 0 0 2-1.9l.8-12.1M10 10.5l.2 6M14 10.5l-.2 6" />
    </>
  ),
  play: <path d="M7.5 5.2v13.6a.8.8 0 0 0 1.2.7l11-6.8a.8.8 0 0 0 0-1.4l-11-6.8a.8.8 0 0 0-1.2.7Z" fill="currentColor" />,
  stop: <rect x="6" y="6" width="12" height="12" rx="1.5" fill="currentColor" />,
  warning: <path d="M10.5 4.5 3 17.5a1.7 1.7 0 0 0 1.5 2.5h15a1.7 1.7 0 0 0 1.5-2.5l-7.5-13a1.7 1.7 0 0 0-3 0ZM12 9.5v4M12 16.8v.1" />,
  up: <path d="m5.5 15 6.5-6.5 6.5 6.5" />,
  down: <path d="m5.5 9 6.5 6.5L18.5 9" />,
  code: <path d="m8 6.5-5.5 5.5L8 17.5M16 6.5l5.5 5.5-5.5 5.5M13.6 4.5l-3.2 15" />,
  selectAll: (
    <>
      <rect x="4" y="4" width="16" height="16" rx="3" strokeDasharray="3.2 3" />
      <rect x="8.5" y="8.5" width="7" height="7" rx="1.2" fill="currentColor" />
    </>
  ),
  minus: <path d="M5 12h14" />,
  plus: <path d="M5 12h14M12 5v14" />,
  sun: (
    <>
      <circle cx="12" cy="12" r="4.2" />
      <path d="M12 2.5v1.5M12 20v1.5M2.5 12H4M20 12h1.5M5.3 5.3l1 1M17.7 17.7l1 1M5.3 18.7l1-1M17.7 6.3l1-1" />
    </>
  ),
  moon: <path d="M20.3 14.2A8.5 8.5 0 0 1 9.8 3.7a.5.5 0 0 0-.7-.6 9.3 9.3 0 1 0 11.8 11.8.5.5 0 0 0-.6-.7Z" />,
} satisfies Record<string, ReactNode>

export function Icon({ name }: { name: keyof typeof ICONS }) {
  return (
    <svg
      width="21"
      height="21"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      {ICONS[name]}
    </svg>
  )
}
