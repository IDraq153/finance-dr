const MAX_CENTS = 100_000_000 // S/ 1 000 000.00

/** Convierte lo escrito ("12", "12,5", "1,250.90") a céntimos. null si no es válido. */
export function parseAmount(text: string): number | null {
  let s = text.trim().replace(/^S\/\s*/i, '').replace(/\s/g, '')
  // Coma de miles (1,250 o 1,250.90) frente a coma decimal (12,5).
  if (/^\d{1,3}(,\d{3})+(\.\d{1,2})?$/.test(s)) s = s.replace(/,/g, '')
  else s = s.replace(',', '.')
  if (!/^(\d+(\.\d{0,2})?|\.\d{1,2})$/.test(s)) return null
  const cents = Math.round(Number(s) * 100)
  return cents > 0 && cents <= MAX_CENTS ? cents : null
}

const formatter = new Intl.NumberFormat('en-US', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})

export const formatNumber = (cents: number) => formatter.format(cents / 100)
export const formatSoles = (cents: number) => `S/ ${formatNumber(cents)}`
