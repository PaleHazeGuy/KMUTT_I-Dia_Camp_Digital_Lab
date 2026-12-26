import { Button, Icon, useTheme } from '@digital-lab/simulator-ui'
import { useEffect, useState } from 'react'
import styles from './App.module.css'
import { Dashboard } from './Dashboard'
import { isSetUp, leave, signIn, watchAccount, type Account } from './live'
import { text } from './text'

export function App() {
  const { theme, toggleTheme } = useTheme()
  // undefined until Firebase knows
  const [account, setAccount] = useState<Account | null>()
  const [problem, setProblem] = useState('')

  useEffect(() => (isSetUp ? watchAccount(setAccount) : undefined), [])

  return (
    <div className={styles.page}>
      <header className={styles.top}>
        <h1 className={styles.brand}>{text.title}</h1>
        <span className={styles.spacer} />
        <div className={styles.group}>
          <Button tone="plain" onClick={toggleTheme}>
            <Icon name={theme === 'dark' ? 'sun' : 'moon'} />
            {theme === 'dark' ? text.light : text.dark}
          </Button>
          {account && (
            <Button tone="plain" title={account.email} onClick={leave}>
              {text.signOut}
            </Button>
          )}
        </div>
      </header>
      {account?.isStaff ? (
        <Dashboard />
      ) : (
        <main className={styles.middle}>
          {!isSetUp ? (
            <>
              <h2>{text.notSetUp}</h2>
              <p>{text.notSetUpHint}</p>
            </>
          ) : account === undefined ? (
            <p role="status">{text.loading}</p>
          ) : account ? (
            <>
              <h2>{text.notStaff}</h2>
              <p>{text.notStaffHint(account.email)}</p>
            </>
          ) : (
            <>
              <h2>{text.signInTitle}</h2>
              <p>{text.signInHint}</p>
              <Button
                tone="action"
                onClick={() => {
                  setProblem('')
                  signIn().catch(({ code }: { code: string }) => {
                    // Closing the window yourself is not a problem
                    if (code !== 'auth/popup-closed-by-user' && code !== 'auth/cancelled-popup-request') setProblem(text.signInProblems[code] ?? text.signInFailed)
                  })
                }}
              >
                {text.signIn}
              </Button>
              {problem && (
                <p className={styles.problem} role="alert">
                  {problem}
                </p>
              )}
            </>
          )}
        </main>
      )}
    </div>
  )
}
