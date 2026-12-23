import { useState } from 'react'
import { ChevronLeft, ChevronRight, TrendingDown, TrendingUp, TriangleAlert } from 'lucide-react'
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { dayLabel, fromISODate } from '../lib/date'
import { formatSoles, parseAmount } from '../lib/money'
import { budgetStatus, byCategory, byWeekday, cumulative, summarize, top, total, within, periodFor, type Kind, type Period } from '../lib/summary'
import type { Category, Expense } from '../lib/types'

interface Props {
  expenses: Expense[]
  categories: Category[]
  today: string
  budget: number
  onBudget: (cents: number) => void
}

const axis = { fill: '#b6a8c6', fontSize: 12 }
const soles = (v: unknown) => formatSoles(Number(v))
const short = (cents: number) => (cents >= 100_000 ? `${+(cents / 100_000).toFixed(1)}k` : String(Math.round(cents / 100)))
const tooltipProps = {
  contentStyle: { background: '#f7f2fb', border: 0, borderRadius: 10, color: '#1b1224' },
  itemStyle: { color: '#1b1224' },
  labelStyle: { color: '#1b1224', fontWeight: 600 },
}

function periodName(p: Period, offset: number) {
  const start = fromISODate(p.start)
  if (p.kind === 'month') {
    const text = start.toLocaleDateString('es-PE', { month: 'long', year: 'numeric' })
    return text.charAt(0).toUpperCase() + text.slice(1)
  }
  if (offset === 0) return 'Esta semana'
  const short = (d: Date) => d.toLocaleDateString('es-PE', { day: 'numeric', month: 'short' })
  return `${short(start)} al ${short(fromISODate(p.end))}`
}

export default function Dashboard({ expenses, categories, today, budget, onBudget }: Props) {
  const [kind, setKind] = useState<Kind>('month')
  const [offset, setOffset] = useState(0)
  const s = summarize(expenses, kind, today, offset)
  const colorOf = (id: string) => categories.find((c) => c.id === id)?.color ?? '#c9c0d6'
  const nameOf = (id: string, fallback: string) => categories.find((c) => c.id === id)?.name ?? fallback
  const slices = byCategory(s.items).map((c) => ({ ...c, name: nameOf(c.id, c.name), color: colorOf(c.id) }))
  const unit = kind === 'week' ? 'semana' : 'mes'
  const against = offset === 0 ? `vs. ${kind === 'week' ? 'la semana pasada' : 'el mes pasado'} a esta altura` : `vs. ${kind === 'week' ? 'la semana' : 'el mes'} anterior`

  return (
    <div className="dashboard">
      <div className="segmented" role="group" aria-label="Periodo">
        {(['week', 'month'] as const).map((k) => (
          <button key={k} aria-pressed={kind === k} onClick={() => { setKind(k); setOffset(0) }}>
            {k === 'week' ? 'Semana' : 'Mes'}
          </button>
        ))}
      </div>

      <div className="pager">
        <button className="icon-button" aria-label={`Ver ${unit} anterior`} onClick={() => setOffset(offset - 1)}><ChevronLeft /></button>
        <h2>{periodName(s.period, offset)}</h2>
        <button className="icon-button" aria-label={`Ver ${unit} siguiente`} disabled={offset === 0} onClick={() => setOffset(offset + 1)}><ChevronRight /></button>
      </div>

      <section className="hero">
        <p className="big">{formatSoles(s.total)}</p>
        <p>{formatSoles(s.dailyAverage)} por día en promedio</p>
        {s.change === null ? (
          <p className="change">Sin gastos en {kind === 'week' ? 'la semana' : 'el mes'} anterior para comparar.</p>
        ) : (
          <p className="change">
            {s.change > 0 ? <TrendingUp size={18} aria-hidden="true" /> : <TrendingDown size={18} aria-hidden="true" />}
            <strong>{s.change > 0 ? `${s.change}% más` : s.change < 0 ? `${-s.change}% menos` : 'Igual'}</strong> {against}
          </p>
        )}
      </section>

      {kind === 'month' && <Budget spent={total(within(expenses, periodFor('month', today).start, periodFor('month', today).end))} budget={budget} onBudget={onBudget} />}

      {s.items.length === 0 ? (
        <p className="hint">No hay gastos en {kind === 'week' ? 'esta semana' : 'este mes'}. Anota uno en Registrar y aquí verás los gráficos.</p>
      ) : (
        <>
          <section className="card">
            <h3>Por categoría</h3>
            <div aria-hidden="true">
              <ResponsiveContainer width="100%" height={200}>
                <PieChart>
                  <Pie data={slices} dataKey="cents" nameKey="name" innerRadius={58} outerRadius={92} stroke="#2a1e36" strokeWidth={2} animationDuration={700}>
                    {slices.map((c) => <Cell key={c.name} fill={c.color} />)}
                  </Pie>
                  <Tooltip formatter={soles} {...tooltipProps} />
                </PieChart>
              </ResponsiveContainer>
            </div>
            <ul className="legend">
              {slices.map((c) => (
                <li key={c.name}>
                  <i style={{ background: c.color }} />
                  <span>{c.name}</span>
                  <small>{Math.round((c.cents / s.total) * 100)}%</small>
                  <b>{formatSoles(c.cents)}</b>
                </li>
              ))}
            </ul>
          </section>

          <section className="card">
            <h3>Por día de la semana</h3>
            <ResponsiveContainer width="100%" height={180}>
              <BarChart data={byWeekday(s.items)} margin={{ top: 8, right: 0, bottom: 0, left: 0 }}>
                <CartesianGrid stroke="#372847" vertical={false} />
                <XAxis dataKey="day" tick={axis} tickLine={false} axisLine={{ stroke: '#4a3a5c' }} />
                <YAxis width={36} tick={axis} tickLine={false} axisLine={false} tickFormatter={short} />
                <Tooltip formatter={(v) => [soles(v), 'Gasto']} cursor={{ fill: '#372847' }} {...tooltipProps} />
                <Bar dataKey="cents" fill="#ffd23f" radius={[4, 4, 0, 0]} maxBarSize={28} animationDuration={700} />
              </BarChart>
            </ResponsiveContainer>
          </section>

          {kind === 'month' && (
            <section className="card">
              <h3>Acumulado del mes</h3>
              <ResponsiveContainer width="100%" height={190}>
                <AreaChart data={cumulative(s.items, s.period, today)} margin={{ top: 12, right: 8, bottom: 0, left: 0 }}>
                  <CartesianGrid stroke="#372847" vertical={false} />
                  <XAxis dataKey="day" type="number" domain={[1, s.period.days]} ticks={[1, 8, 15, 22, s.period.days]} tick={axis} tickLine={false} axisLine={{ stroke: '#4a3a5c' }} />
                  <YAxis width={36} tick={axis} tickLine={false} axisLine={false} tickFormatter={short} domain={[0, (max: number) => Math.max(max, budget)]} />
                  <Tooltip formatter={(v) => [soles(v), 'Acumulado']} labelFormatter={(d) => `Día ${d}`} {...tooltipProps} />
                  {budget > 0 && <ReferenceLine y={budget} stroke="#ff6b6b" strokeDasharray="5 4" label={{ value: 'Tope', position: 'insideTopLeft', fill: '#b6a8c6', fontSize: 12 }} />}
                  <Area dataKey="cents" type="monotone" stroke="#ffd23f" strokeWidth={2} fill="#ffd23f" fillOpacity={0.15} animationDuration={900} />
                </AreaChart>
              </ResponsiveContainer>
            </section>
          )}

          {kind === 'month' && (
            <section className="card">
              <h3>Los 5 gastos más grandes</h3>
              <ol className="top5">
                {top(s.items).map((e) => (
                  <li key={e.id}>
                    <i style={{ background: colorOf(e.categoryId) }} />
                    <span>
                      {nameOf(e.categoryId, e.categoryName)}
                      <small>{dayLabel(e.date, fromISODate(today))}{e.note && `, ${e.note}`}</small>
                    </span>
                    <b>{formatSoles(e.cents)}</b>
                  </li>
                ))}
              </ol>
            </section>
          )}
        </>
      )}
    </div>
  )
}

