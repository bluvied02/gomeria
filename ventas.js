'use strict'
// VENTAS Y PRESUPUESTOS: la lista, el detalle, anular, y pasar un presupuesto a venta.

const ventaSaldo = (v) => v.clienteId
  ? Calculo.saldoVenta(v, Datos.lista('venta').filter((x) => x.clienteId === v.clienteId), Datos.lista('pago').filter((p) => p.clienteId === v.clienteId))
  : Calculo.saldoVenta(v, [v], Datos.lista('pago').filter((p) => p.ventaId === v.id))
const resumenItems = (v) => (v.items || []).map((i) => (i.cantidad !== 1 ? fmtCant(i.cantidad) + ' × ' : '') + i.nombre).join(', ')

function filaVenta (v, fn) {
  if (v.clase === 'cargo') {
    return el('button', { clase: 'item', onclick: fn || (() => verCargo(v)) }, el('div', { clase: 'cuerpo' }, el('b', {}, v.nota || 'Deuda anotada'), el('span', { clase: 'sub' }, fechaCorta(v.fecha))), el('div', { clase: 'fin num' }, el('b', {}, plata(v.monto))))
  }
  const t = Calculo.totalesVenta(v)
  const pres = v.clase === 'presupuesto'
  const debe = !pres && !v.anulada && v.vence ? ventaSaldo(v).saldo : 0
  return el('button', { clase: 'item' + (v.anulada ? ' inactivo' : ''), onclick: fn || (() => verVenta(v.id)) },
    el('div', { clase: 'cuerpo' }, el('b', {}, resumenItems(v) || 'Venta'),
      el('span', { clase: 'sub' }, [(pres ? 'Presup. ' : 'N° ') + v.numero, v.clienteId ? nombreCliente(v.clienteId) : null, fechaCorta(v.fecha) + (pres ? '' : ' ' + horaCorta(v.fecha))].filter(Boolean).join(' · '))),
    el('div', { clase: 'fin pila' }, el('b', { clase: 'num' }, plata(t.total)), v.anulada ? chip('Anulada', 'mal') : pres ? (v.ventaId ? chip('Vendido', 'ok') : null) : debe > 0 ? chip('Debe ' + plata(debe), 'alerta') : null))
}

VISTAS.ventas = function (main) {
  const f = APP.filtros.ventas || 'ventas'
  const mes = APP.filtros.ventasMes || hoyISO().slice(0, 7)
  const pres = f === 'presupuestos'
  const todas = Datos.lista('venta').filter((v) => v.clase === (pres ? 'presupuesto' : 'venta') && Calculo.diaVenta(v).slice(0, 7) === mes).sort((a, b) => String(b.fecha).localeCompare(String(a.fecha)))
  const zona = el('div', {})
  const mostrar = (q) => {
    const l = todas.filter((v) => !q || coincide([v.numero, resumenItems(v), v.clienteId ? nombreCliente(v.clienteId) : '', v.vendedor, v.nota].join(' '), q) || (v.items || []).some((i) => i.medida && Calculo.coincideProducto({ clase: 'cubierta', medida: i.medida, marca: i.nombre }, q)))
    const total = l.filter((v) => !v.anulada).reduce((s, v) => s + Calculo.totalesVenta(v).total, 0)
    poner(zona, l.length ? [el('p', { clase: 'sub' }, cuantos(l.filter((v) => !v.anulada).length, pres ? 'presupuesto' : 'venta', pres ? 'presupuestos' : 'ventas') + ' por ' + plata(total)), listaLarga(l, (v) => filaVenta(v))] : vacio(q ? 'No hay nada con "' + q + '" en este mes.' : pres ? 'No hay presupuestos este mes.' : 'No hay ventas este mes.', pres ? 'presupuesto' : 'recibo'))
  }
  const mover = (n) => { APP.filtros.ventasMes = Calculo.sumarMeses(mes, n); pintar() }
  poner(main, cabecera('Ventas y presupuestos', null, el('button', { clase: 'btn primario', onclick: () => irA('vender') }, icono('sumar'), 'Venta')),
    filtros([{ id: 'ventas', texto: 'Ventas' }, { id: 'presupuestos', texto: 'Presupuestos' }], f, (id) => { APP.filtros.ventas = id; pintar() }),
    navegar(nombreMes(mes), () => mover(-1), () => mover(1), mes < hoyISO().slice(0, 7)),
    buscador('Cliente, medida, número…', 'ventas', mostrar), zona)
  mostrar((APP.textos.ventas || '').trim())
}

