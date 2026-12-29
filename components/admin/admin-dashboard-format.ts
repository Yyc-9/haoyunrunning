export function formatAdminDate(value: string | null | undefined, language: string) {
  if (!value) return '暫無資料'

  return new Intl.DateTimeFormat(language, {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(value))
}
