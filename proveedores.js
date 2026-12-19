'use strict'
// PROVEEDORES Y COMPRAS: lo que entra suma al stock (fichas 'movstock') y queda
// pagado o a cuenta del proveedor. Los pagos son gastos con pagoProveedor: true
// (salen de la caja, pero no restan dos veces en la ganancia: ver calculo.js).

const nombreProveedor = (id) => { const p = Datos.fichas.get(id); return p ? p.nombre : 'Proveedor' }
function deudasProveedoresVencidas (hoy) {
  const out = []
  for (const [proveedorId, k] of Datos.cuentasProv()) for (const deuda of k.deudas) if (deuda.vence && deuda.vence <= hoy) out.push({ proveedorId, deuda })
  return out
}

VISTAS.proveedores = function (main) {
  const f = APP.filtros.proveedores || 'todos'; const hoy = hoyISO()
  const todos = Datos.lista('proveedor').sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'))
  const compras = Datos.lista('compra').sort((a, b) => String(b.fecha).localeCompare(String(a.fecha)) || String(b.creado).localeCompare(String(a.creado)))
  const debo = todos.filter((p) => Datos.cuentaProv(p.id).debe > 0)
  const total = debo.reduce((s, p) => s + Datos.cuentaProv(p.id).debe, 0)
  const vencido = deudasProveedoresVencidas(hoy).reduce((s, x) => s + x.deuda.saldo, 0)
  const mes = hoy.slice(0, 7)
  const delMes = compras.filter((c) => !c.anulada && String(c.fecha).slice(0, 7) === mes).reduce((s, c) => s + c.total, 0)
  const zona = el('div', {})
  const mostrar = (q) => {
    if (f === 'compras') { const l = compras.filter((c) => !q || coincide([nombreProveedor(c.proveedorId), c.factura, (c.items || []).map((i) => i.nombre).join(' ')].join(' '), q)); return poner(zona, l.length ? listaLarga(l, filaCompra) : vacio('No hay compras cargadas.', 'camion')) }
    const l = (f === 'debo' ? debo : todos).filter((p) => !q || coincide([p.nombre, p.contacto, p.telefono, p.cuit].join(' '), q))
    poner(zona, l.length ? listaLarga(l, (p) => {
      const k = Datos.cuentaProv(p.id); const prox = k.deudas.map((d) => d.vence).filter(Boolean).sort()[0]; const e = Calculo.estadoVence(prox, hoy)
      return el('button', { clase: 'item', onclick: () => verProveedor(p.id) }, el('div', { clase: 'cuerpo' }, el('b', {}, p.nombre), el('span', { clase: 'sub ' + (k.debe > 0 && e.clase === 'vencido' ? 'rojo' : '') }, k.debe > 0 && prox ? e.texto : p.telefono || p.contacto || '')), k.debe > 0 ? el('div', { clase: 'fin num' }, el('b', {}, plata(k.debe)), el('span', { clase: 'sub' }, 'le debés')) : icono('flecha', 'tenue'))
    }) : vacio(f === 'debo' ? 'No le debés a nadie.' : 'Todavía no hay proveedores.', 'camion', el('button', { clase: 'btn', onclick: () => editarProveedor(null, (p) => verProveedor(p.id)) }, icono('sumar'), 'Nuevo proveedor')))
  }
  poner(main, cabecera('Proveedores y compras', null, el('button', { clase: 'btn', onclick: () => editarProveedor(null, (p) => verProveedor(p.id)) }, icono('sumar'), 'Proveedor'), el('button', { clase: 'btn primario', onclick: () => editarCompra() }, icono('camion'), 'Compra')),
    el('div', { clase: 'kpis' }, kpi('Les debés', plata(total), cuantos(debo.length, 'proveedor', 'proveedores')), kpi('Para pagar ya', plata(vencido), 'Vence hoy o venció', vencido ? 'mal' : ''), kpi('Compraste este mes', plata(delMes), '')),
    filtros([{ id: 'todos', texto: 'Proveedores', n: todos.length }, { id: 'debo', texto: 'Les debo', n: debo.length }, { id: 'compras', texto: 'Compras' }], f, (id) => { APP.filtros.proveedores = id; pintar() }),
    buscador('Buscar…', 'proveedores', mostrar), zona)
  mostrar((APP.textos.proveedores || '').trim())
}
function filaCompra (c) {
  const f = Datos.cuentaProv(c.proveedorId).filas.find((x) => x.id === c.id)
  return el('button', { clase: 'item' + (c.anulada ? ' inactivo' : ''), onclick: () => verCompra(c.id) }, el('div', { clase: 'cuerpo' }, el('b', {}, nombreProveedor(c.proveedorId)), el('span', { clase: 'sub' }, [fechaCorta(c.fecha), c.factura ? 'Fact. ' + c.factura : null, cuantos((c.items || []).reduce((s, i) => s + i.cantidad, 0), 'unidad', 'unidades')].filter(Boolean).join(' · '))),
    el('div', { clase: 'fin pila' }, el('b', { clase: 'num' }, plata(c.total)), c.anulada ? chip('Anulada', 'mal') : f && f.saldo > 0 ? chip('Debés ' + plata(f.saldo), 'alerta') : chip('Pagada', 'ok')))
}

