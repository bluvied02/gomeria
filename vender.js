'use strict'
// VENDER: buscar, tocar lo que se lleva, y cobrar. Lo que se va cargando queda
// guardado en este aparato (si se corta o se cambia de pantalla, sigue ahi).
//
// Cada venta puede pagarse de varias formas a la vez (parte en efectivo, parte
// con tarjeta en cuotas, y el resto a la cuenta corriente del cliente).

const NOMBRE_MEDIO = { efectivo: 'Efectivo', transferencia: 'Transferencia', debito: 'Débito', credito: 'Crédito', cheque: 'Cheque', cuenta: 'Cuenta corriente' }
const ICONO_MEDIO = { efectivo: 'plata', transferencia: 'compartir', debito: 'tarjeta', credito: 'tarjeta', cheque: 'cheque', cuenta: 'cuenta' }

const Carrito = {
  d: null,
  leer () { if (!this.d) this.d = leerLocal(PRE + 'carrito', null) || this.nuevo(); return this.d },
  nuevo () { return { items: [], clienteId: null, vehiculoId: null, km: '', descuento: 0, nota: '', vendedor: leerLocal(PRE + 'vendedor', '') || '', presupuestoId: null } },
  guardar () { guardarLocal(PRE + 'carrito', this.d); if (this.enPantalla) this.enPantalla(); if (this.enHoja) this.enHoja() },
  vaciar () { this.d = this.nuevo(); this.guardar() },
  enPantalla: null, // redibuja la pantalla Vender
  enHoja: null // redibuja el carrito abierto en el celular
}
const itemDe = (p, cantidad) => ({ id: uuid(), productoId: p.id, nombre: nombreP(p), clase: p.clase, medida: p.medida || '', cantidad, precio: precioP(p), costo: Number(p.costo) || 0 })
function agregarAlCarrito (p, cantidad) {
  const c = Carrito.leer()
  const ya = c.items.find((i) => i.productoId === p.id)
  if (ya) ya.cantidad = Calculo.r2(ya.cantidad + (cantidad || 1))
  else c.items.push(itemDe(p, cantidad || 1))
  vibrar(15)
  Carrito.guardar()
}
// Colocacion, balanceo y valvulas van por cubierta: arrancan con la cantidad de cubiertas.
function cantidadServicio (p) {
  const n = Carrito.leer().items.filter((i) => i.clase === 'cubierta').reduce((s, i) => s + i.cantidad, 0)
  const ya = Carrito.leer().items.some((i) => i.productoId === p.id)
  return !ya && n > 0 && /coloc|balanc|valv|armado/.test(Calculo.sinTildes(p.nombre)) ? n : 1
}

