import type { Language } from '@digital-lab/shared'
import { createContext, use, useEffect, useState, type ReactNode } from 'react'
import { en, type UiText } from './en'
import { th } from './th'

const KEY = 'digital-lab-lang'

const UI_TEXT: Record<Language, UiText> = { en, th }

const LanguageContext = createContext<{ language: Language; toggleLanguage: () => void }>({ language: 'en', toggleLanguage: () => {} })

/** English, until someone picks Thai in this browser. */
export function LanguageProvider({ children }: { children: ReactNode }) {
  const [language, setLanguage] = useState<Language>(() => (localStorage.getItem(KEY) === 'th' ? 'th' : 'en'))

  useEffect(() => {
    document.documentElement.lang = language
  }, [language])

  const toggleLanguage = () => {
    const next = language === 'th' ? 'en' : 'th'
    setLanguage(next)
    localStorage.setItem(KEY, next)
  }

  return <LanguageContext value={{ language, toggleLanguage }}>{children}</LanguageContext>
}

export const useLanguage = () => use(LanguageContext).language
export const useToggleLanguage = () => use(LanguageContext).toggleLanguage
export const useText = () => UI_TEXT[useLanguage()]