function editarProveedor (base, alGuardar) {
  const p = Object.assign({}, base || {})
  const f = { nombre: entrada(p.nombre), contacto: entrada(p.contacto, { placeholder: 'Vendedor' }), telefono: entrada(p.telefono, { type: 'tel', placeholder: 'Con código de área' }), cuit: entrada(p.cuit), email: entrada(p.email, { type: 'email' }), direccion: entrada(p.direccion), alias: entrada(p.alias, { placeholder: 'Alias o CBU' }), nota: entrada(p.nota) }
  const dias = entrada(p.dias || '', { inputmode: 'numeric', clase: 'num', placeholder: '30' })
  const h = hoja({
    titulo: p.id ? 'Editar proveedor' : 'Proveedor nuevo',
    cuerpo: [campo('Nombre', f.nombre), el('div', { clase: 'dos' }, campo('Contacto', f.contacto), campo('Celular', f.telefono)), el('div', { clase: 'dos' }, campo('CUIT', f.cuit), campo('Te da (días)', dias)), el('div', { clase: 'dos' }, campo('Email', f.email), campo('Alias / CBU', f.alias)), campo('Dirección', f.direccion), campo('Nota', f.nota),
      p.id ? el('button', { clase: 'btn peligro chico', onclick: async () => { if (Datos.cuentaProv(p.id).debe > 0) { toast('Todavía le debés plata.', 'mal'); return } if (await confirmar('Borrar proveedor', 'Las compras quedan guardadas.', 'Borrar', true)) { Datos.borrar(p.id); cerrarHojas() } } }, icono('basura'), 'Borrar') : null],
    pie: [el('button', { clase: 'btn', onclick: () => h.cerrar() }, 'Cancelar'), el('button', { clase: 'btn primario', onclick: unaVez(() => {
      const x = Object.assign({}, p, { tipo: 'proveedor', dias: Math.max(0, aNumero(dias.value) || 0) })
      for (const k in f) x[k] = f[k].value.trim()
      if (!x.nombre) { toast('Poné el nombre.', 'mal'); return false }
      const g = Datos.guardar(x); h.cerrar(); if (alGuardar) alGuardar(g)
    }) }, 'Guardar')]
  })
}
function elegirProveedor (alElegir, opciones) {
  opciones = opciones || {}
  const l = Datos.lista('proveedor').sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'))
  const h = hoja({
    titulo: 'Elegir proveedor', foco: false,
    cuerpo: [el('button', { clase: 'btn ancho suave', estilo: { marginBottom: '10px' }, onclick: () => editarProveedor(null, (p) => { h.cerrar(); alElegir(p) }) }, icono('sumar'), 'Proveedor nuevo'),
      opciones.ninguno ? el('button', { clase: 'btn ancho', estilo: { marginBottom: '10px' }, onclick: () => { h.cerrar(); alElegir(null) } }, 'Ninguno') : null,
      eleccion(l.map((p) => ({ p, nombre: p.nombre, sub: Datos.cuentaProv(p.id).debe > 0 ? 'Le debés ' + plata(Datos.cuentaProv(p.id).debe) : null, icono: 'camion' })), (x) => { h.cerrar(); alElegir(x.p) })]
  })
}