VISTAS.vender = function (main) {
  const conf = Datos.config(); const st = Datos.stock()
  const activos = Datos.lista('producto').filter((p) => p.activo !== false).sort(ordenProductos)
  const servicios = activos.filter((p) => p.clase === 'servicio')
  const zona = el('div', {})
  const enCarrito = (p) => Carrito.leer().items.filter((i) => i.productoId === p.id).reduce((s, i) => s + i.cantidad, 0)
  const filas = new Map()
  const renglon = (p) => {
    const f = filaProducto(p, st, conf, () => agregarAlCarrito(p, 1))
    filas.set(p.id, { p, f }); marcar(p, f)
    return f
  }
  const marcar = (p, f) => { const n = enCarrito(p); f.classList.toggle('elegido', n > 0); if (n) f.dataset.n = fmtCant(n); else delete f.dataset.n }
  let clase = APP.filtros.vender || 'cubierta'
  if (!activos.some((p) => p.clase === clase)) clase = activos[0] ? activos[0].clase : 'cubierta'
  const zonaFiltros = el('div', {})
  const mostrar = (q) => {
    filas.clear()
    const l = q ? activos.filter((p) => Calculo.coincideProducto(p, q)) : activos.filter((p) => p.clase === clase)
    // Primero lo que hay.
    const hay = (p) => p.clase === 'servicio' || (st.get(p.id) || 0) > 0 ? 0 : 1
    l.sort((a, b) => hay(a) - hay(b) || ordenProductos(a, b))
    poner(zonaFiltros, q ? null : filtros(CLASES.filter((c) => activos.some((p) => p.clase === c.id)).map((c) => ({ id: c.id, texto: c.varios })), clase, (id) => { clase = id; APP.filtros.vender = id; mostrar('') }))
    poner(zona, l.length ? listaLarga(l, renglon, 40) : vacio(q ? 'No hay nada con "' + q + '".' : 'Todavía no hay productos cargados.', 'cubierta',
      el('button', { clase: 'btn', onclick: () => itemLibre(q) }, icono('editar'), 'Escribirlo a mano')))
  }
  const caja = buscador('Medida (1756514), marca, servicio…', 'vender', mostrar)
  caja.input.addEventListener('keydown', (ev) => {
    if (ev.key !== 'Enter') return
    const l = [...filas.values()]
    if (l.length === 1) { agregarAlCarrito(l[0].p, 1); caja.input.select() }
  })
  const lateral = el('aside', { clase: 'carrito' })
  const barra = el('button', { clase: 'barra-carrito', onclick: verCarrito })
  const repintar = () => {
    for (const x of filas.values()) marcar(x.p, x.f)
    armarCarrito(lateral)
    const c = Carrito.leer(); const t = Calculo.totalesVenta(Object.assign({ clase: 'venta' }, c))
    barra.hidden = !c.items.length
    poner(barra, el('span', {}, cuantos(c.items.reduce((s, i) => s + i.cantidad, 0), 'artículo', 'artículos')), el('b', { clase: 'num' }, plata(t.total)), el('span', { clase: 'ir' }, 'Seguir', icono('flecha')))
  }
  Carrito.enPantalla = repintar
  poner(main, el('div', { clase: 'vender' },
    el('div', { clase: 'catalogo' }, caja,
      servicios.length ? el('div', { clase: 'servicios-rapidos' }, servicios.slice(0, 12).map((p) => el('button', { onclick: () => agregarAlCarrito(p, cantidadServicio(p)) }, icono('sumar'), el('span', {}, p.nombre), el('i', { clase: 'num' }, plata(precioP(p)))))) : null,
      zonaFiltros, zona,
      el('button', { clase: 'btn ancho', onclick: () => itemLibre('') }, icono('editar'), 'Agregar algo a mano')),
    lateral), barra)
  mostrar((APP.textos.vender || '').trim())
  repintar()
  if (matchMedia('(min-width: 861px)').matches && !document.querySelector('.telon')) caja.input.focus()
}

function itemLibre (texto) {
  const nombre = entrada(texto || '', { placeholder: 'Ej.: Arreglo de llanta' })
  const precio = entradaPlata('', { clase: 'num plata-grande' })
  const cant = entrada('1', { inputmode: 'decimal', clase: 'num' })
  const h = hoja({
    titulo: 'Agregar a mano', cuerpo: [campo('Qué es', nombre), el('div', { clase: 'dos' }, campo('Cantidad', cant), campo('Precio', precio))],
    pie: [el('button', { clase: 'btn', onclick: () => h.cerrar() }, 'Cancelar'), el('button', { clase: 'btn primario', onclick: () => {
      const p = precio.valor(); const n = aNumero(cant.value)
      if (!nombre.value.trim() || !(p >= 0) || !(n > 0)) { toast('Completá qué es, la cantidad y el precio.', 'mal'); return }
      Carrito.leer().items.push({ id: uuid(), productoId: null, nombre: nombre.value.trim(), clase: 'otro', medida: '', cantidad: n, precio: Calculo.r2(p), costo: 0 })
      h.cerrar(); Carrito.guardar()
    } }, 'Agregar')]
  })
}

