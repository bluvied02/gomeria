'use strict'
// CUENTAS CORRIENTES: quien debe y desde cuando, cobrar, recordar por WhatsApp,
// deudas viejas anotadas a mano y los cheques.

const ESTADO_CHEQUE = { cartera: 'Para depositar', depositado: 'Depositado', entregado: 'Entregado a proveedor', rechazado: 'Rechazado', devuelto: 'Devuelto' }

VISTAS.cuentas = function (main) {
  const hoy = hoyISO(); const f = APP.filtros.cuentas || 'deben'
  const filas = []
  let total = 0; let vencido = 0; let favor = 0
  for (const [id, k] of Datos.cuentas()) {
    const c = Datos.get(id)
    if (!c) continue
    favor += k.aFavor
    if (!(k.debe > 0)) continue
    const venc = k.deudas.filter((d) => d.vence && d.vence < hoy)
    const prox = k.deudas.map((d) => d.vence).filter(Boolean).sort()[0] || null
    const v = venc.reduce((s, d) => s + d.saldo, 0)
    total += k.debe; vencido += v
    filas.push({ c, k, v, prox })
  }
  const cheques = Datos.lista('pago').filter((p) => p.medio === 'cheque' && p.cheque && !p.anulado)
  const cartera = cheques.filter((p) => p.cheque.estado === 'cartera')
  const zona = el('div', {})
  const mostrar = (q) => {
    if (f === 'cheques') {
      const l = cheques.filter((p) => !q || coincide([nombreCliente(p.clienteId), p.cheque.numero, p.cheque.banco, p.cheque.titular].join(' '), q)).sort((a, b) => (a.cheque.estado !== 'cartera') - (b.cheque.estado !== 'cartera') || String(a.cheque.fechaCobro).localeCompare(String(b.cheque.fechaCobro)))
      return poner(zona, l.length ? listaLarga(l, filaCheque) : vacio('No hay cheques.', 'cheque'))
    }
    if (f === 'pagos') {
      const l = Datos.lista('pago').filter((p) => p.clienteId && (!q || coincide(nombreCliente(p.clienteId), q))).sort((a, b) => String(b.creado).localeCompare(String(a.creado)))
      return poner(zona, l.length ? listaLarga(l, (p) => filaPago(p, true)) : vacio('Todavía no hay pagos.', 'plata'))
    }
    const l = filas.filter((x) => (f !== 'vencidos' || x.v > 0) && (!q || coincide(textoCliente(x.c), q))).sort((a, b) => (a.prox || '9999').localeCompare(b.prox || '9999') || b.k.debe - a.k.debe)
    poner(zona, l.length ? listaLarga(l, (x) => {
      const e = Calculo.estadoVence(x.prox, hoy)
      return el('div', { clase: 'item' }, el('button', { clase: 'enlace cuerpo', onclick: () => verCliente(x.c.id) }, el('b', {}, x.c.nombre), el('span', { clase: 'sub ' + (e.clase === 'vencido' ? 'rojo' : e.clase === 'hoy' || e.clase === 'pronto' ? 'ambar' : '') }, e.texto + (x.c.recordado ? ' · avisado ' + fechaCorta(x.c.recordado) : ''))),
        el('div', { clase: 'fin num' }, el('b', {}, plata(x.k.debe)), x.v && x.v !== x.k.debe ? el('span', { clase: 'sub' }, 'vencido ' + plata(x.v)) : null),
        el('div', { clase: 'rapidas' }, el('button', { clase: 'btn-ico', 'aria-label': 'Recordar por WhatsApp', onclick: () => reclamar(x.c) }, icono('whatsapp')), el('button', { clase: 'btn-ico', 'aria-label': 'Cobrar', onclick: () => registrarPago({ clienteId: x.c.id }) }, icono('plata'))))
    }) : vacio(q ? 'Nadie con "' + q + '".' : f === 'vencidos' ? 'No hay nada vencido. ¡Al día!' : 'Nadie te debe.', 'ok'))
  }
  poner(main, cabecera('Cuentas corrientes', null, el('button', { clase: 'btn', onclick: () => elegirCliente((c) => anotarDeuda(c)) }, icono('sumar'), 'Anotar deuda'), el('button', { clase: 'btn primario', onclick: () => registrarPago({}) }, icono('plata'), 'Cobrar')),
    el('div', { clase: 'kpis' }, kpi('Te deben', plata(total), cuantos(filas.length, 'cliente', 'clientes')), kpi('Vencido', plata(vencido), '', vencido ? 'mal' : ''), kpi('Cheques en mano', plata(cartera.reduce((s, p) => s + p.monto, 0)), cuantos(cartera.length, 'cheque', 'cheques')), kpi('A favor de clientes', plata(favor), 'Pagaron de más')),
    filtros([{ id: 'deben', texto: 'Deben', n: filas.length }, { id: 'vencidos', texto: 'Vencidos', n: filas.filter((x) => x.v > 0).length }, { id: 'cheques', texto: 'Cheques', n: cartera.length }, { id: 'pagos', texto: 'Pagos recibidos' }], f, (id) => { APP.filtros.cuentas = id; pintar() }),
    buscador('Buscar cliente…', 'cuentas', mostrar), zona)
  mostrar((APP.textos.cuentas || '').trim())
}

