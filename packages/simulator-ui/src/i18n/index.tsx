import type { Language } from '@digital-lab/shared'
import { createContext, use, useEffect, useState, type ReactNode } from 'react'
import { en, type UiText } from './en'
import { th } from './th'

const KEY = 'digital-lab-language'

const UI_TEXT: Record<Language, UiText> = { en, th }

const LanguageContext = createContext<{ language: Language; toggleLanguage: () => void }>({ language: 'th', toggleLanguage: () => {} })

/** Thai, until someone picks English in this browser. */
export function LanguageProvider({ children }: { children: ReactNode }) {
  const [language, setLanguage] = useState<Language>(() => (localStorage.getItem(KEY) === 'en' ? 'en' : 'th'))

  useEffect(() => {
    document.documentElement.lang = language
    localStorage.setItem(KEY, language)
  }, [language])

  return <LanguageContext value={{ language, toggleLanguage: () => setLanguage(language === 'th' ? 'en' : 'th') }}>{children}</LanguageContext>
}

export const useLanguage = () => use(LanguageContext).language
export const useToggleLanguage = () => use(LanguageContext).toggleLanguage
export const useText = () => UI_TEXT[useLanguage()]
