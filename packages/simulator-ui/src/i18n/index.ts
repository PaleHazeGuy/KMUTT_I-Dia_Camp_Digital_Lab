import type { Language } from '@digital-lab/shared'
import { en, type UiText } from './en'

const UI_TEXT: Record<Language, UiText> = { en }

// The language picker will plug in here
export const useLanguage = (): Language => 'en'

export const useText = () => UI_TEXT[useLanguage()]
