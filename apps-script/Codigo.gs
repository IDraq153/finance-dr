/**
 * Mis gastos: recibe los gastos de la app y del Atajo, y los escribe en Google Sheets.
 * Un archivo por año ("Gastos 2027") dentro de la carpeta "Finanzas" de Drive,
 * con una hoja por mes y una hoja "Resumen".
 */
const CLAVE = 'cambia-esta-clave' // Pon aquí tu clave secreta y la misma en la app.

const CARPETA = 'Finanzas'
const MESES = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
  'Julio', 'Agosto', 'Setiembre', 'Octubre', 'Noviembre', 'Diciembre']
const ENCABEZADO = ['Fecha', 'Monto', 'Categoría', 'Nota', 'ID']
const FORMATO_SOLES = '"S/" #,##0.00'

function doPost(e) {
  let pedido
  try {
    pedido = JSON.parse(e.postData.contents)
  } catch (error) {
    return responder({ ok: false, error: 'El envío no es JSON válido.' })
  }
  if (CLAVE === 'cambia-esta-clave') return responder({ ok: false, error: 'Falta cambiar CLAVE en el script.' })
  if (!pedido || pedido.clave !== CLAVE) return responder({ ok: false, error: 'La clave no coincide.' })

  const lock = LockService.getScriptLock()
  try {
    lock.waitLock(30000)
    if (pedido.accion === 'ping') return responder({ ok: true })
    if (pedido.accion === 'listar') return responder({ ok: true, gastos: listar(Number(pedido.anio)) })
    if (pedido.accion === 'sync') return responder(sincronizar(pedido.gastos || [], pedido.borrar || []))

    // Envío simple del Atajo de iOS: { clave, monto, categoria, nota?, fecha? }
    const gasto = limpiar({
      id: 'atajo-' + Utilities.getUuid(),
      fecha: pedido.fecha || hoy(),
      monto: pedido.monto,
      categoria: pedido.categoria,
      nota: pedido.nota,
    })
    if (!gasto) return responder({ ok: false, error: 'Revisa el monto y la fecha.' })
    sincronizar([gasto], [])
    return responder({ ok: true, mensaje: 'Guardado: S/ ' + gasto.monto.toFixed(2) + ' en ' + gasto.categoria })
  } catch (error) {
    return responder({ ok: false, error: String(error && error.message || error) })
  } finally {
    lock.releaseLock()
  }
}

function responder(datos) {
  return ContentService.createTextOutput(JSON.stringify(datos)).setMimeType(ContentService.MimeType.JSON)
}

function hoy() {
  return Utilities.formatDate(new Date(), 'America/Lima', 'yyyy-MM-dd')
}

/** Devuelve el gasto ya validado, o null si no sirve. */
function limpiar(g) {
  const texto = String(g.monto).replace(/S\/|\s/gi, '')
  const monto = Math.round(Number(/^\d{1,3}(,\d{3})+(\.\d+)?$/.test(texto) ? texto.replace(/,/g, '') : texto.replace(',', '.')) * 100) / 100
  const fecha = String(g.fecha)
  if (!(monto > 0) || monto > 1000000 || !/^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(fecha) || !g.id) return null
  return {
    id: String(g.id),
    fecha: fecha,
    monto: monto,
    categoria: String(g.categoria || 'Otros').trim().slice(0, 40) || 'Otros',
    nota: String(g.nota || '').slice(0, 200),
  }
}

/** Altas y bajas. Repetir el mismo envío no duplica: se identifica por ID. */
function sincronizar(gastos, borrar) {
  const meses = {}
  const delMes = (fecha) => {
    const clave = String(fecha).slice(0, 7)
    return meses[clave] || (meses[clave] = { altas: [], bajas: {} })
  }
  const rechazados = []
  gastos.forEach((g) => {
    const limpio = limpiar(g)
    if (limpio) delMes(limpio.fecha).altas.push(limpio)
    else rechazados.push(g.id)
  })
  borrar.forEach((b) => {
    if (/^\d{4}-(0[1-9]|1[0-2])/.test(b.fecha)) delMes(b.fecha).bajas[b.id] = true
  })

  Object.keys(meses).sort().forEach((clave) => {
    const anio = Number(clave.slice(0, 4))
    const mes = Number(clave.slice(5, 7)) - 1
    const cambios = meses[clave]
    // Borrar algo de un mes que no existe no debe crear archivos ni hojas.
    const libro = abrirLibro(anio, cambios.altas.length > 0)
    if (!libro) return
    let hoja = libro.getSheetByName(MESES[mes])
    if (!hoja && !cambios.altas.length) return
    if (!hoja) hoja = crearHojaMes(libro, mes)

    const nuevos = {}
    cambios.altas.forEach((g) => { nuevos[g.id] = g })
    const filas = leerHoja(hoja).filter((g) => !nuevos[g.id] && !cambios.bajas[g.id])
    Object.keys(nuevos).forEach((id) => { if (!cambios.bajas[id]) filas.push(nuevos[id]) })
    escribirHojaMes(hoja, filas)
    escribirResumen(libro, anio)
  })
  return { ok: true, rechazados: rechazados }
}