function verCarrito () {
  const cuerpo = el('div', { clase: 'carrito en-hoja' })
  const pinta = () => { if (!Carrito.leer().items.length) { h.cerrar(); return } armarCarrito(cuerpo) }
  Carrito.enHoja = pinta
  const h = hoja({ titulo: 'La venta', cuerpo, completa: true, foco: false, alCerrar: () => { if (Carrito.enHoja === pinta) Carrito.enHoja = null } })
  armarCarrito(cuerpo)
}

// El contenido del carrito: igual en la compu (al costado) y en el celular (en una hoja).
function armarCarrito (zona) {
  const c = Carrito.leer()
  const st = Datos.stock()
  const cli = c.clienteId ? Datos.get(c.clienteId) : null
  if (!c.items.length) return poner(zona, el('div', { clase: 'carrito-vacio' }, icono('vender'), el('b', {}, 'Venta nueva'), el('span', { clase: 'sub' }, 'Tocá una cubierta o un servicio para agregarlo.'), cli ? el('span', { clase: 'sub' }, 'Cliente: ' + cli.nombre) : null))
  const t = Calculo.totalesVenta(Object.assign({ clase: 'venta' }, c))
  const total = el('b', { clase: 'num' }, plata(t.total)); const sub = el('span', { clase: 'num' }, plata(t.subtotal))
  // Mientras se escribe un precio no se redibuja todo: solo se actualizan los totales.
  const suave = () => {
    guardarLocal(PRE + 'carrito', c)
    const x = Calculo.totalesVenta(Object.assign({ clase: 'venta' }, c))
    total.textContent = plata(x.total); sub.textContent = plata(x.subtotal)
  }
  const item = (i) => {
    const precio = entradaPlata(i.precio, { clase: 'num chico-num', 'aria-label': 'Precio de ' + i.nombre })
    const importe = el('b', { clase: 'num importe' }, plata(i.cantidad * i.precio))
    precio.addEventListener('input', () => { const v = precio.valor(); if (v >= 0) { i.precio = Calculo.r2(v); importe.textContent = plata(i.cantidad * i.precio); suave() } })
    precio.addEventListener('change', () => Carrito.guardar())
    const cambiar = (n) => { i.cantidad = Calculo.r2(n); if (i.cantidad <= 0) c.items = c.items.filter((x) => x !== i); Carrito.guardar() }
    const cant = el('input', { type: 'text', inputmode: 'decimal', clase: 'num', valor: formatoEntrada(i.cantidad), 'aria-label': 'Cantidad de ' + i.nombre })
    cant.addEventListener('focus', () => cant.select())
    cant.addEventListener('change', () => { const n = aNumero(cant.value); if (n >= 0) cambiar(n); else Carrito.guardar() })
    const falta = i.productoId && i.clase !== 'servicio' && i.cantidad > (st.get(i.productoId) || 0)
    return el('div', { clase: 'renglon' },
      el('div', { clase: 'que' }, el('b', {}, i.nombre), falta ? el('span', { clase: 'sub ambar' }, 'Según el sistema hay ' + fmtCant(st.get(i.productoId) || 0)) : null),
      el('div', { clase: 'cant' }, el('button', { 'aria-label': 'Restar', onclick: () => cambiar(i.cantidad - 1) }, icono(i.cantidad <= 1 ? 'basura' : 'restar')), cant, el('button', { 'aria-label': 'Sumar', onclick: () => cambiar(i.cantidad + 1) }, icono('sumar'))),
      precio, importe)
  }
  const veh = cli && (cli.vehiculos || []).find((v) => v.id === c.vehiculoId)
  const km = entrada(c.km, { inputmode: 'numeric', clase: 'num', placeholder: 'Km (opcional)' })
  km.addEventListener('input', () => { c.km = km.value; suave() })
  const desc = entradaPlata(c.descuento || '', { placeholder: '0' })
  desc.addEventListener('input', () => { c.descuento = Math.max(0, desc.valor() || 0); suave() })
  desc.addEventListener('change', () => Carrito.guardar())
  const conf = Datos.config()
  poner(zona,
    el('button', { clase: 'elegir-cliente' + (cli ? ' con' : ''), onclick: () => elegirCliente((x) => { c.clienteId = x ? x.id : null; const vs = x ? x.vehiculos || [] : []; c.vehiculoId = vs.length === 1 ? vs[0].id : null; Carrito.guardar() }, { ninguno: 'Consumidor final' }) },
      icono('cliente'), el('span', {}, el('b', {}, cli ? cli.nombre : 'Consumidor final'), el('span', { clase: 'sub' }, cli ? saldoTexto(cli.id) : 'Tocá para elegir un cliente')), icono('flecha', 'tenue')),
    cli ? el('div', { clase: 'dos' }, el('button', { clase: 'btn chico', onclick: () => elegirVehiculo(cli, (v) => { c.vehiculoId = v ? v.id : null; Carrito.guardar() }) }, icono('auto'), veh ? textoVehiculo(veh) : 'Vehículo'), km) : null,
    el('div', { clase: 'renglones' }, c.items.map(item)),
    el('div', { clase: 'totales' },
      el('div', { clase: 'fila' }, el('span', {}, 'Subtotal'), sub),
      el('div', { clase: 'fila' }, el('span', { clase: 'izq' }, 'Descuento'), el('div', { clase: 'desc' }, [5, 10].map((n) => el('button', { clase: 'btn chico', onclick: () => { c.descuento = Calculo.redondearPrecio(t.subtotal * n / 100, 1); Carrito.guardar() } }, n + '%')), desc)),
      el('div', { clase: 'fila total' }, el('span', {}, 'Total'), total)),
    (conf.vendedores || []).length ? campo('Atendió', (() => { const s = selector([{ valor: '', texto: 'Sin anotar' }, ...conf.vendedores.map((v) => ({ valor: v, texto: v }))], c.vendedor); s.addEventListener('change', () => { c.vendedor = s.value; guardarLocal(PRE + 'vendedor', s.value); suave() }); return s })()) : null,
    (() => { const n = entrada(c.nota, { placeholder: 'Nota (sale en el comprobante)' }); n.addEventListener('input', () => { c.nota = n.value; suave() }); return campo('Nota', n) })(),
    el('button', { clase: 'btn primario grande ancho', onclick: cobrarVenta }, icono('plata'), 'Cobrar'),
    el('div', { clase: 'dos', estilo: { marginTop: '8px' } },
      el('button', { clase: 'btn', onclick: unaVez(guardarPresupuesto) }, icono('presupuesto'), 'Presupuesto'),
      el('button', { clase: 'btn peligro', onclick: async () => { if (await confirmar('Vaciar', '¿Sacar todo y empezar de nuevo?', 'Vaciar', true)) Carrito.vaciar() } }, icono('basura'), 'Vaciar')))
}
function saldoTexto (clienteId) {
  const k = Datos.cuenta(clienteId)
  return k.saldo > 0 ? 'Debe ' + plata(k.saldo) : k.aFavor > 0 ? 'Tiene a favor ' + plata(k.aFavor) : 'Al día'
}