function reclamar (c) {
  const conf = Datos.config(); const k = Datos.cuenta(c.id); const hoy = hoyISO()
  const l = ['Hola ' + primerNombre(c.nombre) + ', ¿cómo va? Te escribimos de ' + conf.negocio + '.', 'Te recordamos el saldo de tu cuenta corriente:', '']
  for (const d of k.deudas.slice(0, 10)) l.push('• ' + fechaCorta(d.venta.fecha) + (d.venta.clase === 'cargo' ? ' ' + (d.venta.nota || '') : ' (N° ' + d.venta.numero + ')') + ': ' + plata(d.saldo) + (d.vence ? (d.vence < hoy ? ' — venció el ' : ' — vence el ') + fechaCorta(d.vence) : ''))
  l.push('', '*Total: ' + plata(k.debe) + '*')
  if (conf.alias) l.push('', 'Podés transferir al alias *' + conf.alias + '* y mandarnos el comprobante.')
  l.push('', '¡Gracias!')
  if (!Calculo.telefonoWA(c.telefono)) return toast(c.nombre + ' no tiene un celular cargado con código de área.', 'mal', 5)
  abrirWhatsApp(c.telefono, l.join('\n'))
  Datos.guardar(Object.assign({}, c, { recordado: new Date().toISOString() }))
}

function filaPago (p, conCliente) {
  const malo = !Calculo.pagoValido(p)
  return el('button', { clase: 'item' + (malo ? ' inactivo' : ''), onclick: () => verPago(p) }, el('div', { clase: 'ico-lista' + (p.monto < 0 ? ' gasto' : '') }, icono(ICONO_MEDIO[p.medio] || 'plata')),
    el('div', { clase: 'cuerpo' }, el('b', {}, (conCliente || !p.ventaId) && p.clienteId ? nombreCliente(p.clienteId) : p.monto < 0 ? 'Devolución' : p.plan || NOMBRE_MEDIO[p.medio]),
      el('span', { clase: 'sub' }, [fechaCorta(p.fecha), p.plan || NOMBRE_MEDIO[p.medio], p.ventaId && Datos.get(p.ventaId) ? 'Venta N° ' + Datos.get(p.ventaId).numero : 'A cuenta', p.cheque ? ESTADO_CHEQUE[p.cheque.estado] : null].filter(Boolean).join(' · '))),
    el('div', { clase: 'fin num' }, el('b', { clase: p.monto < 0 ? 'rojo' : '' }, plata(p.monto))))
}
function filaCheque (p) {
  const ch = p.cheque; const hoy = hoyISO()
  return el('button', { clase: 'item' + (ch.estado === 'cartera' ? '' : ' inactivo'), onclick: () => verPago(p) }, el('div', { clase: 'ico-lista' }, icono('cheque')),
    el('div', { clase: 'cuerpo' }, el('b', {}, (p.clienteId ? nombreCliente(p.clienteId) : ch.titular || 'Cheque')), el('span', { clase: 'sub' + (ch.estado === 'cartera' && ch.fechaCobro <= hoy ? ' ambar' : '') }, [ch.banco, ch.numero ? 'N° ' + ch.numero : null, 'se cobra ' + fechaCorta(ch.fechaCobro)].filter(Boolean).join(' · '))),
    el('div', { clase: 'fin pila' }, el('b', { clase: 'num' }, plata(p.monto)), chip(ESTADO_CHEQUE[ch.estado] || '', ch.estado === 'cartera' ? 'info' : ch.estado === 'rechazado' ? 'mal' : '')))
}

