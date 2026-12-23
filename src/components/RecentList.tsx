import { Trash2 } from 'lucide-react'
import { dayLabel } from '../lib/date'
import { formatSoles } from '../lib/money'
import type { Category, Expense } from '../lib/types'
import { CategoryIcon } from './Icon'

interface Props {
  expenses: Expense[]
  categories: Category[]
  onDelete: (e: Expense) => void
}

const LIMIT = 15

export function RecentList({ expenses, categories, onDelete }: Props) {
  const sorted = [...expenses].sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt)
  const shown = sorted.slice(0, LIMIT)

  return (
    <section className="recent" aria-label="Últimos gastos">
      <h2>Últimos gastos</h2>
      {shown.length === 0 && <p className="hint">Aún no hay gastos. Toca una categoría y escribe el monto.</p>}
      <ul>
        {shown.map((e) => {
          const cat = categories.find((c) => c.id === e.categoryId)
          return (
            <li key={e.id} style={{ '--cat': cat?.color ?? '#c9c0d6' } as React.CSSProperties}>
              <span className="badge"><CategoryIcon name={cat?.icon ?? 'otros'} size={18} /></span>
              <span className="what">
                <strong>{cat?.name ?? e.categoryName}</strong>
                <small>{dayLabel(e.date)}{e.note && `, ${e.note}`}</small>
              </span>
              <span className="amount">{formatSoles(e.cents)}</span>
              <button className="icon-button" aria-label={`Borrar gasto de ${formatSoles(e.cents)}`} onClick={() => onDelete(e)}>
                <Trash2 size={17} />
              </button>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