function Budget({ spent, budget, onBudget }: { spent: number; budget: number; onBudget: (c: number) => void }) {
  const [editing, setEditing] = useState(false)
  const [text, setText] = useState('')
  const status = budgetStatus(spent, budget)
  const value = parseAmount(text)

  const save = () => {
    if (text.trim() === '') onBudget(0)
    else if (value !== null) onBudget(value)
    else return
    setEditing(false)
  }

  return (
    <section className="card budget" data-level={status.level}>
      <div className="budget-head">
        <h3>Tope de este mes</h3>
        {!editing && (
          <button className="text-button" onClick={() => { setText(budget ? String(budget / 100) : ''); setEditing(true) }}>
            {budget ? 'Cambiar' : 'Poner tope'}
          </button>
        )}
      </div>
      {editing ? (
        <form className="budget-form" onSubmit={(e) => { e.preventDefault(); save() }}>
          <input autoFocus inputMode="decimal" aria-label="Tope mensual en soles" placeholder="Monto en S/ (vacío = sin tope)" value={text} onChange={(e) => setText(e.target.value)} />
          <button type="button" className="text-button" onClick={save}>Guardar</button>
        </form>
      ) : budget ? (
        <>
          <div className="meter" role="meter" aria-label="Tope usado" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.min(100, Math.round(status.ratio * 100))}>
            <div style={{ width: `${Math.min(100, status.ratio * 100)}%` }} />
          </div>
          <p>
            {status.left >= 0 ? <>Te quedan <strong>{formatSoles(status.left)}</strong></> : <>Te pasaste por <strong>{formatSoles(-status.left)}</strong></>} de {formatSoles(budget)}
          </p>
          {status.level !== 'ok' && (
            <p className="warn"><TriangleAlert size={18} aria-hidden="true" /> {status.level === 'over' ? 'Pasaste el 100% de tu tope.' : 'Ya usaste el 80% o más de tu tope.'}</p>
          )}
        </>
      ) : (
        <p className="hint">Sin tope. Pon uno para ver cuánto te queda y recibir avisos.</p>
      )}
    </section>
  )
}