function fichaVenta (clase, extra) {
  const c = Carrito.leer()
  return Object.assign({ tipo: 'venta', clase, numero: Datos.siguienteNumero(clase), fecha: new Date().toISOString(), clienteId: c.clienteId && Datos.get(c.clienteId) ? c.clienteId : null, vehiculoId: c.vehiculoId || null, km: aNumero(c.km) > 0 ? aNumero(c.km) : null, items: c.items.map((i) => Object.assign({}, i)), descuento: Calculo.r2(c.descuento), recargo: 0, nota: (c.nota || '').trim(), vendedor: c.vendedor || '' }, extra)
}
function guardarPresupuesto () {
  const v = Datos.guardar(fichaVenta('presupuesto'))
  cerrarHojas()
  Carrito.vaciar()
  verVenta(v.id)
  toast('Presupuesto N° ' + v.numero + ' guardado', 'ok')
}

// --- cobrar --------------------------------------------------------------------------------------------
function datosCheque (ch) {
  ch = ch || {}
  const f = { numero: entrada(ch.numero, { inputmode: 'numeric' }), banco: entrada(ch.banco), fechaCobro: entradaFecha(ch.fechaCobro || hoyISO()), titular: entrada(ch.titular, { placeholder: 'Si no es del cliente' }) }
  const c = el('div', { clase: 'datos-cheque' }, el('div', { clase: 'dos' }, campo('N° de cheque', f.numero), campo('Banco', f.banco)), el('div', { clase: 'dos' }, campo('Se cobra el', f.fechaCobro), campo('Firmante', f.titular)))
  c.valor = () => ({ numero: f.numero.value.trim(), banco: f.banco.value.trim(), fechaCobro: f.fechaCobro.value || hoyISO(), titular: f.titular.value.trim(), estado: 'cartera' })
  return c
}