function verPago (p, alTerminar) {
  const v = p.ventaId && Datos.get(p.ventaId)
  const fin = () => { h.cerrar(); if (alTerminar) alTerminar() }
  const estado = async (e, pregunta) => {
    if (pregunta && !(await confirmar(pregunta[0], pregunta[1], 'Sí', true))) return
    const fichas = [Object.assign({}, p, { cheque: Object.assign({}, p.cheque, { estado: e }) })]
    // Si ya se lo habian dado a un proveedor, ese pago tampoco vale: la deuda con el vuelve.
    if (e === 'rechazado' && gastoCheque) fichas.push(Object.assign({}, gastoCheque, { borrado: true }))
    Datos.guardarVarias(fichas); fin(); toast('Cheque: ' + ESTADO_CHEQUE[e].toLowerCase(), 'ok')
  }
  const gastoCheque = p.cheque && p.cheque.estado === 'entregado' ? Datos.lista('gasto').find((g) => g.chequeId === p.id) : null
  const h = hoja({
    titulo: p.monto < 0 ? 'Devolución' : 'Pago', foco: false,
    cuerpo: [el('div', { clase: 'contador' }, el('div', { clase: 'v' }, plata(p.monto))),
      el('div', { clase: 'totales' }, fila('Fecha', fechaCorta(p.fecha)), fila('Forma', p.plan ? p.plan + (p.cuotas > 1 ? ' (' + p.cuotas + ' cuotas)' : '') : NOMBRE_MEDIO[p.medio]), p.clienteId ? fila('Cliente', nombreCliente(p.clienteId)) : null, fila('Para', v ? 'Venta N° ' + v.numero : 'A cuenta'), p.nota ? fila('Nota', p.nota) : null,
        p.cheque ? [fila('Cheque', [p.cheque.banco, p.cheque.numero].filter(Boolean).join(' N° ') || '—'), fila('Se cobra el', fechaCorta(p.cheque.fechaCobro)), fila('Estado', ESTADO_CHEQUE[p.cheque.estado])] : null),
      p.cheque && p.cheque.estado === 'rechazado' ? el('div', { clase: 'aviso mal' }, 'Rechazado: no cuenta como pago, la deuda volvió a la cuenta del cliente.') : null,
      el('div', { clase: 'acciones-trabajo' },
        p.cheque && p.cheque.estado === 'cartera' ? [el('button', { clase: 'btn', onclick: () => estado('depositado') }, icono('ok'), 'Lo deposité'), esDuenio() ? el('button', { clase: 'btn', onclick: () => { h.cerrar(); pagarProveedor({ chequeId: p.id }) } }, icono('camion'), 'Dárselo a un proveedor') : null] : null,
        p.cheque && ['cartera', 'depositado', 'entregado'].includes(p.cheque.estado) ? el('button', { clase: 'btn peligro', onclick: () => estado('rechazado', ['Cheque rechazado', 'La deuda vuelve a la cuenta del cliente.' + (gastoCheque ? ' Se lo habías dado a un proveedor: esa deuda también vuelve.' : '')]) }, icono('alerta'), 'Vino rechazado') : null,
        p.cheque && ['depositado', 'rechazado'].includes(p.cheque.estado) ? el('button', { clase: 'btn', onclick: () => estado('cartera') }, 'Volver a "para depositar"') : null,
        p.clienteId && p.monto > 0 ? el('button', { clase: 'btn', onclick: () => mandarRecibo(p) }, icono('whatsapp'), 'Mandar recibo') : null,
        gastoCheque || (v && v.anulada) ? null : el('button', { clase: 'btn peligro', onclick: async () => { if (await confirmar('Borrar pago', 'Se borra el pago de ' + plata(p.monto) + '. ' + (p.clienteId ? 'El cliente vuelve a deberlo.' : 'La venta queda sin cobrar.'), 'Borrar', true)) { Datos.borrar(p.id); fin() } } }, icono('basura'), 'Borrar'))]
  })
}
function mandarRecibo (p) {
  const c = Datos.get(p.clienteId); const conf = Datos.config(); const k = Datos.cuenta(p.clienteId)
  if (!c) return
  abrirWhatsApp(c.telefono, 'Hola ' + primerNombre(c.nombre) + '! Recibimos tu pago de *' + plata(p.monto) + '* (' + NOMBRE_MEDIO[p.medio].toLowerCase() + ', ' + fechaCorta(p.fecha) + ').\n' + (k.debe > 0 ? 'Te queda un saldo de ' + plata(k.debe) + '.' : 'Tu cuenta está al día.') + '\n¡Gracias! ' + conf.negocio, true)
}

