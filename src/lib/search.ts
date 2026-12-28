export const searchPlaceholder = 'Поиск'

export function normalizeSearch(value: string) {
  return value.trim().toLocaleLowerCase('ru').replaceAll('ё', 'е')
}
export function searchTerms(query: string) {
  return normalizeSearch(query).split(/\s+/).filter(Boolean)
}
export function matchesSearch(query: string, ...values: string[]) {
  const words = searchTerms(query)
  if (!words.length) return true
  const text = normalizeSearch(values.join(' '))
  return words.every((word) => text.includes(word))
}
