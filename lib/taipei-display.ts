/** Display-only spelling. Stored values, filters, and matching keep 台北. */
export function displayTaipeiSpelling(value: string) {
  return value.replaceAll('台北', '臺北')
}

export function displayTaipeiSpellingDeep<T>(value: T): T {
  if (typeof value === 'string') return displayTaipeiSpelling(value) as T
  if (Array.isArray(value)) return value.map((item) => displayTaipeiSpellingDeep(item)) as T
  if (value && typeof value === 'object') {
    return Object.fromEntries(
      Object.entries(value).map(([key, item]) => [key, displayTaipeiSpellingDeep(item)]),
    ) as T
  }
  return value
}