function verProveedor (id) {
  const cuerpo = el('div', {}); const p0 = Datos.get(id)
  if (!p0) return
  const h = hoja({ titulo: p0.nombre, cuerpo, completa: true, foco: false })
  h.ver = () => {
    const p = Datos.get(id)
    if (!p) return h.cerrar()
    const k = Datos.cuentaProv(id); const hoy = hoyISO()
    const compras = Datos.lista('compra').filter((c) => c.proveedorId === id).sort((a, b) => String(b.fecha).localeCompare(String(a.fecha)))
    const pagos = Datos.lista('gasto').filter((g) => g.proveedorId === id).sort((a, b) => String(b.fecha).localeCompare(String(a.fecha)))
    const validas = compras.filter((c) => !c.anulada)
    poner(cuerpo, el('div', { clase: 'dato-grande' }, el('div', {}, el('div', { clase: 'r' }, k.aFavor > 0 && !k.debe ? 'A tu favor' : 'Le debés'), el('div', { clase: 'v ' + (k.debe > 0 ? 'rojo' : '') }, plata(k.debe || k.aFavor))), el('div', {}, el('div', { clase: 'r' }, 'Compras'), el('div', { clase: 'v' }, String(validas.length))), el('div', {}, el('div', { clase: 'r' }, 'Total comprado'), el('div', { clase: 'v' }, plata(validas.reduce((s, c) => s + c.total, 0))))),
      p.alias ? el('div', { clase: 'link-copiar', estilo: { marginBottom: '12px' } }, el('code', {}, p.alias), el('button', { clase: 'btn chico', onclick: () => copiarTexto(p.alias) }, 'Copiar')) : null, p.nota ? el('div', { clase: 'aviso' }, p.nota) : null,
      el('div', { clase: 'acciones-trabajo' }, el('button', { clase: 'btn primario', onclick: () => editarCompra({ proveedorId: id }) }, icono('camion'), 'Compra'), el('button', { clase: 'btn', onclick: () => pagarProveedor({ proveedorId: id }) }, icono('plata'), 'Pagarle'),
        el('button', { clase: 'btn', onclick: () => pedirPorWhatsApp(p) }, icono('whatsapp'), 'Hacer pedido'), p.telefono ? el('a', { clase: 'btn', href: linkTelefono(p.telefono) }, icono('telefono'), 'Llamar') : null, el('button', { clase: 'btn', onclick: () => editarProveedor(p) }, icono('editar'), 'Editar')),
      k.deudas.length ? [el('h3', {}, 'Lo que le debés'), el('div', { clase: 'tarjeta sin-relleno lista' }, k.deudas.map((d) => { const e = Calculo.estadoVence(d.vence, hoy); return el('button', { clase: 'item', onclick: () => verCompra(d.id) }, el('div', { clase: 'cuerpo' }, el('b', {}, 'Compra del ' + fechaCorta(d.compra.fecha)), el('span', { clase: 'sub ' + (e.clase === 'vencido' || e.clase === 'hoy' ? 'rojo' : '') }, e.texto)), el('div', { clase: 'fin num' }, el('b', {}, plata(d.saldo)))) }))] : null,
      el('h3', {}, 'Compras'), compras.length ? listaLarga(compras, filaCompra, 15) : el('p', { clase: 'sub' }, 'Todavía nada.'),
      pagos.length ? [el('h3', {}, 'Pagos y gastos'), listaLarga(pagos, filaGasto, 15)] : null)
  }
  h.ver()
}
// El pedido: lo que esta en el minimo o se le compro alguna vez a este proveedor y falta.
function pedirPorWhatsApp (p) {
  const st = Datos.stock()
  const suyos = new Set(Datos.lista('compra').filter((c) => c.proveedorId === p.id).flatMap((c) => (c.items || []).map((i) => i.productoId)))
  const falta = Datos.lista('producto').filter((x) => faltaReponer(x, st)).sort((a, b) => suyos.has(b.id) - suyos.has(a.id) || ordenProductos(a, b))
  const texto = areaTexto(['Hola' + (p.contacto ? ' ' + primerNombre(p.contacto) : '') + ', te paso el pedido de ' + Datos.config().negocio + ':', '', ...falta.filter((x) => suyos.has(x.id) || !suyos.size).map((x) => '• ' + Math.max(1, Math.ceil(Number(x.minimo) * 2 - Math.max(0, st.get(x.id) || 0))) + ' × ' + nombreP(x)), '', '¿Me pasás precio y disponibilidad? Gracias'].join('\n'), { rows: 12 })
  const h = hoja({ titulo: 'Pedido a ' + p.nombre, foco: false, cuerpo: [el('p', { clase: 'tenue' }, 'Armado con lo que está en el mínimo. Cambialo como quieras.'), texto], pie: [el('button', { clase: 'btn', onclick: () => copiarTexto(texto.value) }, icono('copiar'), 'Copiar'), el('button', { clase: 'btn primario', onclick: () => { abrirWhatsApp(p.telefono, texto.value, true); h.cerrar() } }, icono('whatsapp'), 'WhatsApp')] })
}