// Cobrar a un cliente. Sin venta elegida, el pago va cancelando lo mas viejo.
function registrarPago (op, alTerminar) {
  if (!op.clienteId) return elegirCliente((c) => c && registrarPago(Object.assign({}, op, { clienteId: c.id }), alTerminar))
  const c = Datos.get(op.clienteId); const k = Datos.cuenta(c.id); const hoy = hoyISO()
  const deuda = op.ventaId ? k.deudas.find((d) => d.id === op.ventaId) : null
  const debe = deuda ? deuda.saldo : k.debe
  const venc = k.deudas.filter((d) => d.vence && d.vence < hoy).reduce((s, d) => s + d.saldo, 0)
  const monto = entradaPlata(debe || '', { clase: 'num plata-grande' })
  const cheque = datosCheque(); const zona = el('div', {})
  const medio = botonesElegir(['efectivo', 'transferencia', 'debito', 'credito', 'cheque'].map((m) => ({ valor: m, texto: NOMBRE_MEDIO[m], icono: ICONO_MEDIO[m] })), 'efectivo', (m) => poner(zona, m === 'cheque' ? cheque : null))
  const fecha = entradaFecha(hoy, { max: hoy }); const nota = entrada('')
  const h = hoja({
    titulo: 'Cobrar a ' + c.nombre,
    cuerpo: [el('div', { clase: 'aviso ' + (debe > 0 ? 'info' : 'ok') }, deuda ? el('b', {}, 'Venta N° ' + (deuda.venta.numero || '') + ': debe ' + plata(deuda.saldo)) : el('b', {}, debe > 0 ? 'Debe ' + plata(debe) : 'No debe nada'), debe > 0 ? (deuda ? 'En total debe ' + plata(k.debe) : 'El pago va cancelando lo más viejo primero.') : 'Lo que pague le queda a favor.'),
      campo('Cuánto paga', monto), !deuda && venc > 0 && venc < debe ? el('div', { clase: 'chips', estilo: { marginBottom: '12px' } }, el('button', { clase: 'btn chico', onclick: () => { monto.value = formatoEntrada(venc) } }, 'Solo lo vencido: ' + plata(venc)), el('button', { clase: 'btn chico', onclick: () => { monto.value = formatoEntrada(debe) } }, 'Todo: ' + plata(debe))) : null,
      el('div', { clase: 'campo' }, 'Cómo paga', medio), zona, el('div', { clase: 'dos' }, campo('Fecha', fecha), campo('Nota', nota))],
    pie: [el('button', { clase: 'btn', onclick: () => h.cerrar() }, 'Cancelar'), el('button', { clase: 'btn primario', onclick: unaVez(async () => {
      const m = Calculo.r2(monto.valor())
      if (!(m > 0)) { toast('Poné cuánto paga.', 'mal'); return false }
      if (m > debe + 0.009 && debe > 0 && !(await confirmar('Paga de más', 'Debe ' + plata(debe) + ' y paga ' + plata(m) + '. ' + (deuda ? 'Lo que sobra va a lo demás que deba o le queda a favor.' : 'Le quedan ' + plata(m - debe) + ' a favor.'), 'Está bien'))) return false
      const p = Datos.guardar({ tipo: 'pago', clienteId: c.id, ventaId: deuda ? deuda.id : null, monto: m, medio: medio.valor(), fecha: fecha.value && fecha.value !== hoy ? fecha.value : new Date().toISOString(), nota: nota.value.trim(), cheque: medio.valor() === 'cheque' ? cheque.valor() : undefined })
      h.cerrar()
      if (alTerminar) alTerminar()
      const r = hoja({ titulo: 'Cobrado', foco: false, cuerpo: el('div', { clase: 'centro' }, el('div', { clase: 'ico-grande ok' }, icono('ok')), el('div', { clase: 'contador' }, el('div', { clase: 'v' }, plata(m))), el('p', { clase: 'tenue' }, c.nombre + ' · ' + saldoTexto(c.id))), pie: [el('button', { clase: 'btn', onclick: () => mandarRecibo(p) }, icono('whatsapp'), 'Mandar recibo'), el('button', { clase: 'btn primario', onclick: () => r.cerrar() }, 'Listo')] })
    }) }, 'Cobrar')]
  })
}