function listar(anio) {
  const libro = abrirLibro(anio, false)
  if (!libro) return []
  let todos = []
  MESES.forEach((nombre) => {
    const hoja = libro.getSheetByName(nombre)
    if (!hoja) return
    const filas = leerHoja(hoja)
    // Las filas escritas a mano reciben su ID y quedan guardadas.
    if (filas.some((g) => g.nuevoId)) escribirHojaMes(hoja, filas)
    todos = todos.concat(filas.map((g) => ({ id: g.id, fecha: g.fecha, monto: g.monto, categoria: g.categoria, nota: g.nota })))
  })
  return todos
}

function abrirLibro(anio, crear) {
  const propiedades = PropertiesService.getScriptProperties()
  const llave = 'ARCHIVO_' + anio
  const id = propiedades.getProperty(llave)
  if (id) {
    try {
      const archivo = DriveApp.getFileById(id)
      if (!archivo.isTrashed()) {
        ordenar(archivo)
        const existente = SpreadsheetApp.openById(id)
        existente.setSpreadsheetLocale('es_PE')
        return existente
      }
    } catch (error) {
      // El archivo se borró definitivamente: se crea otro abajo.
    }
  }
  if (!crear) return null
  const libro = SpreadsheetApp.create('Gastos ' + anio)
  libro.setSpreadsheetTimeZone('America/Lima')
  libro.setSpreadsheetLocale('es_PE') // Punto decimal, como en Perú.
  libro.getSheets()[0].setName('Resumen')
  propiedades.setProperty(llave, libro.getId())
  DriveApp.getFileById(libro.getId()).moveTo(carpeta())
  return libro
}

/** La carpeta "Finanzas": usa la que ya tengas o la crea. */
function carpeta() {
  const encontradas = DriveApp.getFoldersByName(CARPETA)
  while (encontradas.hasNext()) {
    const una = encontradas.next()
    if (!una.isTrashed()) return una
  }
  return DriveApp.createFolder(CARPETA)
}

/** Lleva a "Finanzas" un archivo que quedó suelto en Mi unidad. Si tú lo moviste a otro lado, ahí se queda. */
function ordenar(archivo) {
  const padres = archivo.getParents()
  if (padres.hasNext() && padres.next().getId() === DriveApp.getRootFolder().getId()) archivo.moveTo(carpeta())
}

/** Crea la hoja del mes en su lugar: Resumen, Enero, Febrero... */
function crearHojaMes(libro, mes) {
  const antes = libro.getSheets().filter((h) => {
    const i = MESES.indexOf(h.getName())
    return h.getName() === 'Resumen' || (i >= 0 && i < mes)
  }).length
  return libro.insertSheet(MESES[mes], antes)
}

/** Solo cuentan las filas con fecha y monto; los totales de abajo se ignoran. */
function leerHoja(hoja) {
  const ultima = hoja.getLastRow()
  if (ultima < 2) return []
  const dos = (n) => (n < 10 ? '0' : '') + n
  return hoja.getRange(2, 1, ultima - 1, ENCABEZADO.length).getValues()
    .filter((f) => f[0] instanceof Date && typeof f[1] === 'number')
    .map((f) => ({
      fecha: f[0].getFullYear() + '-' + dos(f[0].getMonth() + 1) + '-' + dos(f[0].getDate()),
      monto: f[1],
      categoria: String(f[2] || 'Otros'),
      nota: String(f[3]),
      id: String(f[4] || 'hoja-' + Utilities.getUuid()),
      nuevoId: !f[4],
    }))
}

