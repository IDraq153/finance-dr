import { fromISODate, toISODate } from './date'
import type { Expense } from './types'

export type Kind = 'week' | 'month'

export interface Period {
  kind: Kind
  /** Fechas AAAA-MM-DD, ambas incluidas. */
  start: string
  end: string
  days: number
}

const addDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n)
const daysBetween = (a: string, b: string) => Math.round((fromISODate(b).getTime() - fromISODate(a).getTime()) / 86_400_000)

/** Semana (lunes a domingo) o mes que contiene `today`, desplazado `offset` periodos. */
export function periodFor(kind: Kind, today: string, offset = 0): Period {
  const d = fromISODate(today)
  const start =
    kind === 'week'
      ? addDays(d, -((d.getDay() + 6) % 7) + offset * 7)
      : new Date(d.getFullYear(), d.getMonth() + offset, 1)
  const end = kind === 'week' ? addDays(start, 6) : new Date(start.getFullYear(), start.getMonth() + 1, 0)
  const s = toISODate(start)
  const e = toISODate(end)
  return { kind, start: s, end: e, days: daysBetween(s, e) + 1 }
}

export const within = (list: Expense[], start: string, end: string) => list.filter((e) => e.date >= start && e.date <= end)
export const total = (list: Expense[]) => list.reduce((sum, e) => sum + e.cents, 0)

export interface Summary {
  items: Expense[]
  total: number
  /** Días ya transcurridos del periodo (todos si ya terminó). */
  elapsed: number
  dailyAverage: number
  /** Gasto del periodo anterior hasta el mismo día, para comparar parejo. */
  previous: number
  /** Variación en %, o null si antes no hubo gastos. */
  change: number | null
}

export function summarize(all: Expense[], kind: Kind, today: string, offset = 0): Summary & { period: Period } {
  const period = periodFor(kind, today, offset)
  const items = within(all, period.start, period.end)
  const current = today >= period.start && today <= period.end
  const elapsed = current ? daysBetween(period.start, today) + 1 : period.days
  // En el periodo en curso se cuenta hasta hoy; un gasto con fecha futura no infla el promedio.
  const spent = current ? total(within(items, period.start, today)) : total(items)
  const before = periodFor(kind, today, offset - 1)
  const cut = current ? toISODate(addDays(fromISODate(before.start), Math.min(elapsed, before.days) - 1)) : before.end
  const previous = total(within(all, before.start, cut))
  return {
    period,
    items,
    total: total(items),
    elapsed,
    dailyAverage: Math.round(spent / elapsed),
    previous,
    change: previous ? Math.round(((spent - previous) / previous) * 100) : null,
  }
}

export interface CategoryTotal {
  id: string
  name: string
  cents: number
}

/** De mayor a menor. */
export function byCategory(items: Expense[]): CategoryTotal[] {
  const groups = new Map<string, CategoryTotal>()
  for (const e of items) {
    const key = e.categoryId || e.categoryName.toLowerCase()
    const g = groups.get(key) ?? { id: e.categoryId, name: e.categoryName, cents: 0 }
    g.cents += e.cents
    groups.set(key, g)
  }
  return [...groups.values()].sort((a, b) => b.cents - a.cents)
}

export const WEEKDAYS = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom']

export function byWeekday(items: Expense[]) {
  const sums = Array<number>(7).fill(0)
  for (const e of items) sums[(fromISODate(e.date).getDay() + 6) % 7] += e.cents
  return WEEKDAYS.map((day, i) => ({ day, cents: sums[i] }))
}

/** Gasto acumulado día a día del mes; no dibuja días que aún no llegan. */
export function cumulative(items: Expense[], period: Period, today: string) {
  const perDay = new Map<string, number>()
  for (const e of items) perDay.set(e.date, (perDay.get(e.date) ?? 0) + e.cents)
  const points: { day: number; cents: number }[] = []
  let sum = 0
  for (let i = 0; i < period.days; i++) {
    const date = toISODate(addDays(fromISODate(period.start), i))
    if (date > today) break
    sum += perDay.get(date) ?? 0
    points.push({ day: i + 1, cents: sum })
  }
  return points
}

export const top = (items: Expense[], n = 5) => [...items].sort((a, b) => b.cents - a.cents || b.date.localeCompare(a.date)).slice(0, n)

export type BudgetLevel = 'ok' | 'near' | 'over'

/** 'near' desde el 80 %; 'over' al pasar el 100 %. */
export function budgetStatus(spent: number, limit: number) {
  const ratio = limit > 0 ? spent / limit : 0
  const level: BudgetLevel = ratio > 1 ? 'over' : ratio >= 0.8 ? 'near' : 'ok'
  return { ratio, level, left: limit - spent }
}