function cobrarVenta () {
  const c = Carrito.leer()
  const conf = Datos.config()
  const t = Calculo.totalesVenta(Object.assign({ clase: 'venta' }, c))
  const planes = conf.planes.length ? conf.planes : [{ nombre: 'Crédito', cuotas: 1, pct: 0 }]
  // Cada parte del pago. La ultima se completa sola con lo que falta.
  let partes = [{ medio: 'efectivo', monto: null }]
  const vence = entradaFecha('')
  const ponerVence = () => { const cli = c.clienteId && Datos.get(c.clienteId); if (!vence.value) vence.value = sumarDias(hoyISO(), Number(cli && cli.dias) || Number(conf.diasCuenta) || 30) }
  const zona = el('div', {}); const resumen = el('div', { clase: 'totales' })
  const netos = () => { let queda = t.total; return partes.map((p, i) => { const n = i === partes.length - 1 ? Math.max(0, Calculo.r2(queda)) : Math.max(0, Calculo.r2(p.monto)); queda = Calculo.r2(queda - n); return n }) }
  const planDe = (p) => p.medio === 'credito' ? planes[p.plan || 0] : p.medio === 'debito' ? { nombre: 'Débito', cuotas: 1, pct: conf.recargoDebito } : null
  const pintarResumen = () => {
    const ns = netos(); let recargo = 0
    partes.forEach((p, i) => { const pl = planDe(p); p.calc = Calculo.conPlan(ns[i], pl); recargo += p.calc.recargo; if (p.nodo) poner(p.nodo, pl && p.calc.recargo ? 'Con el recargo: ' + plata(p.calc.total) + (p.calc.cuotas > 1 ? ' en ' + p.calc.cuotas + ' cuotas de ' + plata(p.calc.cuota) : '') : p.calc.cuotas > 1 ? p.calc.cuotas + ' cuotas de ' + plata(p.calc.cuota) : ''); if (p.auto) p.auto.value = formatoEntrada(ns[i]) })
    const aCuenta = partes.reduce((s, p, i) => s + (p.medio === 'cuenta' ? ns[i] : 0), 0)
    poner(resumen, recargo ? fila('Precio contado', plata(t.total)) : null, recargo ? fila('Recargo de tarjeta', plata(recargo)) : null,
      fila(aCuenta ? 'Paga ahora' : 'Total a cobrar', plata(t.total + recargo - aCuenta), 'total'), aCuenta ? fila('Queda en cuenta corriente', plata(aCuenta), 'ambar') : null)
  }
  const pintarPartes = () => {
    poner(zona, partes.map((p, i) => {
      const ultima = i === partes.length - 1
      const medio = botonesElegir(['efectivo', 'transferencia', 'debito', 'credito', 'cheque', 'cuenta'].map((m) => ({ valor: m, texto: NOMBRE_MEDIO[m], icono: ICONO_MEDIO[m] })), p.medio, (m) => { p.medio = m; if (m === 'cuenta' && !c.clienteId) pedirCliente(p); pintarPartes() })
      p.nodo = el('p', { clase: 'sub' }); p.auto = null
      const monto = entradaPlata(ultima ? '' : p.monto, { clase: 'num plata-grande', readonly: ultima ? true : null })
      if (ultima) p.auto = monto; else monto.addEventListener('input', () => { p.monto = monto.valor() || 0; pintarResumen() })
      const cuotas = p.medio === 'credito' ? botonesElegir(planes.map((x, j) => ({ valor: j, texto: x.nombre + (x.pct ? ' +' + fmtCant(x.pct) + '%' : '') })), p.plan || 0, (j) => { p.plan = j; pintarResumen() }) : null
      if (p.medio === 'cheque' && !p.cheque) p.cheque = datosCheque()
      if (p.medio === 'cuenta') ponerVence()
      const vuelto = el('span', { clase: 'ayuda' })
      const pagaCon = entradaPlata('', { placeholder: 'Para calcular el vuelto' })
      pagaCon.addEventListener('input', () => { const v = pagaCon.valor(); const n = netos()[i]; vuelto.textContent = v > 0 ? (v >= n ? 'Vuelto: ' + plata(v - n) : 'Faltan ' + plata(n - v)) : '' })
      const cli = c.clienteId && Datos.get(c.clienteId)
      return el('div', { clase: 'parte-pago' },
        partes.length > 1 ? el('div', { clase: 'tarjeta-cab' }, el('h3', { estilo: { margin: 0 } }, 'Pago ' + (i + 1)), el('button', { clase: 'btn-ico', 'aria-label': 'Sacar este pago', onclick: () => { partes = partes.filter((x) => x !== p); pintarPartes() } }, icono('cerrar'))) : null,
        medio, cuotas,
        partes.length > 1 ? campo(ultima ? 'Lo que falta' : 'Cuánto', monto) : null, p.nodo,
        p.medio === 'efectivo' && partes.length === 1 ? el('label', { clase: 'campo' }, 'Paga con', pagaCon, vuelto) : null,
        p.medio === 'cheque' ? p.cheque : null,
        p.medio === 'transferencia' && conf.alias ? el('div', { clase: 'link-copiar' }, el('code', {}, 'Alias: ' + conf.alias), el('button', { clase: 'btn chico', onclick: () => copiarTexto(conf.alias) }, 'Copiar')) : null,
        p.medio === 'cuenta' ? (cli ? [el('p', { clase: 'sub' }, cli.nombre + ' · ' + saldoTexto(cli.id)), campo('Paga hasta el', vence)] : el('button', { clase: 'btn ancho', onclick: () => pedirCliente(p) }, icono('cliente'), 'Elegir el cliente')) : null)
    }), partes.length < 4 ? el('button', { clase: 'btn chico', onclick: () => { const ns = netos(); partes[partes.length - 1].monto = Calculo.r2(ns[ns.length - 1] / 2); partes.push({ medio: partes.some((p) => p.medio === 'transferencia') ? 'credito' : 'transferencia', monto: null }); pintarPartes() } }, icono('sumar'), 'Dividir el pago') : null)
    pintarResumen()
  }
  const pedirCliente = (p) => elegirCliente((x) => { if (x) { c.clienteId = x.id; const vs = x.vehiculos || []; c.vehiculoId = vs.length === 1 ? vs[0].id : null; Carrito.guardar() } else p.medio = 'efectivo'; pintarPartes() }, {})
  const guardar = unaVez(async () => {
    pintarResumen()
    const ns = netos()
    const suma = Calculo.r2(ns.reduce((s, n) => s + n, 0))
    if (Math.abs(suma - t.total) > 0.009) { toast('Los pagos suman ' + plata(suma) + ' y la venta es de ' + plata(t.total) + '.', 'mal', 5); return false }
    const aCuenta = Calculo.r2(partes.reduce((s, p, i) => s + (p.medio === 'cuenta' ? ns[i] : 0), 0))
    if (aCuenta > 0) {
      const cli = c.clienteId && Datos.get(c.clienteId)
      if (!cli) { toast('Para dejarlo en cuenta corriente elegí el cliente.', 'mal'); return false }
      const limite = Number(cli.limite) || Number(conf.limiteCuenta) || 0
      const queda = Calculo.r2(Datos.cuenta(cli.id).saldo + aCuenta)
      if (cli.sinCuenta) { toast(cli.nombre + ' tiene la cuenta corriente cortada.', 'mal', 5); return false }
      if (limite && queda > limite && !(await confirmar('Se pasa del límite', cli.nombre + ' quedaría debiendo ' + plata(queda) + ' y su límite es ' + plata(limite) + '.', 'Fiarle igual', true))) return false
    }
    const recargo = Calculo.r2(partes.reduce((s, p) => s + p.calc.recargo, 0))
    const v = fichaVenta('venta', { id: uuid(), recargo, vence: aCuenta > 0 ? (vence.value || sumarDias(hoyISO(), 30)) : null })
    const pagos = partes.map((p, i) => p.medio === 'cuenta' || !(ns[i] > 0) ? null : Object.assign({ tipo: 'pago', ventaId: v.id, clienteId: v.clienteId, fecha: v.fecha, medio: p.medio, monto: p.calc.total },
      p.medio === 'credito' ? { plan: planDe(p).nombre, cuotas: p.calc.cuotas, recargo: p.calc.recargo } : p.medio === 'debito' && p.calc.recargo ? { recargo: p.calc.recargo } : null, p.medio === 'cheque' ? { cheque: p.cheque.valor() } : null)).filter(Boolean)
    const fichas = [v, ...pagos]
    const pres = c.presupuestoId && Datos.get(c.presupuestoId)
    if (pres) fichas.push(Object.assign({}, pres, { ventaId: v.id }))
    Datos.guardarVarias(fichas)
    cerrarHojas()
    Carrito.vaciar()
    APP.textos.vender = ''
    pintar()
    ventaLista(v.id)
  })
  hoja({
    titulo: 'Cobrar ' + plata(t.total), completa: true, foco: false, cuerpo: [zona, resumen],
    pie: [el('button', { clase: 'btn primario', onclick: guardar }, icono('ok'), 'Confirmar la venta')]
  })
  pintarPartes()
}

