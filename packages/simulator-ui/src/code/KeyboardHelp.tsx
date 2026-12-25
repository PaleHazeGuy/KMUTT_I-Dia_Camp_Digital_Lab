import { Fragment } from 'react'
import { useText } from '../i18n'
import styles from './KeyboardHelp.module.css'

/** A ? button that shows the most useful keys, for people who are new to computers. */
export function KeyboardHelp() {
  const { keyboard } = useText()
  return (
    // The app would take the Esc that closes the card
    <div className={styles.help} onKeyDown={(event) => event.key === 'Escape' && event.stopPropagation()}>
      <button type="button" className={styles.button} popoverTarget="keyboard-help" aria-label={keyboard.title} title={keyboard.title}>
        ?
      </button>
      <div id="keyboard-help" popover="auto" className={styles.card} role="dialog" aria-label={keyboard.title} tabIndex={-1}>
        <h2>{keyboard.title}</h2>
        <p>{keyboard.howTo}</p>
        {keyboard.groups.map(({ title, keys }) => (
          <section key={title}>
            <h3>{title}</h3>
            <dl>
              {keys.map(([combo, name, about]) => (
                <div key={combo} className={styles.row}>
                  <dt>
                    {combo.split('+').map((key, index) => (
                      <Fragment key={key}>
                        {index > 0 && ' + '}
                        <kbd>{key}</kbd>
                      </Fragment>
                    ))}
                  </dt>
                  <dd>
                    <b>{name}</b>
                    {about}
                  </dd>
                </div>
              ))}
            </dl>
          </section>
        ))}
        <a href="licenses.txt" target="_blank" rel="noreferrer">
          {keyboard.licenses}
        </a>
      </div>
    </div>
  )
}
