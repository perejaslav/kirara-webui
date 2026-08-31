import ru from './ru.json'
import en from './en.json'

export type LocaleMessages = typeof ru
export type LocaleKey = keyof typeof ru

const messages: Record<string, LocaleMessages> = {
  ru,
  en,
}

let currentLocale = 'ru'

export function getLocale(): string {
  const saved = localStorage.getItem('kirara-locale')
  if (saved && messages[saved]) return saved
  return 'ru'
}

export function setLocale(locale: string): void {
  if (messages[locale]) {
    currentLocale = locale
    localStorage.setItem('kirara-locale', locale)
  }
}

export function initLocale(): void {
  currentLocale = getLocale()
}

function getNestedValue(obj: Record<string, unknown>, path: string): string | undefined {
  const keys = path.split('.')
  let current: unknown = obj
  for (const key of keys) {
    if (current && typeof current === 'object' && key in (current as Record<string, unknown>)) {
      current = (current as Record<string, unknown>)[key]
    } else {
      return undefined
    }
  }
  return typeof current === 'string' ? current : undefined
}

export function t(key: string, fallback?: string): string {
  const locale = currentLocale
  const msg = messages[locale] as unknown as Record<string, unknown>
  const value = getNestedValue(msg, key)
  if (value !== undefined) return value
  // fallback на ru
  if (locale !== 'ru') {
    const ruValue = getNestedValue(messages['ru'] as unknown as Record<string, unknown>, key)
    if (ruValue !== undefined) return ruValue
  }
  return fallback ?? key
}

export function useI18n() {
  return { t, getLocale, setLocale, currentLocale: () => currentLocale }
}

export default { t, getLocale, setLocale, initLocale, useI18n }
