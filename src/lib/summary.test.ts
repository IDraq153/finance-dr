import { describe, expect, it } from 'vitest'
import { budgetStatus, byCategory, byWeekday, cumulative, periodFor, summarize, top } from './summary'
import type { Expense } from './types'

const e = (date: string, cents: number, categoryId = 'comida'): Expense => ({ id: `${date}-${cents}`, date, cents, categoryId, categoryName: categoryId, note: '', createdAt: 1, synced: true })

describe('periodos', () => {
  it('la semana va de lunes a domingo, incluso cruzando de año', () => {
    expect(periodFor('week', '2027-01-03')).toMatchObject({ start: '2026-12-28', end: '2027-01-03', days: 7 })
    expect(periodFor('week', '2027-01-04')).toMatchObject({ start: '2027-01-04' })
  })
  it('respeta el largo de cada mes', () => {
    expect(periodFor('month', '2027-03-31', -1)).toMatchObject({ start: '2027-02-01', end: '2027-02-28', days: 28 })
    expect(periodFor('month', '2028-02-10').days).toBe(29)
  })
})

describe('resumen', () => {
  const list = [e('2026-12-21', 1000), e('2026-12-23', 2000), e('2026-12-25', 900), e('2026-12-14', 500), e('2026-12-16', 1000), e('2026-12-19', 7000)]

  it('compara la semana en curso con los mismos días de la anterior', () => {
    const s = summarize(list, 'week', '2026-12-23')
    expect(s).toMatchObject({ total: 3900, elapsed: 3, dailyAverage: 1000, previous: 1500, change: 100 })
  })
  it('usa el periodo completo si ya terminó', () => {
    const s = summarize(list, 'week', '2026-12-23', -1)
    expect(s).toMatchObject({ total: 8500, elapsed: 7, previous: 0, change: null })
  })
  it('compara marzo completo en curso contra todo febrero', () => {
    const s = summarize([e('2027-02-28', 100), e('2027-03-31', 300)], 'month', '2027-03-31')
    expect(s).toMatchObject({ previous: 100, change: 200 })
  })
})

describe('gráficos', () => {
  const list = [e('2026-12-21', 1000), e('2026-12-23', 2000, 'gym'), e('2026-12-28', 500), e('2026-12-02', 100)]

  it('suma por categoría de mayor a menor', () => {
    expect(byCategory(list).map((c) => [c.id, c.cents])).toEqual([['gym', 2000], ['comida', 1600]])
  })
  it('suma por día de la semana', () => {
    expect(byWeekday(list).map((d) => d.cents)).toEqual([1500, 0, 2100, 0, 0, 0, 0])
  })
  it('acumula hasta hoy', () => {
    const points = cumulative(list, periodFor('month', '2026-12-23'), '2026-12-23')
    expect(points).toHaveLength(23)
    expect(points.at(-1)).toEqual({ day: 23, cents: 3100 })
    expect(points[1]).toEqual({ day: 2, cents: 100 })
  })
  it('da los gastos más grandes', () => {
    expect(top(list, 2).map((x) => x.cents)).toEqual([2000, 1000])
  })
})

describe('tope mensual', () => {
  it('avisa al 80 % y al pasar el 100 %', () => {
    expect(budgetStatus(7999, 10000).level).toBe('ok')
    expect(budgetStatus(8000, 10000).level).toBe('near')
    expect(budgetStatus(10000, 10000).level).toBe('near')
    expect(budgetStatus(10001, 10000)).toMatchObject({ level: 'over', left: -1 })
    expect(budgetStatus(5, 0).level).toBe('ok')
  })
})
