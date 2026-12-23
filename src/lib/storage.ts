import { DEFAULT_CATEGORIES } from './categories'
import type { Category, Expense } from './types'

const EXPENSES_KEY = 'gastos.expenses.v1'
const CATEGORIES_KEY = 'gastos.categories.v1'

export type Store = Pick<Storage, 'getItem' | 'setItem'>

function readArray<T>(store: Store, key: string, isValid: (x: any) => boolean): T[] | null {
  try {
    const raw = store.getItem(key)
    if (raw === null) return null
    const data = JSON.parse(raw)
    return Array.isArray(data) ? (data.filter((x) => x && isValid(x)) as T[]) : null
  } catch {
    return null
  }
}

export function loadExpenses(store: Store): Expense[] {
  return (
    readArray<Expense>(
      store,
      EXPENSES_KEY,
      (x) => typeof x.id === 'string' && Number.isInteger(x.cents) && typeof x.date === 'string',
    ) ?? []
  )
}

export function loadCategories(store: Store): Category[] {
  const list = readArray<Category>(
    store,
    CATEGORIES_KEY,
    (x) => typeof x.id === 'string' && typeof x.name === 'string',
  )
  return list && list.length ? list : DEFAULT_CATEGORIES
}

/** Devuelven false si el teléfono no dejó guardar. */
function write(store: Store, key: string, value: unknown): boolean {
  try {
    store.setItem(key, JSON.stringify(value))
    return true
  } catch {
    return false
  }
}

export const saveExpenses = (store: Store, list: Expense[]) => write(store, EXPENSES_KEY, list)
export const saveCategories = (store: Store, list: Category[]) => write(store, CATEGORIES_KEY, list)

/** localStorage puede lanzar error con solo leerlo (navegación privada, iframes). */
export function deviceStore(): Store {
  try {
    const s = window.localStorage
    s.getItem(EXPENSES_KEY)
    return s
  } catch {
    const memory = new Map<string, string>()
    return {
      getItem: (k) => memory.get(k) ?? null,
      setItem: (k, v) => void memory.set(k, v),
    }
  }
}

const BUDGET_KEY = 'gastos.budget.v1'

/** Tope mensual en céntimos; 0 = sin tope. */
export function loadBudget(store: Store): number {
  const n = Number(store.getItem(BUDGET_KEY))
  return Number.isInteger(n) && n > 0 ? n : 0
}
export const saveBudget = (store: Store, cents: number) => write(store, BUDGET_KEY, cents)
