import { useState } from 'react'
import { ArrowDown, ArrowUp, Plus, Trash2 } from 'lucide-react'
import { COLORS } from '../lib/categories'
import type { Category } from '../lib/types'
import { CategoryIcon, ICONS } from './Icon'

interface Props {
  categories: Category[]
  onChange: (next: Category[]) => void
  onClose: () => void
}

export function CategoryEditor({ categories, onChange, onClose }: Props) {
  const [openId, setOpenId] = useState<string | null>(null)

  const patch = (id: string, change: Partial<Category>) =>
    onChange(categories.map((c) => (c.id === id ? { ...c, ...change } : c)))

  const move = (i: number, by: number) => {
    const next = [...categories]
    const [item] = next.splice(i, 1)
    next.splice(i + by, 0, item)
    onChange(next)
  }

  const add = () => {
    const id = `cat-${Date.now().toString(36)}`
    onChange([...categories, { id, name: 'Nueva', icon: 'otros', color: COLORS[categories.length % COLORS.length] }])
    setOpenId(id)
  }

  const close = () => {
    onChange(categories.map((c) => ({ ...c, name: c.name.trim() || 'Sin nombre' })))
    onClose()
  }

  return (
    <div className="sheet" role="dialog" aria-modal="true" aria-label="Editar categorías">
      <header className="sheet-head">
        <h2>Categorías</h2>
        <button className="text-button" onClick={close}>Listo</button>
      </header>
      <ul className="edit-list">
        {categories.map((c, i) => (
          <li key={c.id} style={{ '--cat': c.color } as React.CSSProperties}>
            <div className="edit-row">
              <button
                className="edit-icon"
                aria-label={`Cambiar ícono y color de ${c.name}`}
                aria-expanded={openId === c.id}
                onClick={() => setOpenId(openId === c.id ? null : c.id)}
              >
                <CategoryIcon name={c.icon} size={22} />
              </button>
              <input
                value={c.name}
                maxLength={24}
                aria-label="Nombre de la categoría"
                onChange={(e) => patch(c.id, { name: e.target.value })}
              />
              <button className="icon-button" aria-label="Subir" disabled={i === 0} onClick={() => move(i, -1)}>
                <ArrowUp size={18} />
              </button>
              <button className="icon-button" aria-label="Bajar" disabled={i === categories.length - 1} onClick={() => move(i, 1)}>
                <ArrowDown size={18} />
              </button>
              <button
                className="icon-button"
                aria-label={`Borrar ${c.name}`}
                disabled={categories.length === 1}
                onClick={() => onChange(categories.filter((x) => x.id !== c.id))}
              >
                <Trash2 size={18} />
              </button>
            </div>
            {openId === c.id && (
              <div className="pickers">
                <div className="picker">
                  {Object.keys(ICONS).map((name) => (
                    <button key={name} aria-label={`Ícono ${name}`} aria-pressed={c.icon === name} onClick={() => patch(c.id, { icon: name })}>
                      <CategoryIcon name={name} size={20} />
                    </button>
                  ))}
                </div>
                <div className="picker">
                  {COLORS.map((color) => (
                    <button key={color} className="swatch" style={{ background: color }} aria-label={`Color ${color}`} aria-pressed={c.color === color} onClick={() => patch(c.id, { color })} />
                  ))}
                </div>
              </div>
            )}
          </li>
        ))}
      </ul>
      <button className="add-button" onClick={add}>
        <Plus size={20} /> Agregar categoría
      </button>
      <p className="hint">Borrar una categoría no borra los gastos que ya guardaste con ella.</p>
    </div>
  )
}