function verVenta (id) {
  const v = Datos.get(id)
  if (!v) return
  if (v.clase === 'cargo') return verCargo(v)
  const pres = v.clase === 'presupuesto'
  const t = Calculo.totalesVenta(v); const s = pres ? null : ventaSaldo(v)
  const cli = v.clienteId && Datos.get(v.clienteId)
  const veh = cli && (cli.vehiculos || []).find((x) => x.id === v.vehiculoId)
  const pagos = Datos.lista('pago').filter((p) => p.ventaId === v.id).sort((a, b) => String(a.creado).localeCompare(String(b.creado)))
  const h = hoja({
    titulo: (pres ? 'Presupuesto' : 'Venta') + ' N° ' + v.numero, foco: false,
    cuerpo: [
      v.anulada ? el('div', { clase: 'aviso mal' }, el('b', {}, 'Anulada'), [fechaCorta(v.anuladaFecha), v.anuladaMotivo].filter(Boolean).join(' · ')) : null,
      el('p', { clase: 'tenue' }, [fechaHora(v.fecha), v.vendedor ? 'Atendió ' + v.vendedor : null].filter(Boolean).join(' · ')),
      cli ? el('button', { clase: 'elegir-cliente con', onclick: () => { h.cerrar(); verCliente(cli.id) } }, icono('cliente'), el('span', {}, el('b', {}, cli.nombre), el('span', { clase: 'sub' }, [veh ? textoVehiculo(veh) : null, v.km ? fmtCant(v.km) + ' km' : null].filter(Boolean).join(' · ') || saldoTexto(cli.id))), icono('flecha', 'tenue')) : null,
      el('div', { clase: 'tarjeta', estilo: { padding: '4px 14px' } }, (v.items || []).map((i) => el('div', { clase: 'fila' }, el('div', { clase: 'izq' }, el('b', {}, i.nombre), el('div', { clase: 'sub num' }, fmtCant(i.cantidad) + ' × ' + plata(i.precio))), el('div', { clase: 'der num' }, plata(i.cantidad * i.precio))))),
      el('div', { clase: 'totales' }, t.descuento || t.recargo ? fila('Subtotal', plata(t.subtotal)) : null, t.descuento ? fila('Descuento', '-' + plata(t.descuento)) : null, t.recargo ? fila('Recargo de tarjeta', plata(t.recargo)) : null, fila('Total', plata(t.total), 'total'),
        s && !v.anulada && s.saldo > 0 ? fila(v.vence ? Calculo.estadoVence(v.vence).texto : 'Falta pagar', plata(s.saldo), v.vence && v.vence < hoyISO() ? 'rojo' : 'ambar') : null,
        s && !v.anulada && s.saldo <= 0 && !pagos.length ? fila('Pagada', 'con pagos de la cuenta', 'sub') : null,
        esDuenio() && !v.anulada ? fila('Ganancia', plata(t.ganancia), 'sub') : null),
      v.nota ? el('div', { clase: 'aviso' }, v.nota) : null,
      pagos.length ? [el('h3', {}, 'Pagos'), el('div', { clase: 'tarjeta sin-relleno lista' }, pagos.map((p) => filaPago(p)))] : null,
      el('div', { clase: 'acciones-trabajo' },
        pres && !v.ventaId ? el('button', { clase: 'btn primario', onclick: async () => {
          if (Carrito.leer().items.length && !(await confirmar('Hay una venta a medio cargar', 'Se reemplaza por este presupuesto.', 'Reemplazar'))) return
          cerrarHojas(); cargarEnCarrito(v, { presupuestoId: v.id }); irA('vender')
        } }, icono('vender'), 'Pasar a venta') : null,
        pres && v.ventaId ? el('button', { clase: 'btn', onclick: () => { h.cerrar(); verVenta(v.ventaId) } }, icono('recibo'), 'Ver la venta') : null,
        s && s.saldo > 0 && cli && !v.anulada ? el('button', { clase: 'btn primario', onclick: () => { h.cerrar(); registrarPago({ clienteId: cli.id, ventaId: v.id }) } }, icono('plata'), 'Cobrar') : null,
        el('button', { clase: 'btn', onclick: () => pdfVenta(v) }, icono('pdf'), 'PDF'),
        el('button', { clase: 'btn', onclick: () => mandarVenta(v) }, icono('whatsapp'), 'WhatsApp'),
        v.anulada ? null : pres ? el('button', { clase: 'btn peligro', onclick: async () => { if (await confirmar('Borrar presupuesto', '¿Borrarlo?', 'Borrar', true)) { Datos.borrar(v.id); h.cerrar() } } }, icono('basura'), 'Borrar')
          : el('button', { clase: 'btn peligro', onclick: () => { h.cerrar(); anularVenta(v) } }, icono('cerrar'), 'Anular'))]
  })
}

