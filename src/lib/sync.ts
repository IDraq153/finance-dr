import type { Category, Expense } from './types'
import { loadExpenses, saveExpenses, type Store } from './storage'

export interface Config {
  url: string
  key: string
}

/** Borrado pendiente de avisar a Google Sheets. */
export interface Deletion {
  id: string
  date: string
}

const CONFIG_KEY = 'gastos.config.v1'
const DELETIONS_KEY = 'gastos.deletions.v1'
const BATCH = 100

export function loadConfig(store: Store): Config | null {
  try {
    const c = JSON.parse(store.getItem(CONFIG_KEY) ?? 'null')
    return c && typeof c.url === 'string' && typeof c.key === 'string' && c.url ? c : null
  } catch {
    return null
  }
}
export const saveConfig = (store: Store, c: Config) => store.setItem(CONFIG_KEY, JSON.stringify(c))

export const isValidUrl = (url: string) => /^(https:\/\/script\.google\.com\/.+\/exec|http:\/\/localhost[:/].*)$/.test(url)

export function loadDeletions(store: Store): Deletion[] {
  try {
    const list = JSON.parse(store.getItem(DELETIONS_KEY) ?? '[]')
    return Array.isArray(list) ? list.filter((d) => d && d.id && d.date) : []
  } catch {
    return []
  }
}
export const saveDeletions = (store: Store, list: Deletion[]) => store.setItem(DELETIONS_KEY, JSON.stringify(list))

export const pendingCount = (store: Store) =>
  loadExpenses(store).filter((e) => !e.synced).length + loadDeletions(store).length

async function call(config: Config, body: object, fetcher: typeof fetch): Promise<any> {
  let response: Response
  try {
    // text/plain evita la consulta previa (CORS) que Apps Script no responde.
    response = await fetcher(config.url, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ clave: config.key, ...body }),
      signal: AbortSignal.timeout(45_000),
    })
  } catch {
    throw new Error('No se pudo conectar. Revisa tu internet y la dirección del script.')
  }
  const data = await response.json().catch(() => null)
  if (!data) throw new Error('El script no respondió bien. Revisa que esté publicado para "Cualquier usuario".')
  if (!data.ok) throw new Error(data.error || 'El script rechazó el envío.')
  return data
}

export const ping = (config: Config, fetcher: typeof fetch = fetch) => call(config, { accion: 'ping' }, fetcher)

/** Envía lo pendiente. Se relee el teléfono después de cada envío para no pisar gastos nuevos. */
export async function push(store: Store, config: Config, fetcher: typeof fetch = fetch): Promise<void> {
  for (;;) {
    const expenses = loadExpenses(store).filter((e) => !e.synced).slice(0, BATCH)
    const deletions = loadDeletions(store).slice(0, BATCH)
    if (!expenses.length && !deletions.length) return

    const result = await call(
      config,
      {
        accion: 'sync',
        gastos: expenses.map((e) => ({ id: e.id, fecha: e.date, monto: e.cents / 100, categoria: e.categoryName, nota: e.note })),
        borrar: deletions.map((d) => ({ id: d.id, fecha: d.date })),
      },
      fetcher,
    )
    if (result.rechazados?.length) throw new Error('El script rechazó algunos gastos. Revisa la versión del script.')

    const sent = new Set(expenses.map((e) => e.id))
    saveExpenses(store, loadExpenses(store).map((e) => (sent.has(e.id) ? { ...e, synced: true } : e)))
    const gone = new Set(deletions.map((d) => d.id))
    saveDeletions(store, loadDeletions(store).filter((d) => !gone.has(d.id)))
  }
}

/** Trae lo que está en la hoja y no en el teléfono (p. ej. lo enviado con el Atajo). No borra nada. */
export async function pull(store: Store, config: Config, categories: Category[], years: number[], fetcher: typeof fetch = fetch) {
  for (const anio of years) {
    const { gastos } = await call(config, { accion: 'listar', anio }, fetcher)
    const local = loadExpenses(store)
    const known = new Set([...local.map((e) => e.id), ...loadDeletions(store).map((d) => d.id)])
    const added: Expense[] = (gastos as any[])
      .filter((g) => !known.has(g.id))
      .map((g) => ({
        id: g.id,
        cents: Math.round(g.monto * 100),
        categoryId: categories.find((c) => c.name.toLowerCase() === String(g.categoria).toLowerCase())?.id ?? '',
        categoryName: g.categoria,
        note: g.nota ?? '',
        date: g.fecha,
        createdAt: 0,
        synced: true,
      }))
    if (added.length) saveExpenses(store, [...local, ...added])
  }
}
