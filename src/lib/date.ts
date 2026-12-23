const pad = (n: number) => String(n).padStart(2, '0')

/** Fecha local (no UTC): a las 8 p. m. en Lima sigue siendo hoy. */
export function toISODate(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

export function fromISODate(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(y, m - 1, d)
}

export function dayLabel(iso: string, today: Date = new Date()): string {
  if (iso === toISODate(today)) return 'Hoy'
  const yesterday = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 1)
  if (iso === toISODate(yesterday)) return 'Ayer'
  const text = fromISODate(iso).toLocaleDateString('es-PE', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  })
  return text.charAt(0).toUpperCase() + text.slice(1)
}