// Deuda que viene de antes (del cuaderno) o un cargo que no es una venta.
function anotarDeuda (c, alTerminar) {
  if (!c) return
  const monto = entradaPlata('', { clase: 'num plata-grande' }); const fecha = entradaFecha(hoyISO()); const vence = entradaFecha(''); const nota = entrada('', { placeholder: 'Ej.: saldo del cuaderno' })
  const h = hoja({
    titulo: 'Anotar deuda de ' + c.nombre,
    cuerpo: [el('p', { clase: 'tenue' }, 'Para pasar lo que ya te debía. Suma a su cuenta, pero no cuenta como venta ni mueve stock.'), campo('Cuánto debe', monto), el('div', { clase: 'dos' }, campo('Desde', fecha), campo('Paga hasta el', vence)), campo('Detalle', nota)],
    pie: [el('button', { clase: 'btn', onclick: () => h.cerrar() }, 'Cancelar'), el('button', { clase: 'btn primario', onclick: unaVez(() => {
      const m = Calculo.r2(monto.valor())
      if (!(m > 0)) { toast('Poné el monto.', 'mal'); return false }
      Datos.guardar({ tipo: 'venta', clase: 'cargo', clienteId: c.id, monto: m, fecha: fecha.value || hoyISO(), vence: vence.value || null, nota: nota.value.trim() || 'Saldo anterior' })
      h.cerrar(); toast('Deuda anotada', 'ok'); if (alTerminar) alTerminar()
    }) }, 'Anotar')]
  })
}
function verCargo (v) {
  const h = hoja({
    titulo: 'Deuda anotada',
    cuerpo: [el('div', { clase: 'contador' }, el('div', { clase: 'v' }, plata(v.monto))), el('div', { clase: 'totales' }, fila('Cliente', nombreCliente(v.clienteId)), fila('Detalle', v.nota), fila('Desde', fechaCorta(v.fecha)), v.vence ? fila('Vence', fechaCorta(v.vence)) : null)],
    pie: [el('button', { clase: 'btn peligro', onclick: async () => { if (await confirmar('Borrar deuda', 'Se saca de la cuenta del cliente.', 'Borrar', true)) { Datos.borrar(v.id); h.cerrar() } } }, icono('basura'), 'Borrar'), el('button', { clase: 'btn primario', onclick: () => h.cerrar() }, 'Listo')]
  })
}
