// Google Sheets simulado para probar Codigo.gs sin cuenta de Google.
import { readFileSync } from 'node:fs'
import vm from 'node:vm'

export function cargarScript(clave = 'secreta') {
  const libros = new Map()
  let n = 0
  const hoja = (nombre) => {
    let celdas = []
    const rango = (f, c, nf = 1, nc = 1) => {
      const cada = (fn) => {
        for (let i = 0; i < nf; i++) for (let j = 0; j < nc; j++) fn(f - 1 + i, c - 1 + j, i, j)
      }
      const poner = (i, j, v) => {
        celdas[i] ??= []
        celdas[i][j] = typeof v === 'string' && v.startsWith("'") ? v.slice(1) : v
      }
      const metodos = {
        getValues: () => Array.from({ length: nf }, (_, i) => Array.from({ length: nc }, (_, j) => celdas[f - 1 + i]?.[c - 1 + j] ?? '')),
        setValues: (v) => (cada((a, b, i, j) => poner(a, b, v[i][j])), r),
        setValue: (v) => (cada((a, b) => poner(a, b, v)), r),
        setFormula: (v) => (cada((a, b) => poner(a, b, v)), r),
      }
      // Los métodos de formato no cambian los datos: solo devuelven el mismo rango.
      const r = new Proxy(metodos, { get: (t, k) => t[k] ?? (() => r) })
      return r
    }
    const graficos = []
    const constructor = new Proxy({}, { get: (_, k) => (k === 'build' ? () => ({}) : () => constructor) })
    return {
      getName: () => nombre,
      setName: (x) => void (nombre = x),
      getRange: rango,
      getLastRow: () => celdas.length,
      clear: () => void (celdas = []),
      setFrozenRows: () => {},
      hideColumns: () => {},
      setColumnWidth: () => {},
      filas: () => celdas,
      newChart: () => constructor,
      insertChart: (g) => void graficos.push(g),
      getCharts: () => [...graficos],
      removeChart: (g) => void graficos.splice(graficos.indexOf(g), 1),
      getRowHeight: () => 21,
    }
  }
  const lista = (items) => {
    let i = 0
    return { hasNext: () => i < items.length, next: () => items[i++] }
  }
  const nuevaCarpeta = (nombre) => ({ nombre, getId: () => `carpeta-${nombre}`, isTrashed: () => false })
  const raiz = nuevaCarpeta('Mi unidad')
  const carpetas = []
  const crear = (nombre) => {
    const id = `libro-${++n}`
    const hojas = [hoja('Hoja 1')]
    const libro = {
      nombre,
      hojas,
      papelera: false,
      getId: () => id,
      setSpreadsheetTimeZone: () => {},
      setSpreadsheetLocale: () => {},
      carpeta: raiz,
      getSheets: () => hojas,
      getSheetByName: (x) => hojas.find((h) => h.getName() === x) ?? null,
      insertSheet: (x, i) => {
        const h = hoja(x)
        hojas.splice(i, 0, h)
        return h
      },
    }
    libros.set(id, libro)
    return libro
  }
  const props = new Map()
  let uuid = 0
  const contexto = vm.createContext({
    Date,
    SpreadsheetApp: { create: crear, openById: (id) => libros.get(id), BorderStyle: { SOLID: 'solid' } },
    Charts: { ChartType: { PIE: 'pie', COLUMN: 'column' } },
    Logger: { log: (x) => { throw new Error(x) } },
    DriveApp: {
      getFileById: (id) => ({
        isTrashed: () => libros.get(id).papelera,
        getParents: () => lista([libros.get(id).carpeta]),
        moveTo: (c) => void (libros.get(id).carpeta = c),
      }),
      getRootFolder: () => raiz,
      getFoldersByName: (x) => lista(carpetas.filter((c) => c.nombre === x)),
      createFolder: (x) => {
        const c = nuevaCarpeta(x)
        carpetas.push(c)
        return c
      },
    },
    PropertiesService: { getScriptProperties: () => ({ getProperty: (k) => props.get(k) ?? null, setProperty: (k, v) => props.set(k, v) }) },
    LockService: { getScriptLock: () => ({ waitLock: () => {}, releaseLock: () => {} }) },
    ContentService: { MimeType: { JSON: 'json' }, createTextOutput: (t) => ({ setMimeType: () => t }) },
    Utilities: { getUuid: () => `u${++uuid}`, formatDate: (d) => d.toLocaleDateString('en-CA', { timeZone: 'America/Lima' }) },
  })
  const fuente = readFileSync(new URL('./Codigo.gs', import.meta.url), 'utf8')
  vm.runInContext(fuente.replace("const CLAVE = 'cambia-esta-clave'", `const CLAVE = '${clave}'`), contexto)
  return {
    libros: () => [...libros.values()],
    carpetas: () => carpetas,
    raiz,
    post: (cuerpo) => JSON.parse(contexto.doPost({ postData: { contents: typeof cuerpo === 'string' ? cuerpo : JSON.stringify(cuerpo) } })),
  }
}
