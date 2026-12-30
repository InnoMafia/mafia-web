const forms = new Intl.PluralRules('ru')
export function quantity(n: number, one: string, few: string, many: string) {
  const form = forms.select(n)
  return n + ' ' + (form === 'one' ? one : form === 'few' ? few : many)
}
