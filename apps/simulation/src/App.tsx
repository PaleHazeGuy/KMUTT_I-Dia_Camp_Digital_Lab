import { LanguageProvider, Simulator, TextMenu, useBlockDevTools } from '@digital-lab/simulator-ui'

export function App() {
  useBlockDevTools()
  return (
    <LanguageProvider>
      <Simulator />
      <TextMenu />
    </LanguageProvider>
  )
}