// --- compra: entra mercaderia ----------------------------------------------------------------------------
function elegirProducto (alElegir) {
  const i = el('input', { type: 'search', placeholder: 'Medida, marca, código…', autocomplete: 'off' }); const zona = el('div', {})
  const ver = () => {
    const st = Datos.stock(); const conf = Datos.config(); const q = i.value.trim()
    const l = Datos.lista('producto').filter((p) => p.activo !== false && p.clase !== 'servicio' && (!q || Calculo.coincideProducto(p, q))).sort(ordenProductos)
    poner(zona, el('button', { clase: 'btn ancho suave', estilo: { marginBottom: '10px' }, onclick: () => editarProducto(/\d{3}/.test(q) ? { clase: 'cubierta', medida: Calculo.normalizarMedida(q) } : q ? { clase: 'otro', nombre: q } : null, (p) => { h.cerrar(); alElegir(p) }) }, icono('sumar'), 'Producto nuevo'),
      l.length ? listaLarga(l, (p) => filaProducto(p, st, conf, () => { h.cerrar(); alElegir(p) }), 40) : null)
  }
  i.addEventListener('input', ver)
  const h = hoja({ titulo: 'Qué entró', completa: true, cuerpo: [el('div', { clase: 'buscador' }, icono('buscar'), i), zona] })
  ver()
}
function editarCompra (base) {
  let provId = (base && base.proveedorId) || null
  const items = []
  const zona = el('div', {}); const zonaProv = el('div', {}); const zonaPago = el('div', {})
  const factura = entrada('', { placeholder: 'N° de factura o remito' }); const fecha = entradaFecha(hoyISO(), { max: hoyISO() }); const vence = entradaFecha('')
  const total = entradaPlata('', { clase: 'num plata-grande' }); let totalAMano = false
  total.addEventListener('input', () => { totalAMano = true })
  const suma = () => Calculo.r2(items.reduce((s, i) => s + i.cantidad * i.costo, 0))
  const sumar = () => { if (!totalAMano) total.value = suma() ? formatoEntrada(suma()) : '' }
  const actualizar = casilla('Actualizar el costo de los productos (y el precio, si va por porcentaje)', true)
  const pintarItems = () => {
    poner(zona, items.map((i) => {
      const c = entrada(formatoEntrada(i.cantidad), { inputmode: 'decimal', clase: 'chico-num' }); const p = entradaPlata(i.costo || '', { clase: 'num chico-num' })
      c.addEventListener('input', () => { i.cantidad = Math.max(0, aNumero(c.value) || 0); sumar() }); p.addEventListener('input', () => { i.costo = Calculo.r2(p.valor() || 0); sumar() })
      return el('div', { clase: 'item-trabajo' }, el('div', { clase: 'nombre' }, el('b', {}, i.nombre)), el('label', { clase: 'mini' }, 'Cantidad', c), el('label', { clase: 'mini' }, 'Costo c/u', p), el('button', { clase: 'btn-ico', 'aria-label': 'Sacar', onclick: () => { items.splice(items.indexOf(i), 1); pintarItems() } }, icono('basura')))
    }), el('button', { clase: 'btn ancho', onclick: () => elegirProducto((p) => { if (!items.some((i) => i.productoId === p.id)) items.push({ productoId: p.id, nombre: nombreP(p), clase: p.clase, medida: p.medida || '', cantidad: 4, costo: Number(p.costo) || 0 }); pintarItems() }) }, icono('sumar'), items.length ? 'Agregar otro' : 'Agregar lo que entró'))
    sumar()
  }
  const pago = botonesElegir([{ valor: 'cuenta', texto: 'A cuenta (la debo)' }, { valor: 'efectivo', texto: 'Pagada en efectivo' }, { valor: 'transferencia', texto: 'Pagada por transferencia' }], 'cuenta', () => pintarPago())
  const pintarPago = () => poner(zonaPago, pago.valor() === 'cuenta' ? campo('Hay que pagarla el', vence) : null)
  const pintarProv = () => {
    const p = provId && Datos.get(provId)
    if (p && !vence.value) vence.value = sumarDias(fecha.value || hoyISO(), Number(p.dias) || 30)
    poner(zonaProv, el('button', { clase: 'elegir-cliente' + (p ? ' con' : ''), onclick: () => elegirProveedor((x) => { provId = x.id; vence.value = ''; pintarProv() }) }, icono('camion'), el('span', {}, el('b', {}, p ? p.nombre : 'Elegir proveedor'), p && Datos.cuentaProv(p.id).debe > 0 ? el('span', { clase: 'sub' }, 'Le debés ' + plata(Datos.cuentaProv(p.id).debe)) : null), icono('flecha', 'tenue')))
  }
  pintarProv(); pintarItems(); pintarPago()
  const h = hoja({
    titulo: 'Entró mercadería', completa: true, fija: true, foco: false,
    cuerpo: [zonaProv, el('div', { clase: 'dos' }, campo('Fecha', fecha), campo('Factura', factura)), el('h3', {}, 'Qué entró'), zona, el('div', { estilo: { height: '14px' } }), campo('Total de la factura', total, 'Se suma solo; cambialo si hay IVA, flete o descuento'), actualizar, el('div', { clase: 'campo' }, 'Pago', pago), zonaPago],
    pie: [el('button', { clase: 'btn', onclick: () => h.cerrar() }, 'Cancelar'), el('button', { clase: 'btn primario', onclick: unaVez(async () => {
      const its = items.filter((i) => i.cantidad > 0)
      if (!provId) { toast('Elegí el proveedor.', 'mal'); return false }
      const t = Calculo.r2(total.valor() || 0)
      if (!its.length && !(t > 0)) { toast('Agregá lo que entró o el total.', 'mal'); return false }
      if (its.some((i) => !(i.costo > 0)) && !(await confirmar('Hay algo sin costo', 'Sin el costo no se puede calcular la ganancia.', 'Guardar igual'))) return false
      const id = uuid(); const f = fecha.value || hoyISO(); const aCuenta = pago.valor() === 'cuenta'
      const fichas = [{ id, tipo: 'compra', proveedorId: provId, fecha: f, factura: factura.value.trim(), items: its, total: t, vence: aCuenta ? vence.value || null : null }]
      for (const i of its) {
        fichas.push({ tipo: 'movstock', productoId: i.productoId, cantidad: i.cantidad, motivo: 'compra', compraId: id, fecha: f })
        const p = Datos.get(i.productoId)
        if (actualizar.input.checked && p && i.costo > 0 && i.costo !== p.costo) { const x = Object.assign({}, p, { costo: i.costo }); if (x.precioFijo) { const pc = Calculo.porcentajeDesdePrecio(x.costo, x.precio); if (pc != null) x.porcentaje = pc } fichas.push(x) }
      }
      if (!aCuenta && t > 0) fichas.push({ tipo: 'gasto', categoria: 'Proveedores', concepto: 'Compra a ' + nombreProveedor(provId), monto: t, medio: pago.valor(), fecha: f, proveedorId: provId, pagoProveedor: true, compraId: id })
      Datos.guardarVarias(fichas)
      h.cerrar(); toast('Compra guardada: ' + (its.length ? 'ya está en el stock' : 'anotada'), 'ok')
    }) }, 'Guardar')]
  })
}
function verCompra (id) {
  const c = Datos.get(id)
  if (!c) return
  const f = Datos.cuentaProv(c.proveedorId).filas.find((x) => x.id === id); const saldo = f ? f.saldo : 0
  const h = hoja({
    titulo: 'Compra del ' + fechaCorta(c.fecha), foco: false,
    cuerpo: [c.anulada ? el('div', { clase: 'aviso mal' }, el('b', {}, 'Anulada')) : null, el('p', { clase: 'tenue' }, nombreProveedor(c.proveedorId) + (c.factura ? ' · Factura ' + c.factura : '')),
      (c.items || []).length ? el('div', { clase: 'tarjeta', estilo: { padding: '4px 14px' } }, c.items.map((i) => el('div', { clase: 'fila' }, el('div', { clase: 'izq' }, el('b', {}, i.nombre), el('div', { clase: 'sub num' }, fmtCant(i.cantidad) + ' × ' + plata(i.costo))), el('div', { clase: 'der num' }, plata(i.cantidad * i.costo))))) : null,
      el('div', { clase: 'totales' }, fila('Total', plata(c.total), 'total'), f && saldo > 0 ? fila(Calculo.estadoVence(c.vence).texto, plata(saldo), 'ambar') : c.anulada ? null : fila('Estado', 'Pagada', 'verde')),
      c.anulada ? null : el('div', { clase: 'acciones-trabajo' }, saldo > 0 ? el('button', { clase: 'btn primario', onclick: () => { h.cerrar(); pagarProveedor({ proveedorId: c.proveedorId, compraId: id }) } }, icono('plata'), 'Pagarla') : null,
        el('button', { clase: 'btn peligro', onclick: async () => {
          const pagos = Datos.lista('gasto').filter((g) => g.compraId === id)
          if (!(await confirmar('Anular compra', 'La mercadería sale del stock.' + (pagos.length ? ' Lo que ya pagaste queda a tu favor con el proveedor.' : ''), 'Anular', true))) return
          Datos.guardarVarias([Object.assign({}, c, { anulada: true }), ...Datos.lista('movstock').filter((m) => m.compraId === id).map((m) => Object.assign({}, m, { borrado: true }))])
          h.cerrar(); toast('Compra anulada', 'ok')
        } }, icono('cerrar'), 'Anular'))]
  })
}

