import { useState } from 'react'
import { Download } from 'lucide-react'
import { isValidUrl, ping, type Config } from '../lib/sync'

interface Props {
  config: Config | null
  status: string
  count: number
  onSave: (c: Config) => void
  onSync: () => void
  onExport: () => Promise<void>
  onClose: () => void
}

export function Settings({ config, status, count, onSave, onSync, onExport, onClose }: Props) {
  const [url, setUrl] = useState(config?.url ?? '')
  const [key, setKey] = useState(config?.key ?? '')
  const [message, setMessage] = useState('')

  const connect = async () => {
    const next = { url: url.trim(), key: key.trim() }
    if (!isValidUrl(next.url)) return setMessage('La dirección debe empezar con https://script.google.com y terminar en /exec')
    if (!next.key) return setMessage('Escribe la clave que pusiste en el script')
    setMessage('Probando…')
    try {
      await ping(next)
      onSave(next)
      setMessage('Conectado. Tus gastos se enviarán solos.')
    } catch (error) {
      setMessage((error as Error).message)
    }
  }

  return (
    <div className="sheet" role="dialog" aria-modal="true" aria-label="Ajustes">
      <header className="sheet-head">
        <h2>Ajustes</h2>
        <button className="text-button" onClick={onClose}>Listo</button>
      </header>

      <h3>Google Sheets</h3>
      <label className="field">
        Dirección del script
        <input type="url" autoComplete="off" autoCapitalize="off" spellCheck={false} placeholder="https://script.google.com/…/exec" value={url} onChange={(e) => setUrl(e.target.value)} />
      </label>
      <label className="field">
        Clave secreta
        <input type="password" autoComplete="off" value={key} onChange={(e) => setKey(e.target.value)} />
      </label>
      <button className="add-button" onClick={connect}>Probar y guardar</button>
      <p className="hint" aria-live="polite">{message}</p>
      {config && (
        <>
          <p className="hint">{status}</p>
          <button className="add-button" onClick={onSync}>Sincronizar ahora</button>
        </>
      )}

      <h3>Excel</h3>
      <button
        className="add-button"
        disabled={count === 0}
        onClick={() => onExport().catch((e: Error) => e.name !== 'AbortError' && setMessage('No se pudo crear el archivo de Excel.'))}
      >
        <Download size={20} /> Exportar todo a Excel
      </button>
      <p className="hint">{count === 0 ? 'Aún no hay gastos para exportar.' : `${count} ${count === 1 ? 'gasto guardado' : 'gastos guardados'} en este teléfono.`}</p>
    </div>
  )
}
