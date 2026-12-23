import { describe, expect, it } from 'vitest'
import { dayLabel, toISODate } from './date'
import { loadCategories, loadExpenses, saveExpenses } from './storage'

const fakeStore = (init: Record<string, string> = {}) => {
  const m = new Map(Object.entries(init))
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) }
}

describe('storage', () => {
  it('guarda y vuelve a leer gastos', () => {
    const store = fakeStore()
    const e = { id: 'a', cents: 500, categoryId: 'gym', categoryName: 'Gym', note: '', date: '2026-12-23', createdAt: 1, synced: false }
    saveExpenses(store, [e])
    expect(loadExpenses(store)).toEqual([e])
  })
  it('usa los valores iniciales si lo guardado está dañado', () => {
    const store = fakeStore({ 'gastos.expenses.v1': '{mal', 'gastos.categories.v1': '[]' })
    expect(loadExpenses(store)).toEqual([])
    expect(loadCategories(store)).toHaveLength(7)
  })
})

describe('fechas', () => {
  it('usa la fecha local', () => {
    expect(toISODate(new Date(2026, 11, 31, 23, 59))).toBe('2026-12-31')
  })
  it('dice Hoy y Ayer, incluso al cambiar de año', () => {
    const today = new Date(2027, 0, 1)
    expect(dayLabel('2027-01-01', today)).toBe('Hoy')
    expect(dayLabel('2026-12-31', today)).toBe('Ayer')
  })
})
