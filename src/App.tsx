import { useEffect, useRef, useState } from 'react'
import { Pencil } from 'lucide-react'
import { CategoryEditor } from './components/CategoryEditor'
import { CategoryIcon } from './components/Icon'
import { RecentList } from './components/RecentList'
import { toISODate } from './lib/date'
import { formatNumber, formatSoles, parseAmount } from './lib/money'
import { deviceStore, loadCategories, loadExpenses, saveCategories, saveExpenses } from './lib/storage'
import type { Expense } from './lib/types'

const store = deviceStore()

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
  const todayTotal = expenses.filter((e) => e.date === today).reduce((sum, e) => sum + e.cents, 0)

  const persist = (next: Expense[]) => {
    setExpenses(next)
    return saveExpenses(store, next)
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
    const next = [...expenses, expense]
    const ok = persist(next)
    setAmount('')
    setNote('')
    setCategoryId(null)
    setPickedDate(null)
    amountRef.current?.blur()
    setToast(
      ok
        ? {
            text: `Guardado: ${formatSoles(cents)} en ${category.name}`,
            undo: () => persist(next.filter((e) => e.id !== expense.id)),
          }
        : { text: 'El teléfono no dejó guardar. El gasto se perderá al cerrar la app.' },
    )
  }

  const remove = (expense: Expense) => {
    persist(expenses.filter((e) => e.id !== expense.id))
    setToast({ text: `Borrado: ${formatSoles(expense.cents)}`, undo: () => persist(expenses) })
  }

  return (
    <main style={{ '--cat': category?.color ?? 'var(--sol)' } as React.CSSProperties}>
      <header className="top">
        <h1>Mis gastos</h1>
        <p>
          Hoy <strong>S/ {formatNumber(todayTotal)}</strong>
        </p>
      </header>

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