function cargarEnCarrito (v, extra) {
  Carrito.d = Object.assign(Carrito.nuevo(), { items: v.items.map((i) => Object.assign({}, i, { id: uuid() })), clienteId: v.clienteId, vehiculoId: v.vehiculoId, km: v.km ? String(v.km) : '', descuento: v.descuento || 0, nota: v.nota || '', vendedor: v.vendedor || '' }, extra)
  Carrito.guardar()
}

// Anular: el stock vuelve solo. Lo que pago se le devuelve (sale de la caja de HOY,
// la de aquel dia no cambia) o le queda a favor en la cuenta corriente.
function anularVenta (v) {
  const pagos = Datos.lista('pago').filter((p) => p.ventaId === v.id && Calculo.pagoValido(p))
  const pagado = Calculo.r2(pagos.reduce((s, p) => s + p.monto, 0))
  const motivo = entrada('', { placeholder: 'Ej.: se cargó mal, devolvió las cubiertas' })
  const que = botonesElegir([{ valor: 'devolver', texto: 'Se le devuelve' }, v.clienteId ? { valor: 'favor', texto: 'Le queda a favor' } : null].filter(Boolean), 'devolver')
  const rehacer = casilla('Volver a cargarla en Vender para corregirla', false)
  const h = hoja({
    titulo: 'Anular venta N° ' + v.numero, foco: false,
    cuerpo: [el('p', { clase: 'tenue' }, 'La mercadería vuelve al stock y la venta queda tachada (no se borra).'),
      pagado > 0 ? el('div', { clase: 'campo' }, 'Ya pagó ' + plata(pagado) + '. ¿Qué pasa con esa plata?', que) : null, campo('Motivo', motivo), rehacer],
    pie: [el('button', { clase: 'btn', onclick: () => h.cerrar() }, 'Volver'), el('button', { clase: 'btn peligro', onclick: unaVez(async () => {
      if (rehacer.input.checked && Carrito.leer().items.length && !(await confirmar('Hay una venta a medio cargar', 'Se reemplaza por esta.', 'Reemplazar'))) return false
      const ahora = new Date().toISOString()
      const fichas = [Object.assign({}, v, { anulada: true, anuladaFecha: ahora, anuladaMotivo: motivo.value.trim() })]
      if (pagado > 0 && que.valor() === 'devolver') {
        for (const p of pagos) {
          if (p.medio === 'cheque' && p.cheque && p.cheque.estado === 'cartera') fichas.push(Object.assign({}, p, { cheque: Object.assign({}, p.cheque, { estado: 'devuelto' }) }))
          else fichas.push({ tipo: 'pago', ventaId: v.id, clienteId: v.clienteId, fecha: ahora, medio: p.medio === 'cheque' ? 'efectivo' : p.medio, monto: -p.monto, nota: 'Devolución venta N° ' + v.numero })
        }
      }
      const pres = Datos.lista('venta').find((x) => x.clase === 'presupuesto' && x.ventaId === v.id)
      if (pres) fichas.push(Object.assign({}, pres, { ventaId: null }))
      Datos.guardarVarias(fichas)
      h.cerrar()
      toast('Venta anulada', 'ok')
      if (rehacer.input.checked) { cargarEnCarrito(v); irA('vender') }
    }) }, 'Anular')]
  })
}

function textoVenta (v) {
  const conf = Datos.config(); const t = Calculo.totalesVenta(v); const pres = v.clase === 'presupuesto'
  const cli = v.clienteId && Datos.get(v.clienteId)
  const l = ['Hola' + (cli ? ' ' + primerNombre(cli.nombre) : '') + '! ' + (pres ? 'Te paso el presupuesto' : 'Gracias por tu compra') + ' de *' + conf.negocio + '*', '']
  for (const i of v.items || []) l.push('• ' + fmtCant(i.cantidad) + ' × ' + i.nombre + ': ' + plata(i.cantidad * i.precio))
  if (t.descuento) l.push('Descuento: -' + plata(t.descuento))
  if (t.recargo) l.push('Recargo de tarjeta: ' + plata(t.recargo))
  l.push('*Total: ' + plata(t.total) + '*')
  if (pres) {
    for (const p of conf.planes.filter((x) => x.cuotas > 1)) { const x = Calculo.conPlan(t.total, p); l.push('o ' + x.cuotas + ' cuotas de ' + plata(x.cuota)) }
    if (conf.validezPresupuesto) l.push('', 'Precio válido por ' + conf.validezPresupuesto + ' días.')
  } else { const s = ventaSaldo(v); if (s.saldo > 0) l.push('Queda en cuenta corriente: ' + plata(s.saldo) + (v.vence ? ' (hasta el ' + fechaCorta(v.vence) + ')' : '')) }
  return l.join('\n')
}
function mandarVenta (v) {
  const cli = v.clienteId && Datos.get(v.clienteId)
  abrirWhatsApp(cli ? cli.telefono : '', textoVenta(v), true)
}