function ventaLista (id) {
  const v = Datos.get(id); const t = Calculo.totalesVenta(v)
  const cli = v.clienteId && Datos.get(v.clienteId)
  const h = hoja({
    titulo: 'Venta N° ' + v.numero, foco: false,
    cuerpo: [el('div', { clase: 'centro', estilo: { padding: '10px 0 16px' } }, el('div', { clase: 'ico-grande ok' }, icono('ok')), el('div', { clase: 'contador' }, el('div', { clase: 'v' }, plata(t.total))), v.vence ? el('p', { clase: 'ambar' }, cli.nombre + ' queda debiendo ' + plata(ventaSaldo(v).saldo) + ' hasta el ' + fechaCorta(v.vence)) : el('p', { clase: 'tenue' }, 'Guardada')),
      el('div', { clase: 'acciones-grandes' }, el('button', { clase: 'btn', onclick: () => pdfVenta(v) }, icono('pdf'), 'Comprobante'), el('button', { clase: 'btn', onclick: () => mandarVenta(v) }, icono('whatsapp'), 'WhatsApp'))],
    pie: [el('button', { clase: 'btn', onclick: () => { h.cerrar(); verVenta(id) } }, 'Ver la venta'), el('button', { clase: 'btn primario', onclick: () => h.cerrar() }, 'Otra venta')]
  })
}
