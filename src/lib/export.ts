import writeXlsxFile from 'write-excel-file/universal-single-thread'
import { DEFAULT_CATEGORIES } from './categories'
import { fromISODate } from './date'
import type { Category, Expense } from './types'

const MONTHS = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Setiembre', 'Octubre', 'Noviembre', 'Diciembre']

const DARK = '#2a1e36'
const SUN = '#ffd23f'
const ZEBRA = '#f6f2fa'
const BORDER = '#d9d0e3'

const border = { borderColor: BORDER, borderStyle: 'thin' as const }
const text = (value: string, style: object = {}) => ({ value, type: String, ...border, ...style })
const num = (value: number, style: object = {}) => ({ value, type: Number, ...border, ...style })
const soles = (cents: number, style: object = {}) => num(cents / 100, { format: '"S/" #,##0.00', ...style })
const percent = (part: number, whole: number, style: object = {}) => num(whole ? part / whole : 0, { format: '0%', align: 'center', ...style })
const head = (...titles: string[]) => titles.map((t) => text(t, { fontWeight: 'bold', backgroundColor: DARK, textColor: '#ffffff', align: 'center' }))
const title = (value: string, columns: number) => [
  text(value, { fontWeight: 'bold', fontSize: 16, backgroundColor: SUN, textColor: DARK, align: 'center', columnSpan: columns, height: 28 }),
  ...Array(columns - 1).fill(null),
]
const bar = (part: number, max: number, color: string) => text('█'.repeat(max ? Math.max(1, Math.round((part / max) * 16)) : 0), { textColor: color })
const total = (list: Expense[]) => list.reduce((sum, e) => sum + e.cents, 0)

function groupBy(list: Expense[], key: (e: Expense) => string) {
  const groups = new Map<string, Expense[]>()
  for (const e of list) groups.set(key(e), [...(groups.get(key(e)) ?? []), e])
  return groups
}

/** Una hoja Resumen y una hoja por cada mes con gastos. */
export function buildSheets(expenses: Expense[], categories: Category[] = DEFAULT_CATEGORIES) {
  const colorOf = (name: string) => categories.find((c) => c.name.toLowerCase() === name.toLowerCase())?.color ?? '#c9c0d6'
  const months = groupBy([...expenses].sort((a, b) => a.date.localeCompare(b.date)), (e) => e.date.slice(0, 7))
  const name = (key: string) => `${MONTHS[Number(key.slice(5)) - 1]} ${key.slice(0, 4)}`
  const grand = total(expenses)

  /** Categorías de mayor a menor gasto, con porcentaje y barra. */
  const categoryTable = (list: Expense[]) => {
    const rows = [...groupBy(list, (e) => e.categoryName)].sort((a, b) => total(b[1]) - total(a[1]))
    const max = rows.length ? total(rows[0][1]) : 0
    return [
      head('Categoría', 'Total', '%', 'Gastos', 'Comparación'),
      ...rows.map(([category, items]) => [
        text(category, { backgroundColor: colorOf(category), fontWeight: 'bold' }),
        soles(total(items)),
        percent(total(items), total(list)),
        num(items.length, { align: 'center' }),
        bar(total(items), max, colorOf(category)),
      ]),
    ]
  }

  const maxMonth = Math.max(0, ...[...months.values()].map(total))
  const summary = {
    sheet: 'Resumen',
    columns: [{ width: 22 }, { width: 16 }, { width: 10 }, { width: 10 }, { width: 28 }],
    data: [
      title('Mis gastos', 5),
      [],
      head('Mes', 'Total', '%', 'Gastos', 'Comparación'),
      ...[...months].map(([key, list]) => [text(name(key)), soles(total(list)), percent(total(list), grand), num(list.length, { align: 'center' }), bar(total(list), maxMonth, '#6c4a8f')]),
      [text('Total', { fontWeight: 'bold', backgroundColor: SUN }), soles(grand, { fontWeight: 'bold', backgroundColor: SUN })],
      [],
      ...categoryTable(expenses),
    ],
  }

  const sheets = [...months].map(([key, list]) => ({
    sheet: name(key),
    columns: [{ width: 22 }, { width: 16 }, { width: 22 }, { width: 36 }, { width: 28 }],
    data: [
      title(name(key), 4),
      [],
      head('Fecha', 'Monto', 'Categoría', 'Nota'),
      ...list.map((e, i) => {
        const fill = { backgroundColor: i % 2 ? ZEBRA : '#ffffff' }
        const d = fromISODate(e.date)
        return [
          // Excel guarda fechas sin zona horaria: se fija el mediodía en UTC.
          { value: new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate(), 12)), type: Date, format: 'dd/mm/yyyy', align: 'center', ...border, ...fill },
          soles(e.cents, { fontWeight: 'bold', ...fill }),
          text(e.categoryName, { backgroundColor: colorOf(e.categoryName) }),
          text(e.note, fill),
        ]
      }),
      [],
      [text('Total del mes', { fontWeight: 'bold', backgroundColor: SUN }), soles(total(list), { fontWeight: 'bold', backgroundColor: SUN })],
      [text('Número de gastos'), num(list.length)],
      [text('Promedio por gasto'), soles(total(list) / list.length)],
      [text('Gasto más grande'), soles(Math.max(...list.map((e) => e.cents)))],
      [],
      ...categoryTable(list),
    ],
  }))
  return [summary, ...sheets]
}

export async function exportExcel(expenses: Expense[], filename: string, categories: Category[]): Promise<void> {
  const blob = await writeXlsxFile(buildSheets(expenses, categories) as any).toBlob()
  const file = new File([blob], filename, { type: blob.type })
  // En iPhone la hoja de compartir permite "Guardar en Archivos" o abrir en Excel.
  if (/iPhone|iPad/.test(navigator.userAgent) && navigator.canShare?.({ files: [file] })) {
    await navigator.share({ files: [file] })
    return
  }
  const link = document.createElement('a')
  link.href = URL.createObjectURL(blob)
  link.download = filename
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 30_000)
}