// Pagarle a un proveedor: en efectivo, transferencia, o con un cheque de un cliente.
function pagarProveedor (op) {
  op = op || {}
  if (!op.proveedorId) return elegirProveedor((p) => pagarProveedor(Object.assign({}, op, { proveedorId: p.id })))
  const p = Datos.get(op.proveedorId); const k = Datos.cuentaProv(p.id); const hoy = hoyISO()
  const deuda = op.compraId ? k.deudas.find((d) => d.id === op.compraId) : null
  const debe = deuda ? deuda.saldo : k.debe
  const cartera = Datos.lista('pago').filter((x) => x.medio === 'cheque' && x.cheque && x.cheque.estado === 'cartera').sort((a, b) => a.cheque.fechaCobro.localeCompare(b.cheque.fechaCobro))
  const chOp = cartera.find((x) => x.id === op.chequeId)
  const monto = entradaPlata(chOp ? chOp.monto : debe || '', { clase: 'num plata-grande' })
  const cheques = selector([{ valor: '', texto: 'Elegir cheque…' }, ...cartera.map((x) => ({ valor: x.id, texto: plata(x.monto) + ' · ' + (x.cheque.banco || 'Cheque') + ' ' + (x.cheque.numero || '') + ' · ' + fechaCorta(x.cheque.fechaCobro) }))], chOp ? chOp.id : '')
  cheques.addEventListener('change', () => { const x = Datos.get(cheques.value); if (x) monto.value = formatoEntrada(x.monto) })
  const zona = el('div', {})
  const cambiar = (m) => { poner(zona, m === 'cheque' ? campo('Cheque', cheques) : null); monto.readOnly = m === 'cheque' }
  const medio = botonesElegir([{ valor: 'efectivo', texto: 'Efectivo' }, { valor: 'transferencia', texto: 'Transferencia' }, cartera.length ? { valor: 'cheque', texto: 'Cheque de un cliente' } : null].filter(Boolean), chOp ? 'cheque' : 'transferencia', cambiar)
  cambiar(medio.valor())
  const fecha = entradaFecha(hoy, { max: hoy }); const nota = entrada('')
  const h = hoja({
    titulo: 'Pagarle a ' + p.nombre, foco: false,
    cuerpo: [el('div', { clase: 'aviso info' }, el('b', {}, debe > 0 ? 'Le debés ' + plata(debe) : 'No le debés nada'), debe > 0 && !deuda ? 'El pago cancela lo más viejo primero.' : ''), p.alias ? el('div', { clase: 'link-copiar', estilo: { marginBottom: '12px' } }, el('code', {}, p.alias), el('button', { clase: 'btn chico', onclick: () => copiarTexto(p.alias) }, 'Copiar')) : null,
      el('div', { clase: 'campo' }, 'Cómo', medio), zona, campo('Cuánto', monto), el('div', { clase: 'dos' }, campo('Fecha', fecha), campo('Nota', nota))],
    pie: [el('button', { clase: 'btn', onclick: () => h.cerrar() }, 'Cancelar'), el('button', { clase: 'btn primario', onclick: unaVez(() => {
      const ch = medio.valor() === 'cheque' ? Datos.get(cheques.value) : null
      if (medio.valor() === 'cheque' && !ch) { toast('Elegí el cheque.', 'mal'); return false }
      const m = Calculo.r2(ch ? ch.monto : monto.valor())
      if (!(m > 0)) { toast('Poné cuánto le pagás.', 'mal'); return false }
      const fichas = [{ tipo: 'gasto', categoria: 'Proveedores', concepto: nota.value.trim() || 'Pago a ' + p.nombre, monto: m, medio: medio.valor(), fecha: fecha.value || hoy, proveedorId: p.id, pagoProveedor: true, compraId: deuda ? deuda.id : null, chequeId: ch ? ch.id : null }]
      if (ch) fichas.push(Object.assign({}, ch, { cheque: Object.assign({}, ch.cheque, { estado: 'entregado' }) }))
      Datos.guardarVarias(fichas); h.cerrar(); toast('Pago anotado', 'ok')
    }) }, 'Pagar')]
  })
}
