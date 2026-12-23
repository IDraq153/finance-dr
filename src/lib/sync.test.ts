import { describe, expect, it } from 'vitest'
import { cargarScript } from '../../apps-script/fake.js'
import { DEFAULT_CATEGORIES } from './categories'
import { loadExpenses, saveExpenses } from './storage'
import { loadDeletions, pendingCount, pull, push, saveDeletions } from './sync'
import type { Expense } from './types'

const memory = () => {
  const m = new Map<string, string>()
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) }
}
const config = { url: 'http://localhost/exec', key: 'secreta' }
const expense = (id: string, date = '2027-01-10'): Expense => ({ id, cents: 1250, categoryId: 'comida', categoryName: 'Comida', note: '', date, createdAt: 1, synced: false })
const server = () => {
  const script = cargarScript()
  const fetcher = (async (_: unknown, init: RequestInit) => new Response(JSON.stringify(script.post(init.body as string)))) as typeof fetch
  return { script, fetcher }
}

describe('envío a Google Sheets', () => {
  it('sin internet conserva lo pendiente y lo envía después', async () => {
    const store = memory()
    saveExpenses(store, [expense('a'), expense('b')])
    const offline = (async () => { throw new TypeError('offline') }) as typeof fetch
    await expect(push(store, config, offline)).rejects.toThrow('No se pudo conectar')
    expect(pendingCount(store)).toBe(2)
    await push(store, config, server().fetcher)
    expect(pendingCount(store)).toBe(0)
  })

  it('no pierde un gasto anotado mientras se envía', async () => {
    const store = memory()
    const { fetcher, script } = server()
    saveExpenses(store, [expense('a')])
    let first = true
    await push(store, config, (async (u: any, init: any) => {
      if (first) saveExpenses(store, [...loadExpenses(store), expense('b')])
      first = false
      return fetcher(u, init)
    }) as typeof fetch)
    expect(pendingCount(store)).toBe(0)
    expect(script.post({ clave: 'secreta', accion: 'listar', anio: 2027 }).gastos).toHaveLength(2)
  })

  it('envía borrados y trae lo que llegó por el Atajo', async () => {
    const store = memory()
    const { fetcher, script } = server()
    saveExpenses(store, [expense('a')])
    await push(store, config, fetcher)
    saveExpenses(store, [])
    saveDeletions(store, [{ id: 'a', date: '2027-01-10' }])
    script.post({ clave: 'secreta', monto: '8', categoria: 'gym', fecha: '2027-02-01' })
    await push(store, config, fetcher)
    await pull(store, config, DEFAULT_CATEGORIES, [2027], fetcher)
    expect(loadDeletions(store)).toEqual([])
    expect(loadExpenses(store).map((e) => [e.categoryId, e.cents, e.synced])).toEqual([['gym', 800, true]])
  })
})
