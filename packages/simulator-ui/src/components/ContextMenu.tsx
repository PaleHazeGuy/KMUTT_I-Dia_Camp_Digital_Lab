import { Fragment, useEffect, useLayoutEffect, useRef, useState, type ComponentProps, type KeyboardEvent } from 'react'
import styles from './ContextMenu.module.css'
import { Icon } from './Icon'

export interface MenuItem {
  label: string
  icon: ComponentProps<typeof Icon>['name']
  /** Only shown, the key itself is handled somewhere else. */
  keys?: string
  danger?: boolean
  disabled?: boolean
  onChoose: () => void
}

interface Props {
  label: string
  /** Where the click was, in the window. */
  at: { x: number; y: number }
  /** Groups get a line between them. */
  groups: MenuItem[][]
  onClose: () => void
}

/** Space to the edge of the window. */
const EDGE = 8

export function ContextMenu({ label, at, groups, onClose }: Props) {
  const menu = useRef<HTMLDivElement>(null)
  const [place, setPlace] = useState(at)
  const close = useRef(onClose)
  useEffect(() => {
    close.current = onClose
  })

  useLayoutEffect(() => {
    const { offsetWidth, offsetHeight } = menu.current!
    setPlace({
      x: Math.max(EDGE, Math.min(at.x, innerWidth - offsetWidth - EDGE)),
      // No room below the pointer, so open upwards
      y: at.y + offsetHeight + EDGE > innerHeight ? Math.max(EDGE, at.y - offsetHeight) : at.y,
    })
  }, [at])

  useEffect(() => {
    const before = document.activeElement
    menu.current!.focus({ preventScroll: true })
    const pressOutside = (event: Event) => {
      if (!menu.current?.contains(event.target as Node)) close.current()
    }
    const leave = () => close.current()
    window.addEventListener('pointerdown', pressOutside, true)
    window.addEventListener('wheel', leave)
    window.addEventListener('resize', leave)
    window.addEventListener('blur', leave)
    return () => {
      window.removeEventListener('pointerdown', pressOutside, true)
      window.removeEventListener('wheel', leave)
      window.removeEventListener('resize', leave)
      window.removeEventListener('blur', leave)
      // Keyboard users continue at the same part. The code editor would take over the shortcuts
      if (before instanceof SVGElement && before.isConnected) before.focus({ preventScroll: true })
    }
  }, [])

  const onKeyDown = (event: KeyboardEvent) => {
    event.stopPropagation()
    const items = [...menu.current!.querySelectorAll<HTMLButtonElement>('button:not(:disabled)')]
    const index = items.indexOf(document.activeElement as HTMLButtonElement)
    const goTo = {
      ArrowDown: index + 1,
      ArrowUp: index < 0 ? -1 : index - 1,
      Home: 0,
      End: -1,
    }[event.key]
    if (goTo !== undefined) items.at(goTo % items.length)?.focus()
    else if (event.key === 'Escape' || event.key === 'Tab') onClose()
    else return
    event.preventDefault()
  }

  return (
    <div
      ref={menu}
      className={styles.menu}
      style={{ left: place.x, top: place.y }}
      role="menu"
      aria-label={label}
      tabIndex={-1}
      onKeyDown={onKeyDown}
    >
      {groups.filter((items) => items.length).map((items, index) => (
        <Fragment key={items[0].label}>
          {index > 0 && <hr className={styles.line} />}
          {items.map(({ label, icon, keys, danger, disabled, onChoose }) => (
            <button
              key={label}
              type="button"
              role="menuitem"
              className={danger ? `${styles.item} ${styles.danger}` : styles.item}
              disabled={disabled}
              onPointerEnter={(event) => event.currentTarget.focus({ preventScroll: true })}
              onClick={() => {
                onClose()
                onChoose()
              }}
            >
              <Icon name={icon} />
              {label}
              {keys && <kbd className={styles.keys}>{keys}</kbd>}
            </button>
          ))}
        </Fragment>
      ))}
    </div>
  )
}
