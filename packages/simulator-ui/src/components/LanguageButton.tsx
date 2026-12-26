import { useLanguage, useToggleLanguage } from '../i18n'
import { Button } from './Button'
import { Icon } from './Icon'

/** By the language that is on now: how to get to the other one, for people who can't read this one. */
const LANGUAGES = {
  en: { label: 'ไทย', title: 'เปลี่ยนเป็นภาษาไทย' },
  th: { label: 'EN', title: 'Change to English' },
}

export function LanguageButton({ labelClass }: { labelClass?: string }) {
  const language = useLanguage()
  return (
    <Button tone="plain" title={LANGUAGES[language].title} lang={language === 'th' ? 'en' : 'th'} onClick={useToggleLanguage()}>
      <Icon name="globe" />
      <span className={labelClass}>{LANGUAGES[language].label}</span>
    </Button>
  )
}
