import { describe, expect, it } from 'vitest'
import { cargarScript } from './fake.js'

const g = (id, fecha, monto, categoria = 'Comida', nota = '') => ({ id, fecha, monto, categoria, nota })
const nombres = (libro) => libro.hojas.map((h) => h.getName())

describe('Apps Script', () => {
  it('crea un archivo por año y las hojas de mes en orden', () => {
    const s = cargarScript()
    s.post({ clave: 'secreta', accion: 'sync', gastos: [g('b', '2027-03-02', 5), g('a', '2027-01-10', 12.5), g('c', '2028-02-01', 1)] })
    expect(s.libros().map((l) => l.nombre)).toEqual(['Gastos 2027', 'Gastos 2028'])
    expect(nombres(s.libros()[0])).toEqual(['Resumen', 'Enero', 'Marzo'])
    s.post({ clave: 'secreta', accion: 'sync', gastos: [g('d', '2027-02-01', 2)] })
    expect(nombres(s.libros()[0])).toEqual(['Resumen', 'Enero', 'Febrero', 'Marzo'])
  })

  it('no duplica al reenviar, borra por ID y deja los totales debajo', () => {
    const s = cargarScript()
    const envio = { clave: 'secreta', accion: 'sync', gastos: [g('a', '2027-01-10', 12.5), g('b', '2027-01-05', 3, 'Pasajes', '=1+1')] }
    s.post(envio)
    s.post(envio)
    let filas = s.libros()[0].getSheetByName('Enero').filas()
    expect(filas.slice(1, 3).map((f) => [f[1], f[4]])).toEqual([[3, 'b'], [12.5, 'a']])
    expect(filas[1][3]).toBe('=1+1') // quedó como texto (la comilla la consume Sheets)
    expect(filas[4].slice(0, 2)).toEqual(['Total del mes', '=SUM(B2:B3)'])
    expect(filas[9]).toEqual(['Total por categoría', 'Total', '% del mes', 'Gastos'])
    expect(filas.slice(10).map((f) => f[0])).toEqual(['Comida', 'Pasajes'])
    expect(s.libros()[0].getSheetByName('Enero').getCharts()).toHaveLength(1)
    s.post({ clave: 'secreta', accion: 'sync', borrar: [{ id: 'a', fecha: '2027-01-10' }] })
    expect(s.post({ clave: 'secreta', accion: 'listar', anio: 2027 }).gastos.map((x) => x.id)).toEqual(['b'])
  })

  it('guarda en la carpeta Finanzas y recoge los archivos sueltos', () => {
    const s = cargarScript()
    const envio = (id, fecha) => s.post({ clave: 'secreta', accion: 'sync', gastos: [g(id, fecha, 1)] })
    envio('a', '2027-01-10')
    envio('b', '2028-01-10')
    expect(s.carpetas().map((c) => c.nombre)).toEqual(['Finanzas'])
    s.libros()[0].carpeta = s.raiz
    envio('c', '2027-02-01')
    expect(s.libros().map((l) => l.carpeta.nombre)).toEqual(['Finanzas', 'Finanzas'])
  })

  it('acepta el envío del Atajo con coma decimal', () => {
    const s = cargarScript()
    expect(s.post({ clave: 'secreta', monto: '8,50', categoria: 'Gym', fecha: '2027-01-15' })).toEqual({ ok: true, mensaje: 'Guardado: S/ 8.50 en Gym' })
    expect(nombres(s.libros()[0])).toEqual(['Resumen', 'Enero'])
  })

  it('rechaza clave mala y datos inválidos sin crear archivos', () => {
    const s = cargarScript()
    expect(s.post({ clave: 'x', monto: 1 }).ok).toBe(false)
    expect(s.post('no es json').ok).toBe(false)
    expect(s.post({ clave: 'secreta', monto: 'abc' }).ok).toBe(false)
    s.post({ clave: 'secreta', accion: 'sync', borrar: [{ id: 'a', fecha: '2027-01-10' }] })
    expect(s.libros()).toEqual([])
    expect(cargarScript('cambia-esta-clave').post({ clave: 'cambia-esta-clave' }).ok).toBe(false)
  })
})
