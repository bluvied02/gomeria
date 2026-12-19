'use strict'
// LAS CUENTAS DE LA GOMERIA (sin pantalla ni internet, para poder probarlas solas)
//
//   - Medidas de cubiertas: "1756514", "175 65 14" y "175/65R14" son la misma.
//   - Precio de venta desde el costo y el porcentaje; cuotas con recargo.
//   - Cuenta corriente de cada cliente: los pagos hechos para una venta van a esa
//     venta; los pagos "a cuenta" van cancelando lo mas viejo primero.
//   - Stock: lo que entro (compras y ajustes) menos lo vendido. No se guarda: se calcula.
//   - Caja, cierre de caja y resumen del mes.
//
// Clases de ficha 'venta': 'venta' | 'presupuesto' | 'cargo' (deuda anotada a mano).
// Las fechas sin hora van como 'AAAA-MM-DD' en hora de la compu o el celular.

;(function (raiz) {
  const r2 = (n) => Math.round((Number(n) || 0) * 100) / 100
  const num = (n) => Number(n) || 0

  // --- fechas -------------------------------------------------------------------------------
  const dosDig = (n) => String(n).padStart(2, '0')
  function diaISO (d) {
    d = d instanceof Date ? d : new Date(d)
    return d.getFullYear() + '-' + dosDig(d.getMonth() + 1) + '-' + dosDig(d.getDate())
  }
  const hoyISO = () => diaISO(new Date())
  function sumarDias (dia, n) {
    const [a, m, d] = String(dia).slice(0, 10).split('-').map(Number)
    return diaISO(new Date(a, m - 1, d + n))
  }
  function diasEntre (desde, hasta) {
    const f = (x) => { const [a, m, d] = String(x).slice(0, 10).split('-').map(Number); return Date.UTC(a, m - 1, d) }
    return Math.round((f(hasta) - f(desde)) / 86400000)
  }
  const diaDe = (x) => (!x ? '' : /^\d{4}-\d{2}-\d{2}$/.test(x) ? x : diaISO(new Date(x)))
  function finDeMes (mes) { const [a, m] = mes.split('-').map(Number); return diaISO(new Date(a, m, 0)) }
  function sumarMeses (mes, n) { const [a, m] = mes.split('-').map(Number); return diaISO(new Date(a, m - 1 + n, 1)).slice(0, 7) }

  // --- formatos -----------------------------------------------------------------------------
  const nf0 = new Intl.NumberFormat('es-AR', { maximumFractionDigits: 0 })
  const nf2 = new Intl.NumberFormat('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
  const nfc = new Intl.NumberFormat('es-AR', { maximumFractionDigits: 2 })
  function fmtPlata (n) {
    n = r2(n)
    const s = Number.isInteger(n) ? nf0.format(Math.abs(n)) : nf2.format(Math.abs(n))
    return (n < 0 ? '-$ ' : '$ ') + s
  }
  const fmtCant = (n) => nfc.format(num(n))
  const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic']
  const DIAS = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb']
  const aFecha = (x) => /^\d{4}-\d{2}-\d{2}$/.test(x) ? new Date(x + 'T12:00:00') : new Date(x)
  function fechaCorta (x) {
    if (!x) return ''
    const d = aFecha(x)
    const anio = d.getFullYear() !== new Date().getFullYear() ? ' ' + d.getFullYear() : ''
    return DIAS[d.getDay()] + ' ' + d.getDate() + ' ' + MESES[d.getMonth()] + anio
  }
  const horaCorta = (x) => { const d = new Date(x); return dosDig(d.getHours()) + ':' + dosDig(d.getMinutes()) }

  // --- buscar -------------------------------------------------------------------------------
  const sinTildes = (t) => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
  function coincide (texto, busqueda) {
    const t = sinTildes(texto)
    return sinTildes(busqueda).split(/\s+/).filter(Boolean).every((p) => t.includes(p))
  }

  // --- medidas de cubiertas -------------------------------------------------------------------
  // Deja la medida siempre escrita igual: 175/65 R14 · 295/80 R22.5 · 90/90-18 (moto) · 11 R22.5 · 31X10.50 R15
  function normalizarMedida (txt) {
    const s = String(txt || '').trim().toUpperCase().replace(/,/g, '.').replace(/\s+/g, ' ')
    if (!s) return ''
    let m = s.match(/^(\d{3})(\d{2})(\d{2}(?:\.5)?)$/) // todo pegado: 1756514
    if (m) return m[1] + '/' + m[2] + ' R' + m[3]
    // Auto y camion: 175/65 R14, 175-65-14, 295/80R22.5
    m = s.match(/^(\d{3})\s?[/ -]\s?(\d{2,3})\s?(?:ZR|R|-|\/| )\s?(\d{2}(?:\.\d)?)\s?(C|LT)?$/)
    if (m && Number(m[1]) >= 125) return m[1] + '/' + m[2] + (m[2].length === 2 && /\d-\d{2}$/.test(s) && s.includes('/') ? '-' : ' R') + m[3] + (m[4] || '')
    // Moto: 90/90-18, 100/90 R18
    m = s.match(/^(\d{2,3})\s?[/ -]\s?(\d{2,3})\s?(R|-|\/| )\s?(\d{2})$/)
    if (m) return m[1] + '/' + m[2] + (m[3] === 'R' ? ' R' : '-') + m[4]
    m = s.match(/^(\d{2}(?:\.\d{1,2})?)\s?[X*]\s?(\d{1,2}(?:\.\d{1,2})?)\s?(?:R|-|\/| )\s?(\d{2}(?:\.5)?)(LT)?$/) // 31x10.50 R15
    if (m) return m[1] + 'X' + m[2] + ' R' + m[3] + (m[4] || '')
    m = s.match(/^(\d{1,2}(?:\.\d{1,2})?)\s?(R|-)\s?(\d{2}(?:\.5)?)$/) // 11R22.5 · 7.50-16
    if (m) return m[1] + (m[2] === 'R' ? ' R' : '-') + m[3]
    return s
  }
  const digitos = (t) => String(t || '').replace(/\D/g, '')
  // El rodado de una medida: "175/65 R14" -> "14".
  function rodado (medida) { const m = String(medida || '').match(/(?:R|-)(\d{2}(?:\.5)?)/); return m ? m[1] : '' }

  function nombreProducto (p) {
    if (!p) return ''
    if (p.clase === 'cubierta') return [p.medida, p.marca, p.modelo, p.condicion && p.condicion !== 'Nueva' ? '(' + p.condicion.toLowerCase() + ')' : ''].filter(Boolean).join(' ')
    return [p.nombre, p.medida, p.marca, p.modelo].filter(Boolean).join(' ')
  }
  // "1756514 fate" encuentra "175/65 R14 Fate": cada palabra tiene que estar en el
  // texto, o (si es un pedazo de medida) en los numeros de la medida.
  function coincideProducto (p, busqueda) {
    const texto = sinTildes([nombreProducto(p), p.codigo, p.indice, p.uso, p.ubicacion, p.clase, p.condicion].join(' '))
    const med = digitos(p.medida)
    return sinTildes(busqueda).split(/\s+/).filter(Boolean).every((w) => {
      if (texto.includes(w)) return true
      return !!med && /^[\d/.\-rx]+$/.test(w) && digitos(w).length >= 2 && med.includes(digitos(w))
    })
  }

  // --- precios ------------------------------------------------------------------------------
  function redondearPrecio (n, paso) {
    paso = num(paso)
    if (paso <= 1) return paso === 1 ? Math.round(n) : r2(n)
    return Math.ceil(r2(n) / paso - 1e-9) * paso
  }
  const precioDesdeCosto = (costo, porcentaje, paso) => redondearPrecio(num(costo) * (1 + num(porcentaje) / 100), paso)
  function porcentajeDesdePrecio (costo, precio) {
    costo = num(costo)
    if (costo <= 0) return null
    return Math.round((num(precio) / costo - 1) * 1000) / 10
  }
  // Si tiene precio fijo, ese; si no, costo + porcentaje (redondeado).
  const precioProducto = (p, paso) => (p.precioFijo ? r2(p.precio) : precioDesdeCosto(p.costo, p.porcentaje, paso))
  // Un plan de tarjeta: lo que se cobra por 'neto' pesos, el recargo y cada cuota.
  function conPlan (neto, plan) {
    const recargo = r2(num(neto) * num(plan && plan.pct) / 100)
    const total = r2(num(neto) + recargo)
    const cuotas = Math.max(1, Math.round(num(plan && plan.cuotas)) || 1)
    return { neto: r2(neto), recargo, total, cuotas, cuota: r2(total / cuotas) }
  }

  // --- ventas -------------------------------------------------------------------------------
  function totalesVenta (v) {
    if (v.clase === 'cargo') { const t = r2(v.monto); return { subtotal: t, descuento: 0, recargo: 0, total: t, costo: 0, ganancia: 0 } }
    let subtotal = 0; let costo = 0
    for (const it of v.items || []) { subtotal += r2(num(it.cantidad) * num(it.precio)); costo += num(it.cantidad) * num(it.costo) }
    subtotal = r2(subtotal); costo = r2(costo)
    const descuento = Math.min(Math.max(0, r2(v.descuento)), subtotal)
    const recargo = r2(v.recargo) // recargo de la tarjeta
    const total = r2(subtotal - descuento + recargo)
    return { subtotal, descuento, recargo, total, costo, ganancia: r2(total - costo) }
  }
  const esVenta = (v) => !!v && !v.borrado && !v.anulada && v.clase === 'venta'
  const esCobrable = (v) => !!v && !v.borrado && !v.anulada && (v.clase === 'venta' || v.clase === 'cargo')
  const diaVenta = (v) => diaDe(v.fecha || v.creado)

  // --- pagos y cuenta corriente ---------------------------------------------------------------
  // Un cheque rechazado o devuelto no es plata: la deuda vuelve sola.
  const pagoValido = (p) => !!p && !p.borrado && !p.anulado && !(p.medio === 'cheque' && p.cheque && (p.cheque.estado === 'rechazado' || p.cheque.estado === 'devuelto'))

  // Reparte pagos entre comprobantes. directos: Map id -> plata; pozo: lo que va a lo mas viejo.
  function repartir (filas, directos, pozo) {
    for (const f of filas) {
      const d = directos.get(f.id) || 0
      f.pagado = Math.min(Math.max(d, 0), f.total)
      pozo += d - f.pagado
    }
    for (const f of filas) {
      const falta = f.total - f.pagado
      if (falta > 0 && pozo > 0) { const usa = Math.min(falta, pozo); f.pagado += usa; pozo -= usa }
      f.pagado = r2(f.pagado)
      f.saldo = r2(f.total - f.pagado)
    }
    const deudas = filas.filter((f) => f.saldo > 0.009)
    const debe = r2(deudas.reduce((s, f) => s + f.saldo, 0))
    const aFavor = r2(pozo)
    return { filas, deudas, debe, aFavor, saldo: r2(debe - aFavor) }
  }
  function cuentaCliente (ventas, pagos) {
    const cobrables = ventas.filter(esCobrable).sort((a, b) => diaVenta(a).localeCompare(diaVenta(b)) || num(a.numero) - num(b.numero))
    const ids = new Set(cobrables.map((v) => v.id))
    const directos = new Map(); let pozo = 0
    for (const p of pagos.filter(pagoValido)) {
      if (p.ventaId && ids.has(p.ventaId)) directos.set(p.ventaId, (directos.get(p.ventaId) || 0) + num(p.monto))
      else pozo += num(p.monto)
    }
    return repartir(cobrables.map((v) => ({ id: v.id, venta: v, total: totalesVenta(v).total, vence: v.vence || null })), directos, pozo)
  }
  function agrupar (lista, clave) {
    const m = new Map()
    for (const x of lista) if (x[clave]) { if (!m.has(x[clave])) m.set(x[clave], []); m.get(x[clave]).push(x) }
    return m
  }
  function cuentas (ventas, pagos) {
    const vs = agrupar(ventas, 'clienteId'); const ps = agrupar(pagos, 'clienteId')
    const out = new Map()
    for (const id of new Set([...vs.keys(), ...ps.keys()])) out.set(id, cuentaCliente(vs.get(id) || [], ps.get(id) || []))
    return out
  }
  // Lo que falta pagar de una venta (cuenta tambien los pagos "a cuenta" del cliente).
  function saldoVenta (v, ventasDelCliente, pagosDelCliente) {
    const f = cuentaCliente(ventasDelCliente, pagosDelCliente).filas.find((x) => x.id === v.id)
    if (f) return { total: f.total, pagado: f.pagado, saldo: f.saldo }
    const total = totalesVenta(v).total
    return { total, pagado: 0, saldo: total }
  }
  // El resumen de cuenta: cada movimiento con debe, haber y como va quedando el saldo.
  function movimientosCuenta (ventas, pagos) {
    const movs = ventas.filter(esCobrable).map((v) => ({ fecha: v.fecha || v.creado, orden: 0, venta: v, debe: totalesVenta(v).total, haber: 0 }))
      .concat(pagos.filter(pagoValido).map((p) => ({ fecha: p.fecha || p.creado, orden: 1, pago: p, debe: 0, haber: num(p.monto) })))
      .sort((a, b) => diaDe(a.fecha).localeCompare(diaDe(b.fecha)) || String((a.venta || a.pago).creado || '').localeCompare(String((b.venta || b.pago).creado || '')) || a.orden - b.orden)
    let saldo = 0
    for (const m of movs) { saldo = r2(saldo + m.debe - m.haber); m.saldo = saldo }
    return movs
  }
  function estadoVence (vence, hoy) {
    if (!vence) return { clase: 'sin', dias: null, texto: 'Sin fecha de pago' }
    const dias = diasEntre(hoy || hoyISO(), vence)
    if (dias < 0) return { clase: 'vencido', dias, texto: 'Vencido hace ' + (-dias) + (dias === -1 ? ' día' : ' días') }
    if (dias === 0) return { clase: 'hoy', dias, texto: 'Vence hoy' }
    if (dias <= 3) return { clase: 'pronto', dias, texto: 'Vence en ' + dias + (dias === 1 ? ' día' : ' días') }
    return { clase: 'ok', dias, texto: 'Vence el ' + fechaCorta(vence) }
  }

  // --- stock --------------------------------------------------------------------------------
  function stock (movimientos, ventas) {
    const m = new Map()
    const sumar = (id, n) => m.set(id, r2((m.get(id) || 0) + n))
    for (const x of movimientos) if (!x.borrado && x.productoId) sumar(x.productoId, num(x.cantidad))
    for (const v of ventas) if (esVenta(v)) for (const it of v.items || []) if (it.productoId) sumar(it.productoId, -num(it.cantidad))
    return m
  }
  function estadoStock (cantidad, minimo) {
    if (cantidad <= 0) return 'falta'
    if (num(minimo) > 0 && cantidad <= num(minimo)) return 'bajo'
    return 'ok'
  }

  // --- proveedores ----------------------------------------------------------------------------
  // Los pagos a proveedores son gastos con pagoProveedor: true (con compraId si fue por una compra).
  const compraValida = (c) => !!c && !c.borrado && !c.anulada
  const esPagoProveedor = (g) => !!g && !g.borrado && !!g.pagoProveedor
  function cuentaProveedor (compras, gastos) {
    const validas = compras.filter(compraValida).sort((a, b) => diaDe(a.fecha).localeCompare(diaDe(b.fecha)) || String(a.creado || '').localeCompare(String(b.creado || '')))
    const ids = new Set(validas.map((c) => c.id))
    const directos = new Map(); let pozo = 0
    for (const g of gastos.filter(esPagoProveedor)) {
      if (g.compraId && ids.has(g.compraId)) directos.set(g.compraId, (directos.get(g.compraId) || 0) + num(g.monto))
      else pozo += num(g.monto)
    }
    return repartir(validas.map((c) => ({ id: c.id, compra: c, total: r2(c.total), vence: c.vence || null })), directos, pozo)
  }
  function cuentasProveedores (compras, gastos) {
    const cs = agrupar(compras, 'proveedorId'); const gs = agrupar(gastos, 'proveedorId')
    const out = new Map()
    for (const id of new Set([...cs.keys(), ...gs.keys()])) out.set(id, cuentaProveedor(cs.get(id) || [], gs.get(id) || []))
    return out
  }

  // --- caja ---------------------------------------------------------------------------------
  const MEDIOS = ['efectivo', 'transferencia', 'debito', 'credito', 'cheque']
  const ceros = () => ({ efectivo: 0, transferencia: 0, debito: 0, credito: 0, cheque: 0 })
  const medioDe = (x) => (MEDIOS.includes(x.medio) ? x.medio : 'efectivo')
  // Entradas y salidas entre dos dias. movcaja: retiros del dueño (-) o plata que se puso (+).
  function caja (pagos, gastos, movcaja, desde, hasta) {
    hasta = hasta || desde
    const dentro = (x) => { const d = diaDe(x.fecha || x.creado); return d >= desde && d <= hasta }
    const entro = ceros(); const salio = ceros()
    const ps = pagos.filter((p) => pagoValido(p) && dentro(p))
    const gs = gastos.filter((g) => !g.borrado && dentro(g))
    const ms = (movcaja || []).filter((m) => !m.borrado && dentro(m))
    for (const p of ps) entro[medioDe(p)] += num(p.monto)
    for (const g of gs) salio[medioDe(g)] += num(g.monto)
    for (const k of MEDIOS) { entro[k] = r2(entro[k]); salio[k] = r2(salio[k]) }
    const sumar = (o) => r2(MEDIOS.reduce((s, k) => s + o[k], 0))
    const totalEntro = sumar(entro); const totalSalio = sumar(salio)
    const movs = r2(ms.reduce((s, m) => s + num(m.monto), 0))
    return { entro, salio, totalEntro, totalSalio, movs, neto: r2(totalEntro - totalSalio + movs), pagos: ps, gastos: gs, movcaja: ms }
  }
  // El efectivo que tiene que haber AHORA en el cajon: lo que se dejo en el ultimo
  // cierre mas todo lo anotado despues (por hora de carga, no por la fecha elegida).
  function efectivoEnCaja (cierres, pagos, gastos, movcaja) {
    const ultimo = cierres.filter((c) => !c.borrado).sort((a, b) => String(b.creado).localeCompare(String(a.creado)))[0] || null
    const desde = ultimo ? String(ultimo.creado) : ''
    const despues = (x) => !x.borrado && String(x.creado) > desde
    let entro = 0; let salio = 0; let movs = 0
    for (const p of pagos) if (pagoValido(p) && despues(p) && medioDe(p) === 'efectivo') entro += num(p.monto)
    for (const g of gastos) if (despues(g) && medioDe(g) === 'efectivo') salio += num(g.monto)
    for (const m of movcaja) if (despues(m)) movs += num(m.monto)
    const fondo = ultimo ? r2(ultimo.queda) : 0
    return { ultimo, fondo, entro: r2(entro), salio: r2(salio), movs: r2(movs), esperado: r2(fondo + entro - salio + movs) }
  }

  // --- resumen ------------------------------------------------------------------------------
  // Ganancia = vendido - costo de lo vendido - gastos del negocio. Los pagos a proveedores NO
  // se restan otra vez (la mercaderia ya esta en el costo) y los retiros del dueño tampoco.
  function resumen (ventas, pagos, gastos, desde, hasta) {
    const r = { cantidad: 0, vendido: 0, costo: 0, descuentos: 0, recargos: 0, cubiertas: 0, gastos: 0, pagoProveedores: 0, cobrado: 0 }
    const productos = new Map(); const medidas = new Map(); const clases = new Map(); const vendedores = new Map(); const porCategoria = new Map(); const porDia = new Map()
    const sumar = (m, k, cant, plata) => { const f = m.get(k) || { cantidad: 0, plata: 0 }; f.cantidad += cant; f.plata += plata; m.set(k, f) }
    for (const v of ventas) {
      if (!esVenta(v)) continue
      const d = diaVenta(v)
      if (d < desde || d > hasta) continue
      const t = totalesVenta(v)
      r.cantidad++; r.vendido += t.total; r.costo += t.costo; r.descuentos += t.descuento; r.recargos += t.recargo
      sumar(porDia, d, 1, t.total)
      sumar(vendedores, v.vendedor || 'Sin anotar', 1, t.total)
      for (const it of v.items || []) {
        const c = num(it.cantidad); const p = c * num(it.precio)
        sumar(productos, it.nombre, c, p)
        sumar(clases, it.clase || 'otro', c, p)
        if (it.clase === 'cubierta') { r.cubiertas += c; if (it.medida) sumar(medidas, it.medida, c, p) }
      }
    }
    for (const g of gastos) {
      if (g.borrado) continue
      const d = diaDe(g.fecha || g.creado)
      if (d < desde || d > hasta) continue
      if (g.pagoProveedor) r.pagoProveedores += num(g.monto)
      else { r.gastos += num(g.monto); sumar(porCategoria, g.categoria || 'Otros', 1, num(g.monto)) }
    }
    for (const p of pagos) { if (!pagoValido(p)) continue; const d = diaDe(p.fecha || p.creado); if (d >= desde && d <= hasta) r.cobrado += num(p.monto) }
    for (const k of ['vendido', 'costo', 'descuentos', 'recargos', 'gastos', 'pagoProveedores', 'cobrado']) r[k] = r2(r[k])
    r.bruta = r2(r.vendido - r.costo)
    r.ganancia = r2(r.bruta - r.gastos)
    const orden = (m, por) => [...m].map(([nombre, f]) => ({ nombre, cantidad: r2(f.cantidad), plata: r2(f.plata) })).sort((a, b) => b[por || 'plata'] - a[por || 'plata'])
    return Object.assign(r, { productos: orden(productos), medidas: orden(medidas, 'cantidad'), clases: orden(clases), vendedores: orden(vendedores), categorias: orden(porCategoria), porDia })
  }
  // Gastos fijos (alquiler, luz...) que todavia no se pagaron este mes.
  function fijosPendientes (fijos, gastos, mes) {
    const pagados = new Set(gastos.filter((g) => !g.borrado && g.fijoId && g.periodo === mes).map((g) => g.fijoId))
    const ult = Number(finDeMes(mes).slice(8))
    return fijos.filter((f) => !f.borrado && !pagados.has(f.id))
      .map((f) => ({ fijo: f, vence: mes + '-' + dosDig(Math.min(Math.max(1, num(f.dia) || 1), ult)) }))
      .sort((a, b) => a.vence.localeCompare(b.vence))
  }

  // --- WhatsApp -----------------------------------------------------------------------------
  // "0351 15-555-1234" o "351 5551234" -> "5493515551234". Se carga con codigo de area.
  function telefonoWA (tel) {
    let d = digitos(tel)
    if (!d) return ''
    if (d.startsWith('00')) d = d.slice(2)
    if (d.startsWith('54')) { d = d.slice(2); if (d.startsWith('9')) d = d.slice(1) }
    if (d.startsWith('0')) d = d.slice(1)
    for (const largo of [2, 3, 4]) if (d.length === 12 && d.substr(largo, 2) === '15') { d = d.slice(0, largo) + d.slice(largo + 2); break }
    return d.length === 10 ? '549' + d : ''
  }

  // --- importar una lista pegada desde Excel ---------------------------------------------------
  // "125.000,50" / "$ 1,650.00" / "125000" -> numero
  function aNumeroLista (txt) {
    let s = String(txt == null ? '' : txt).replace(/[^\d.,-]/g, '')
    if (!s) return NaN
    const c = s.lastIndexOf(','); const p = s.lastIndexOf('.')
    if (c >= 0 && p >= 0) s = c > p ? s.replace(/\./g, '').replace(',', '.') : s.replace(/,/g, '')
    else if (c >= 0) s = /^-?\d{1,3}(,\d{3})+$/.test(s) ? s.replace(/,/g, '') : s.replace(',', '.')
    else if (/^-?\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, '')
    const n = Number(s)
    return Number.isFinite(n) ? n : NaN
  }
  const COLUMNAS = [
    ['codigo', /^(cod|codigo|sku|art)/], ['medida', /medida|rodado|tama/], ['marca', /marca/], ['modelo', /modelo|diseno|linea/],
    ['costo', /costo|compra|neto/], ['precio', /precio|venta|publico|lista|contado/], ['minimo', /minimo/], ['stock', /stock|cant|existencia/], ['nombre', /nombre|descrip|producto|detalle/]
  ]
  function leerLista (texto) {
    const renglones = String(texto || '').split(/\r?\n/).filter((l) => l.trim())
    if (!renglones.length) return { columnas: [], filas: [] }
    const sep = renglones[0].includes('\t') ? '\t' : renglones[0].includes(';') ? ';' : renglones[0].includes('|') ? '|' : ','
    const partir = (l) => l.split(sep).map((c) => c.trim().replace(/^"|"$/g, '').trim())
    const usadas = new Set()
    const columnas = partir(renglones[0]).map((t) => {
      const c = COLUMNAS.find(([k, re]) => !usadas.has(k) && re.test(sinTildes(t)))
      if (c) usadas.add(c[0])
      return c ? c[0] : null
    })
    if (!usadas.has('medida') && !usadas.has('nombre')) return { columnas: [], filas: [], error: 'El primer renglón tiene que tener los títulos. Hace falta al menos "Medida" o "Nombre".' }
    const filas = renglones.slice(1).map((l) => {
      const f = {}
      partir(l).forEach((v, i) => { const k = columnas[i]; if (k) f[k] = ['costo', 'precio', 'stock', 'minimo'].includes(k) ? aNumeroLista(v) : v })
      if (f.medida) f.medida = normalizarMedida(f.medida)
      return f
    }).filter((f) => f.medida || f.nombre)
    return { columnas: columnas.filter(Boolean), filas }
  }

  const Calculo = {
    r2, diaISO, hoyISO, sumarDias, diasEntre, diaDe, finDeMes, sumarMeses, aFecha, fmtPlata, fmtCant, fechaCorta, horaCorta, sinTildes, coincide, digitos,
    normalizarMedida, rodado, nombreProducto, coincideProducto,
    redondearPrecio, precioDesdeCosto, porcentajeDesdePrecio, precioProducto, conPlan,
    totalesVenta, esVenta, esCobrable, diaVenta, pagoValido, cuentaCliente, cuentas, saldoVenta, movimientosCuenta, estadoVence,
    stock, estadoStock, compraValida, esPagoProveedor, cuentaProveedor, cuentasProveedores,
    MEDIOS, caja, efectivoEnCaja, resumen, fijosPendientes, telefonoWA, aNumeroLista, leerLista
  }
  if (typeof module !== 'undefined' && module.exports) module.exports = Calculo
  else raiz.Calculo = Calculo
})(typeof window !== 'undefined' ? window : globalThis)
