import writeXlsxFile from 'write-excel-file/universal-single-thread'
import { fromISODate } from './date'
import type { Expense } from './types'

const MONTHS = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Setiembre', 'Octubre', 'Noviembre', 'Diciembre']

const bold = (value: string) => ({ value, fontWeight: 'bold' as const })
const soles = (cents: number) => ({ value: cents / 100, type: Number, format: '"S/" #,##0.00' })
const total = (list: Expense[]) => list.reduce((sum, e) => sum + e.cents, 0)

/** Una hoja Resumen y una hoja por cada mes con gastos. */
export function buildSheets(expenses: Expense[]) {
  const months = new Map<string, Expense[]>()
  for (const e of [...expenses].sort((a, b) => a.date.localeCompare(b.date))) {
    const key = e.date.slice(0, 7)
    months.set(key, [...(months.get(key) ?? []), e])
  }
  const name = (key: string) => `${MONTHS[Number(key.slice(5)) - 1]} ${key.slice(0, 4)}`

  const summary = {
    sheet: 'Resumen',
    columns: [{ width: 22 }, { width: 16 }],
    data: [
      [bold('Mes'), bold('Total')],
      ...[...months].map(([key, list]) => [{ value: name(key) }, soles(total(list))]),
      [bold('Total'), soles(total(expenses))],
    ],
  }

  const sheets = [...months].map(([key, list]) => {
    const byCategory = new Map<string, Expense[]>()
    for (const e of list) byCategory.set(e.categoryName, [...(byCategory.get(e.categoryName) ?? []), e])
    return {
      sheet: name(key),
      columns: [{ width: 22 }, { width: 14 }, { width: 22 }, { width: 36 }],
      data: [
        [bold('Fecha'), bold('Monto'), bold('Categoría'), bold('Nota')],
        ...list.map((e) => [
          // Excel guarda fechas sin zona horaria: se fija el mediodía en UTC.
          { value: new Date(Date.UTC(fromISODate(e.date).getFullYear(), fromISODate(e.date).getMonth(), fromISODate(e.date).getDate(), 12)), type: Date, format: 'dd/mm/yyyy' },
          soles(e.cents),
          { value: e.categoryName, type: String },
          { value: e.note, type: String },
        ]),
        [],
        [bold('Total del mes'), soles(total(list))],
        [],
        [bold('Total por categoría')],
        ...[...byCategory].map(([category, items]) => [{ value: category, type: String }, soles(total(items))]),
      ],
    }
  })
  return [summary, ...sheets]
}

export async function exportExcel(expenses: Expense[], filename: string): Promise<void> {
  const blob = await writeXlsxFile(buildSheets(expenses) as any).toBlob()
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
