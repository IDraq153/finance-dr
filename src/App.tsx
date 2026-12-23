import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react'
import { ChartPie, Pencil, Plus, Settings as Gear, TriangleAlert } from 'lucide-react'
import { CategoryEditor } from './components/CategoryEditor'
import { CategoryIcon } from './components/Icon'
import { RecentList } from './components/RecentList'
import { Settings } from './components/Settings'
import { toISODate } from './lib/date'
import { exportExcel } from './lib/export'
import { formatNumber, formatSoles, parseAmount } from './lib/money'
import { deviceStore, loadBudget, loadCategories, loadExpenses, saveBudget, saveCategories, saveExpenses } from './lib/storage'
import { loadConfig, loadDeletions, pendingCount, pull, push, saveConfig, saveDeletions } from './lib/sync'
import { budgetStatus, periodFor, total, within } from './lib/summary'
import type { Expense } from './lib/types'

const store = deviceStore()
// Los gráficos se cargan aparte para que Registrar abra rápido.
const Dashboard = lazy(() => import('./components/Dashboard'))

interface Toast {
  text: string
  undo?: () => void
}

export default function App() {
  const [expenses, setExpenses] = useState(() => loadExpenses(store))
  const [categories, setCategories] = useState(() => loadCategories(store))
  const [categoryId, setCategoryId] = useState<string | null>(null)
  const [amount, setAmount] = useState('')
  const [note, setNote] = useState('')
  const [today, setToday] = useState(() => toISODate(new Date()))
  /** null = hoy. Así la app abierta desde ayer no guarda con la fecha vieja. */
  const [pickedDate, setPickedDate] = useState<string | null>(null)
  const [editing, setEditing] = useState(false)
  const [toast, setToast] = useState<Toast | null>(null)
  const amountRef = useRef<HTMLInputElement>(null)
  const [config, setConfig] = useState(() => loadConfig(store))
  const [settings, setSettings] = useState(false)
  const [tab, setTab] = useState<'add' | 'summary'>('add')
  const [budget, setBudget] = useState(() => loadBudget(store))
  const [syncError, setSyncError] = useState('')
  const [sending, setSending] = useState(false)
  const busy = useRef<Promise<void> | null>(null)
  const again = useRef(false)

  /** Un solo envío a la vez; si llega otro pedido, se repite al terminar. */
  const sync = useCallback((download = false) => {
    const current = loadConfig(store)
    if (!current) return
    if (busy.current) {
      again.current = true
      return
    }
    setSending(true)
    busy.current = (async () => {
      try {
        await push(store, current)
        if (download) {
          const year = new Date().getFullYear()
          await pull(store, current, loadCategories(store), [year - 1, year])
        }
        setSyncError('')
      } catch (error) {
        setSyncError((error as Error).message)
        again.current = false
      } finally {
        setExpenses(loadExpenses(store))
        setSending(false)
        busy.current = null
        if (again.current) {
          again.current = false
          sync()
        }
      }
    })()
  }, [])

  useEffect(() => {
    const wake = () => document.visibilityState === 'visible' && sync(true)
    wake()
    window.addEventListener('online', wake)
    document.addEventListener('visibilitychange', wake)
    return () => {
      window.removeEventListener('online', wake)
      document.removeEventListener('visibilitychange', wake)
    }
  }, [sync])

  useEffect(() => {
    const refresh = () => setToday(toISODate(new Date()))
    document.addEventListener('visibilitychange', refresh)
    const timer = setInterval(refresh, 60_000)
    return () => {
      document.removeEventListener('visibilitychange', refresh)
      clearInterval(timer)
    }
  }, [])

  useEffect(() => {
    if (!toast) return
    const t = setTimeout(() => setToast(null), 5000)
    return () => clearTimeout(t)
  }, [toast])

  const category = categories.find((c) => c.id === categoryId)
  const cents = parseAmount(amount)
  const date = pickedDate ?? today
  const pending = pendingCount(store)
  const month = periodFor('month', today)
  const monthSpent = total(within(expenses, month.start, month.end))
  const budgetNow = budgetStatus(monthSpent, budget)
  const todayTotal = expenses.filter((e) => e.date === today).reduce((sum, e) => sum + e.cents, 0)

  /** Cambia la lista a partir de lo guardado, para no pisar lo que dejó la sincronización. */
  const persist = (change: (list: Expense[]) => Expense[]) => {
    const next = change(loadExpenses(store))
    setExpenses(next)
    const ok = saveExpenses(store, next)
    sync()
    return ok
  }

  const drop = (expense: Expense) => {
    if (config) saveDeletions(store, [...loadDeletions(store), { id: expense.id, date: expense.date }])
    persist((list) => list.filter((e) => e.id !== expense.id))
  }

  const restore = (expense: Expense) => {
    saveDeletions(store, loadDeletions(store).filter((d) => d.id !== expense.id))
    persist((list) => [...list.filter((e) => e.id !== expense.id), { ...expense, synced: false }])
  }

  const pick = (id: string) => {
    setCategoryId(id)
    // Dentro del toque, para que iOS abra el teclado numérico.
    amountRef.current?.focus()
  }

  const save = (event: React.SyntheticEvent) => {
    event.preventDefault()
    if (!category) return setToast({ text: 'Elige una categoría' })
    if (cents === null) {
      amountRef.current?.focus()
      return setToast({ text: 'Escribe un monto válido, por ejemplo 8.50' })
    }
    const now = Date.now()
    const expense: Expense = {
      id: `${now.toString(36)}-${Math.random().toString(36).slice(2, 8)}`,
      cents,
      categoryId: category.id,
      categoryName: category.name,
      note: note.trim(),
      date: pickedDate ?? toISODate(new Date()),
      createdAt: now,
      synced: false,
    }
    const ok = persist((list) => [...list, expense])
    setAmount('')
    setNote('')
    setCategoryId(null)
    setPickedDate(null)
    amountRef.current?.blur()
    const inMonth = expense.date >= month.start && expense.date <= month.end
    const after = budgetStatus(monthSpent + (inMonth ? cents : 0), budget)
    const crossed = inMonth && after.level !== budgetNow.level
    setToast(
      ok
        ? {
            text: crossed
              ? `Guardado. ${after.level === 'over' ? 'Pasaste el 100% de tu tope del mes.' : 'Llegaste al 80% de tu tope del mes.'}`
              : `Guardado: ${formatSoles(cents)} en ${category.name}`,
            undo: () => drop(expense),
          }
        : { text: 'El teléfono no dejó guardar. El gasto se perderá al cerrar la app.' },
    )
  }

  const remove = (expense: Expense) => {
    drop(expense)
    setToast({ text: `Borrado: ${formatSoles(expense.cents)}`, undo: () => restore(expense) })
  }

  return (
    <main style={{ '--cat': category?.color ?? 'var(--sol)' } as React.CSSProperties}>
      <header className="top">
        <h1>Mis gastos</h1>
        <p>
          Hoy <strong>S/ {formatNumber(todayTotal)}</strong>
        </p>
        <button className="icon-button" aria-label="Ajustes" onClick={() => setSettings(true)}>
          <Gear size={20} />
        </button>
      </header>
      {config && (syncError || pending > 0) && (
        <button className="status" data-error={Boolean(syncError)} onClick={() => sync(true)}>
          {sending ? 'Enviando…' : `${pending} por enviar. Toca para reintentar.`}
        </button>
      )}

      {tab === 'summary' ? (
        <Suspense fallback={<p className="hint">Cargando gráficos…</p>}>
          <Dashboard
            expenses={expenses}
            categories={categories}
            today={today}
            budget={budget}
            onBudget={(cents) => {
              setBudget(cents)
              saveBudget(store, cents)
            }}
          />
        </Suspense>
      ) : (
        <>
      {budgetNow.level !== 'ok' && (
        <button className="alert" data-level={budgetNow.level} onClick={() => setTab('summary')}>
          <TriangleAlert size={18} aria-hidden="true" />
          {budgetNow.level === 'over'
            ? `Pasaste tu tope del mes por ${formatSoles(-budgetNow.left)}`
            : `Vas en ${Math.floor(budgetNow.ratio * 100)}% de tu tope del mes`}
        </button>
      )}
      <form onSubmit={save} noValidate>
        <label className="amount-field">
          <span aria-hidden="true">S/</span>
          <input
            ref={amountRef}
            inputMode="decimal"
            enterKeyHint="done"
            autoComplete="off"
            placeholder="0.00"
            style={{ width: `${Math.max(4, amount.length)}ch` }}
            aria-label="Monto en soles"
            maxLength={12}
            value={amount}
            onChange={(e) => setAmount(e.target.value.replace(/[^\d.,]/g, ''))}
          />
        </label>

        <div className="grid" role="group" aria-label="Categoría">
          {categories.map((c) => (
            <button
              type="button"
              key={c.id}
              className="tile"
              aria-pressed={c.id === categoryId}
              style={{ '--cat': c.color } as React.CSSProperties}
              onClick={() => pick(c.id)}
            >
              <CategoryIcon name={c.icon} />
              <span>{c.name}</span>
            </button>
          ))}
          <button type="button" className="tile edit-tile" onClick={() => setEditing(true)}>
            <Pencil size={24} aria-hidden="true" />
            <span>Editar</span>
          </button>
        </div>

        <div className="extras">
          <input className="note" placeholder="Nota (opcional)" aria-label="Nota" maxLength={80} value={note} onChange={(e) => setNote(e.target.value)} />
          <input
            className="date"
            type="date"
            aria-label="Fecha"
            value={date}
            onChange={(e) => setPickedDate(e.target.value && e.target.value !== today ? e.target.value : null)}
          />
        </div>

        <button className="save" type="button" onClick={save} data-ready={Boolean(category && cents !== null)}>
          Guardar
        </button>
      </form>

      <RecentList expenses={expenses} categories={categories} onDelete={remove} />
        </>
      )}

      <nav className="tabs">
        <button aria-current={tab === 'add' ? 'page' : undefined} onClick={() => setTab('add')}>
          <Plus size={22} aria-hidden="true" /> Registrar
        </button>
        <button aria-current={tab === 'summary' ? 'page' : undefined} onClick={() => setTab('summary')}>
          <ChartPie size={22} aria-hidden="true" /> Resumen
        </button>
      </nav>

      {editing && (
        <CategoryEditor
          categories={categories}
          onClose={() => setEditing(false)}
          onChange={(next) => {
            setCategories(next)
            saveCategories(store, next)
            if (!next.some((c) => c.id === categoryId)) setCategoryId(null)
          }}
        />
      )}

      {settings && (
        <Settings
          config={config}
          status={syncError || (sending ? 'Enviando…' : pending ? `${pending} por enviar` : 'Todo está en tu hoja de cálculo.')}
          count={expenses.length}
          onSave={(next) => {
            saveConfig(store, next)
            setConfig(next)
            sync(true)
          }}
          onSync={() => sync(true)}
          onExport={() => exportExcel(expenses, `mis-gastos-${today}.xlsx`, categories)}
          onClose={() => setSettings(false)}
        />
      )}

      <div className="toast-zone" aria-live="polite">
        {toast && (
          <div className="toast">
            <span>{toast.text}</span>
            {toast.undo && (
              <button
                onClick={() => {
                  toast.undo?.()
                  setToast(null)
                }}
              >
                Deshacer
              </button>
            )}
          </div>
        )}
      </div>
    </main>
  )
}