/** Evita que un texto como "=algo" se ejecute como fórmula. */
function comoTexto(valor) {
  return /^[=+\-@']/.test(valor) ? "'" + valor : valor
}

const OSCURO = '#2a1e36'
const AMARILLO = '#ffd23f'
const CEBRA = '#f6f2fa'
const BORDE = '#d9d0e3'
const COLORES = { comida: '#ff8a5c', pasajes: '#5cc8ff', salidas: '#ff6fb5', 'cosas para la pc': '#a693ff',
  universidad: '#4fe0c0', gym: '#b7e35c', otros: '#c9c0d6' }
const EXTRAS = ['#ff6b6b', '#ffb84d', '#7fd1ae', '#8fb4ff', '#e59cff']

/** El mismo color que en la app; las categorías nuevas reciben uno fijo según su nombre. */
function colorDe(categoria) {
  const nombre = String(categoria).toLowerCase()
  if (COLORES[nombre]) return COLORES[nombre]
  return EXTRAS[nombre.split('').reduce((suma, letra) => suma + letra.charCodeAt(0), 0) % EXTRAS.length]
}

function titulo(rango) {
  return rango.setBackground(OSCURO).setFontColor('#ffffff').setFontWeight('bold').setHorizontalAlignment('center')
}

function marco(rango) {
  return rango.setBorder(true, true, true, true, true, true, BORDE, SpreadsheetApp.BorderStyle.SOLID)
}

/** clear() no quita los gráficos: se borran y se vuelven a dibujar. Si fallan, los datos igual quedan. */
function graficar(hoja, tipo, rango, columna, opciones) {
  try {
    hoja.getCharts().forEach((g) => hoja.removeChart(g))
    if (!rango) return
    let grafico = hoja.newChart().setChartType(tipo).addRange(rango).setPosition(2, columna, 10, 0)
    Object.keys(opciones).forEach((k) => { grafico = grafico.setOption(k, opciones[k]) })
    hoja.insertChart(grafico.build())
  } catch (error) {
    Logger.log('No se pudo dibujar el gráfico: ' + error)
  }
}

function escribirHojaMes(hoja, gastos) {
  gastos.sort((a, b) => a.fecha.localeCompare(b.fecha))
  hoja.clear()
  titulo(hoja.getRange(1, 1, 1, ENCABEZADO.length)).setValues([ENCABEZADO])
  hoja.setFrozenRows(1)
  const n = gastos.length
  if (n) {
    hoja.getRange(2, 1, n, ENCABEZADO.length).setValues(gastos.map((g) => {
      const p = g.fecha.split('-').map(Number)
      return [new Date(p[0], p[1] - 1, p[2], 12), g.monto, comoTexto(g.categoria), comoTexto(g.nota), g.id]
    }))
    hoja.getRange(2, 1, n, 1).setNumberFormat('ddd dd/mm/yyyy').setHorizontalAlignment('center')
    hoja.getRange(2, 2, n, 1).setNumberFormat(FORMATO_SOLES).setFontWeight('bold')
    hoja.getRange(2, 1, n, 4).setBackgrounds(gastos.map((g, i) => {
      const base = i % 2 ? CEBRA : '#ffffff'
      return [base, base, colorDe(g.categoria), base]
    }))
    marco(hoja.getRange(2, 1, n, 4))
  }

  const fin = Math.max(n + 1, 2)
  const datos = 'B2:B' + fin
  let fila = n + 3
  const filaTotal = fila
  const indicadores = [
    ['Total del mes', '=SUM(' + datos + ')', FORMATO_SOLES],
    ['Número de gastos', '=COUNT(' + datos + ')', '0'],
    ['Promedio por gasto', '=IFERROR(AVERAGE(' + datos + ');0)', FORMATO_SOLES],
    ['Gasto más grande', '=MAX(' + datos + ')', FORMATO_SOLES],
  ]
  indicadores.forEach((indicador, i) => {
    hoja.getRange(fila, 1).setValue(indicador[0]).setFontWeight('bold')
    hoja.getRange(fila, 2).setFormula(indicador[1]).setNumberFormat(indicador[2]).setFontWeight('bold')
    if (i === 0) hoja.getRange(fila, 1, 1, 2).setBackground(AMARILLO).setFontSize(13)
    marco(hoja.getRange(fila, 1, 1, 2))
    fila += 1
  })

  fila += 1
  const cabecera = fila
  titulo(hoja.getRange(fila, 1, 1, 4)).setValues([['Total por categoría', 'Total', '% del mes', 'Gastos']])
  const categorias = gastos.map((g) => g.categoria).filter((c, i, todas) => todas.indexOf(c) === i).sort()
  categorias.forEach((categoria) => {
    fila += 1
    hoja.getRange(fila, 1).setValue(comoTexto(categoria)).setBackground(colorDe(categoria)).setFontWeight('bold')
    hoja.getRange(fila, 2).setFormula('=SUMIF(C2:C' + fin + ';A' + fila + ';' + datos + ')').setNumberFormat(FORMATO_SOLES)
    hoja.getRange(fila, 3).setFormula('=IFERROR(B' + fila + '/B' + filaTotal + ';0)').setNumberFormat('0%').setHorizontalAlignment('center')
    hoja.getRange(fila, 4).setFormula('=COUNTIF(C2:C' + fin + ';A' + fila + ')').setHorizontalAlignment('center')
  })
  marco(hoja.getRange(cabecera, 1, categorias.length + 1, 4))

  hoja.hideColumns(5)
  hoja.setColumnWidth(1, 170)
  hoja.setColumnWidth(2, 120)
  hoja.setColumnWidth(3, 160)
  hoja.setColumnWidth(4, 240)
  graficar(hoja, Charts.ChartType.PIE, categorias.length ? hoja.getRange(cabecera + 1, 1, categorias.length, 2) : null, 6,
    { title: 'Gasto por categoría', pieHole: 0.5, colors: categorias.map(colorDe), width: 480, height: 320 })
}

function escribirResumen(libro, anio) {
  const hoja = libro.getSheetByName('Resumen') || libro.insertSheet('Resumen', 0)
  hoja.clear()
  titulo(hoja.getRange(1, 1, 1, 4)).setValues([['Mes (' + anio + ')', 'Total', 'Gastos', '% del año']])
  MESES.forEach((nombre, i) => {
    const fila = i + 2
    const existe = libro.getSheetByName(nombre)
    hoja.getRange(fila, 1, 1, 4).setBackground(i % 2 ? CEBRA : '#ffffff')
    hoja.getRange(fila, 1).setValue(nombre)
    const total = hoja.getRange(fila, 2)
    const cuantos = hoja.getRange(fila, 3)
    // SUMIF sobre la columna ID: suma los gastos y no los totales de abajo.
    if (existe) {
      total.setFormula("=SUMIF('" + nombre + "'!E2:E;\"?*\";'" + nombre + "'!B2:B)")
      cuantos.setFormula("=COUNTIF('" + nombre + "'!E2:E;\"?*\")")
    } else {
      total.setValue(0)
      cuantos.setValue(0)
    }
    total.setNumberFormat(FORMATO_SOLES)
    cuantos.setHorizontalAlignment('center')
    hoja.getRange(fila, 4).setFormula('=IFERROR(B' + fila + '/B14;0)').setNumberFormat('0%').setHorizontalAlignment('center')
  })
  hoja.getRange(14, 1, 1, 4).setBackground(AMARILLO).setFontWeight('bold').setFontSize(13)
  hoja.getRange(14, 1).setValue('Total del año')
  hoja.getRange(14, 2).setFormula('=SUM(B2:B13)').setNumberFormat(FORMATO_SOLES)
  hoja.getRange(14, 3).setFormula('=SUM(C2:C13)').setHorizontalAlignment('center')
  marco(hoja.getRange(1, 1, 14, 4))
  hoja.setFrozenRows(1)
  hoja.setColumnWidth(1, 150)
  hoja.setColumnWidth(2, 130)
  graficar(hoja, Charts.ChartType.COLUMN, hoja.getRange(1, 1, 13, 2), 6,
    { title: 'Gasto por mes', colors: ['#6c4a8f'], legend: { position: 'none' }, width: 640, height: 320 })
}

/** Ejecútala una vez desde el editor: pide los permisos y anota un gasto de prueba de S/ 1. */
function probar() {
  sincronizar([{ id: 'prueba', fecha: hoy(), monto: 1, categoria: 'Otros', nota: 'Prueba (puedes borrar esta fila)' }], [])
  Logger.log('Listo. Busca en tu Google Drive, carpeta "' + CARPETA + '", el archivo "Gastos ' + hoy().slice(0, 4) + '".')
}
