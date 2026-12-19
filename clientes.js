'use strict'
// CLIENTES: datos, vehiculos (patente, medida de cubierta, km), todo lo que
// compraron y su cuenta corriente.

const TIPOS_CLIENTE = ['Particular', 'Empresa', 'Transporte / flota', 'Taller', 'Gomería / revendedor', 'Campo', 'Otro']
const nombreCliente = (id) => { const c = Datos.fichas.get(id); return c ? c.nombre : 'Cliente' }
const textoVehiculo = (v) => [[v.marca, v.modelo].filter(Boolean).join(' '), v.patente].filter(Boolean).join(' · ') || 'Vehículo'
const normalizarPatente = (t) => String(t || '').toUpperCase().replace(/[^A-Z0-9]/g, '')
function textoCliente (c) {
  return [c.nombre, c.telefono, Calculo.digitos(c.telefono), c.documento, c.email, c.direccion, c.localidad, c.contacto, (c.vehiculos || []).map((v) => [v.marca, v.modelo, v.patente].join(' ')).join(' ')].join(' ')
}
function filaCliente (c, fn) {
  const k = Datos.cuenta(c.id); const hoy = hoyISO()
  const vencido = k.deudas.some((d) => d.vence && d.vence < hoy)
  return el('button', { clase: 'item', onclick: fn || (() => verCliente(c.id)) },
    el('div', { clase: 'cuerpo' }, el('b', {}, c.nombre), el('span', { clase: 'sub' }, [(c.vehiculos || []).map((v) => v.patente).filter(Boolean).join(', '), c.telefono].filter(Boolean).join(' · ') || c.clase || '')),
    k.debe > 0 || k.aFavor > 0 ? el('div', { clase: 'fin pila' }, el('b', { clase: 'num ' + (k.debe > 0 ? (vencido ? 'rojo' : '') : 'verde') }, plata(k.debe || k.aFavor)), el('span', { clase: 'sub' }, k.debe > 0 ? (vencido ? 'vencido' : 'debe') : 'a favor')) : icono('flecha', 'tenue'))
}

VISTAS.clientes = function (main) {
  const todos = Datos.lista('cliente').sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'))
  const zona = el('div', {})
  const mostrar = (q) => {
    const l = q ? todos.filter((c) => coincide(textoCliente(c), q) || coincide(textoCliente(c), normalizarPatente(q) || q)) : todos
    poner(zona, l.length ? listaLarga(l, (c) => filaCliente(c)) : vacio(q ? 'No hay ningún cliente con "' + q + '".' : 'Todavía no hay clientes.', 'cliente', el('button', { clase: 'btn primario', onclick: () => editarCliente(q ? { nombre: q } : null, (c) => verCliente(c.id)) }, icono('sumar'), 'Nuevo cliente')))
  }
  poner(main, cabecera('Clientes', cuantos(todos.length, 'cliente', 'clientes'), el('button', { clase: 'btn primario', onclick: () => editarCliente(null, (c) => verCliente(c.id)) }, icono('sumar'), 'Cliente')),
    buscador('Nombre, patente, teléfono…', 'clientes', mostrar), zona)
  mostrar((APP.textos.clientes || '').trim())
}

// Elegir un cliente para algo. opciones.ninguno: texto del boton para no elegir a nadie.
function elegirCliente (alElegir, opciones) {
  opciones = opciones || {}
  let elegido = false
  const i = el('input', { type: 'search', placeholder: 'Nombre, patente, teléfono…', autocomplete: 'off' })
  const zona = el('div', {})
  const listo = (c) => { elegido = true; h.cerrar(); alElegir(c) }
  const ver = () => {
    const q = i.value.trim()
    const l = Datos.lista('cliente').filter((c) => !q || coincide(textoCliente(c), q) || coincide(textoCliente(c), normalizarPatente(q) || q)).sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'))
    poner(zona, el('button', { clase: 'btn ancho suave', estilo: { marginBottom: '10px' }, onclick: () => { editarCliente(q ? (/\d{3}/.test(q) && normalizarPatente(q).length <= 7 && /[a-z]/i.test(q) ? { vehiculos: [{ id: uuid(), patente: normalizarPatente(q) }] } : { nombre: q }) : null, listo) } }, icono('sumar'), q ? 'Cliente nuevo: "' + q + '"' : 'Cliente nuevo'),
      opciones.ninguno && !q ? el('button', { clase: 'btn ancho', estilo: { marginBottom: '10px' }, onclick: () => listo(null) }, opciones.ninguno) : null,
      l.length ? listaLarga(l, (c) => filaCliente(c, () => listo(c)), 40) : null)
  }
  i.addEventListener('input', ver)
  const h = hoja({ titulo: 'Elegir cliente', completa: true, cuerpo: [el('div', { clase: 'buscador' }, icono('buscar'), i), zona], alCerrar: () => { if (!elegido && opciones.alCancelar) opciones.alCancelar() } })
  ver()
}
function elegirVehiculo (c, alElegir) {
  const h = hoja({
    titulo: 'Vehículo de ' + primerNombre(c.nombre),
    cuerpo: [eleccion([...(c.vehiculos || []).map((v) => ({ v, nombre: textoVehiculo(v), sub: v.medida, icono: 'auto' })), { v: null, nombre: 'Ninguno' }], (x) => { h.cerrar(); alElegir(x.v) }),
      el('button', { clase: 'btn ancho', onclick: () => { h.cerrar(); editarVehiculo(Datos.get(c.id), null, alElegir) } }, icono('sumar'), 'Agregar vehículo')]
  })
}

function editarCliente (base, alGuardar) {
  const nuevo = !(base && base.id)
  const c = Object.assign({ clase: 'Particular', vehiculos: [] }, base || {})
  const conf = Datos.config()
  const f = { nombre: entrada(c.nombre), telefono: entrada(c.telefono, { type: 'tel', placeholder: 'Con código de área' }), documento: entrada(c.documento), email: entrada(c.email, { type: 'email' }), direccion: entrada(c.direccion), localidad: entrada(c.localidad), contacto: entrada(c.contacto), nota: entrada(c.nota) }
  const clase = selector(TIPOS_CLIENTE, c.clase)
  const limite = entradaPlata(c.limite || '', { placeholder: conf.limiteCuenta ? formatoEntrada(conf.limiteCuenta) : 'Sin límite' })
  const dias = entrada(c.dias || '', { inputmode: 'numeric', clase: 'num', placeholder: String(conf.diasCuenta) })
  const sinCuenta = casilla('No fiarle más (cuenta corriente cortada)', !!c.sinCuenta)
  const v0 = nuevo ? (c.vehiculos[0] || {}) : null
  const patente = entrada(v0 ? v0.patente : '', { placeholder: 'AB123CD', autocapitalize: 'characters' }); const auto = entrada('', { placeholder: 'Ej.: VW Gol 2015' })
  const h = hoja({
    titulo: nuevo ? 'Cliente nuevo' : 'Editar cliente',
    cuerpo: [campo('Nombre o razón social', f.nombre), el('div', { clase: 'dos' }, campo('Celular', f.telefono), campo('Tipo', clase)),
      nuevo ? el('div', { clase: 'dos' }, campo('Patente', patente), campo('Vehículo', auto)) : null,
      el('details', { clase: 'detalles', open: nuevo ? null : true }, el('summary', {}, 'Más datos y cuenta corriente'),
        el('div', { clase: 'dos' }, campo('DNI / CUIT', f.documento), campo('Contacto', f.contacto)), el('div', { clase: 'dos' }, campo('Dirección', f.direccion), campo('Localidad', f.localidad)), campo('Email', f.email),
        el('div', { clase: 'dos' }, campo('Límite de cuenta corriente', limite), campo('Paga a los (días)', dias)), sinCuenta, campo('Nota', f.nota)),
      nuevo ? null : el('button', { clase: 'btn peligro chico', onclick: async () => {
        const k = Datos.cuenta(c.id)
        if (k.debe > 0 || k.aFavor > 0) { toast('No se puede borrar: ' + saldoTexto(c.id).toLowerCase() + '.', 'mal', 5); return }
        if (await confirmar('Borrar cliente', 'Sus ventas quedan guardadas.', 'Borrar', true)) { Datos.borrar(c.id); cerrarHojas() }
      } }, icono('basura'), 'Borrar cliente')],
    pie: [el('button', { clase: 'btn', onclick: () => h.cerrar() }, 'Cancelar'), el('button', { clase: 'btn primario', onclick: unaVez(async () => {
      const x = Object.assign({}, c, { tipo: 'cliente', clase: clase.value, limite: Math.max(0, limite.valor() || 0), dias: Math.max(0, aNumero(dias.value) || 0), sinCuenta: sinCuenta.input.checked })
      for (const k in f) x[k] = f[k].value.trim()
      if (!x.nombre) { toast('Poné el nombre.', 'mal'); return false }
      if (nuevo) {
        const pat = normalizarPatente(patente.value)
        x.vehiculos = pat || auto.value.trim() ? [{ id: uuid(), patente: pat, marca: '', modelo: auto.value.trim(), medida: '' }] : []
        const tel = Calculo.telefonoWA(x.telefono)
        const ya = Datos.lista('cliente').find((y) => Calculo.sinTildes(y.nombre) === Calculo.sinTildes(x.nombre) || (tel && Calculo.telefonoWA(y.telefono) === tel) || (pat && (y.vehiculos || []).some((v) => v.patente === pat)))
        if (ya && !(await confirmar('Puede que ya esté', 'Ya hay un cliente parecido: ' + ya.nombre + (ya.telefono ? ' (' + ya.telefono + ')' : '') + '. ¿Crear otro igual?', 'Crear otro'))) return false
      }
      const g = Datos.guardar(x)
      h.cerrar(); toast('Cliente guardado', 'ok')
      if (alGuardar) alGuardar(g)
    }) }, 'Guardar')]
  })
}

function editarVehiculo (c, base, alGuardar) {
  const v = Object.assign({ id: uuid() }, base || {})
  const f = { patente: entrada(v.patente, { placeholder: 'AB123CD', autocapitalize: 'characters' }), marca: entrada(v.marca), modelo: entrada(v.modelo, { placeholder: 'Ej.: Gol Trend 2015' }), medida: entrada(v.medida, { placeholder: '175/65 R14', list: 'lis-med-veh', clase: 'medida-entrada' }), nota: entrada(v.nota) }
  const h = hoja({
    titulo: base ? 'Vehículo' : 'Agregar vehículo',
    cuerpo: [campo('Patente', f.patente), el('div', { clase: 'dos' }, campo('Marca', f.marca), campo('Modelo y año', f.modelo)), campo('Medida de cubierta', f.medida, 'Para saber enseguida qué le va'), campo('Nota', f.nota), listaSugerida('lis-med-veh', MEDIDAS_COMUNES),
      base ? el('button', { clase: 'btn peligro chico', onclick: async () => { if (await confirmar('Sacar vehículo', '¿Sacar ' + textoVehiculo(v) + '?', 'Sacar', true)) { Datos.guardar(Object.assign({}, c, { vehiculos: c.vehiculos.filter((x) => x.id !== v.id) })); h.cerrar(); if (alGuardar) alGuardar(null) } } }, icono('basura'), 'Sacar') : null],
    pie: [el('button', { clase: 'btn', onclick: () => h.cerrar() }, 'Cancelar'), el('button', { clase: 'btn primario', onclick: () => {
      const x = Object.assign({}, v, { patente: normalizarPatente(f.patente.value), marca: f.marca.value.trim(), modelo: f.modelo.value.trim(), medida: Calculo.normalizarMedida(f.medida.value), nota: f.nota.value.trim() })
      if (!x.patente && !x.marca && !x.modelo) { toast('Poné la patente o el modelo.', 'mal'); return }
      const vs = (c.vehiculos || []).filter((y) => y.id !== x.id).concat(x)
      Datos.guardar(Object.assign({}, c, { vehiculos: vs }))
      h.cerrar(); if (alGuardar) alGuardar(x)
    } }, 'Guardar')]
  })
}

function verCliente (id) {
  const cuerpo = el('div', {})
  const c0 = Datos.get(id)
  if (!c0) return
  const h = hoja({ titulo: c0.nombre, cuerpo, completa: true, foco: false })
  const ver = () => {
    const c = Datos.get(id)
    if (!c) return h.cerrar()
    const k = Datos.cuenta(id); const hoy = hoyISO()
    const ventas = Datos.lista('venta').filter((v) => v.clienteId === id)
    const pagos = Datos.lista('pago').filter((p) => p.clienteId === id)
    const vencido = k.deudas.filter((d) => d.vence && d.vence < hoy).reduce((s, d) => s + d.saldo, 0)
    const limite = Number(c.limite) || Number(Datos.config().limiteCuenta) || 0
    const compras = ventas.filter(Calculo.esVenta)
    const movs = Calculo.movimientosCuenta(ventas, pagos).reverse()
    const presup = ventas.filter((v) => v.clase === 'presupuesto' && !v.ventaId).sort((a, b) => b.numero - a.numero)
    poner(cuerpo,
      el('div', { clase: 'dato-grande' }, el('div', {}, el('div', { clase: 'r' }, k.aFavor > 0 && !k.debe ? 'A favor' : 'Debe'), el('div', { clase: 'v ' + (k.debe > 0 ? 'rojo' : 'verde') }, plata(k.debe || k.aFavor))),
        el('div', {}, el('div', { clase: 'r' }, 'Vencido'), el('div', { clase: 'v' + (vencido ? ' rojo' : '') }, plata(vencido))),
        el('div', {}, el('div', { clase: 'r' }, limite ? 'Le queda de límite' : 'Compró en total'), el('div', { clase: 'v' }, plata(limite ? Math.max(0, limite - k.saldo) : compras.reduce((s, v) => s + Calculo.totalesVenta(v).total, 0))))),
      c.sinCuenta ? el('div', { clase: 'aviso mal' }, 'Cuenta corriente cortada: no fiarle.') : null,
      c.nota ? el('div', { clase: 'aviso' }, c.nota) : null,
      el('div', { clase: 'acciones-trabajo' },
        el('button', { clase: 'btn primario', onclick: () => registrarPago({ clienteId: id }, ver) }, icono('plata'), 'Cobrar'),
        el('button', { clase: 'btn', onclick: () => { cerrarHojas(); const car = Carrito.leer(); car.clienteId = id; const vs = c.vehiculos || []; car.vehiculoId = vs.length === 1 ? vs[0].id : null; Carrito.guardar(); irA('vender') } }, icono('vender'), 'Venderle'),
        c.telefono ? el('a', { clase: 'btn', href: linkTelefono(c.telefono) }, icono('telefono'), 'Llamar') : null,
        el('button', { clase: 'btn', onclick: () => k.debe > 0 ? reclamar(c) : abrirWhatsApp(c.telefono, 'Hola ' + primerNombre(c.nombre) + '! ') }, icono('whatsapp'), k.debe > 0 ? 'Recordarle' : 'WhatsApp'),
        el('button', { clase: 'btn', onclick: () => pdfCuenta(c) }, icono('pdf'), 'Resumen de cuenta'),
        el('button', { clase: 'btn', onclick: () => anotarDeuda(c, ver) }, icono('sumar'), 'Anotar deuda'),
        el('button', { clase: 'btn', onclick: () => editarCliente(c, ver) }, icono('editar'), 'Editar')),
      el('div', { clase: 'tarjeta-cab' }, el('h3', { estilo: { margin: '8px 0' } }, 'Vehículos'), el('button', { clase: 'btn chico', onclick: () => editarVehiculo(c, null, ver) }, icono('sumar'), 'Agregar')),
      (c.vehiculos || []).length ? el('div', { clase: 'tarjeta sin-relleno lista' }, c.vehiculos.map((v) => {
        const ult = compras.filter((x) => x.vehiculoId === v.id).sort((a, b) => String(b.fecha).localeCompare(String(a.fecha)))[0]
        return el('button', { clase: 'item', onclick: () => editarVehiculo(c, v, ver) }, el('div', { clase: 'ico-lista' }, icono('auto')), el('div', { clase: 'cuerpo' }, el('b', {}, textoVehiculo(v)), el('span', { clase: 'sub' }, [v.medida, ult ? 'Última vez ' + fechaCorta(ult.fecha) + (ult.km ? ' con ' + fmtCant(ult.km) + ' km' : '') : null].filter(Boolean).join(' · ') || 'Sin medida')), icono('flecha', 'tenue'))
      })) : el('p', { clase: 'sub' }, 'Sin vehículos cargados.'),
      k.deudas.length ? [el('h3', {}, 'Lo que debe'), el('div', { clase: 'tarjeta sin-relleno lista' }, k.deudas.map((d) => { const e = Calculo.estadoVence(d.vence, hoy); return el('button', { clase: 'item', onclick: () => verVenta(d.id) }, el('div', { clase: 'cuerpo' }, el('b', {}, d.venta.clase === 'cargo' ? (d.venta.nota || 'Deuda anotada') : 'N° ' + d.venta.numero + ' · ' + resumenItems(d.venta)), el('span', { clase: 'sub ' + (e.clase === 'vencido' ? 'rojo' : e.clase === 'ok' || e.clase === 'sin' ? '' : 'ambar') }, fechaCorta(d.venta.fecha) + ' · ' + e.texto)), el('div', { clase: 'fin num' }, el('b', {}, plata(d.saldo)), d.pagado ? el('span', { clase: 'sub' }, 'de ' + plata(d.total)) : null)) }))] : null,
      presup.length ? [el('h3', {}, 'Presupuestos'), el('div', { clase: 'tarjeta sin-relleno lista' }, presup.slice(0, 5).map((v) => filaVenta(v)))] : null,
      el('h3', {}, 'Movimientos'),
      movs.length ? listaLarga(movs, (m) => m.venta
        ? el('button', { clase: 'item', onclick: () => verVenta(m.venta.id) }, el('div', { clase: 'cuerpo' }, el('b', {}, m.venta.clase === 'cargo' ? (m.venta.nota || 'Deuda anotada') : resumenItems(m.venta)), el('span', { clase: 'sub' }, fechaCorta(m.fecha) + (m.venta.clase === 'cargo' ? '' : ' · Venta N° ' + m.venta.numero))), el('div', { clase: 'fin num' }, el('b', {}, plata(m.debe)), el('span', { clase: 'sub' }, 'saldo ' + plata(m.saldo))))
        : el('button', { clase: 'item', onclick: () => verPago(m.pago, ver) }, el('div', { clase: 'cuerpo' }, el('b', { clase: 'verde' }, m.haber < 0 ? 'Devolución' : 'Pago · ' + NOMBRE_MEDIO[m.pago.medio]), el('span', { clase: 'sub' }, fechaCorta(m.fecha))), el('div', { clase: 'fin num' }, el('b', { clase: 'verde' }, plata(-m.haber)), el('span', { clase: 'sub' }, 'saldo ' + plata(m.saldo)))), 30) : el('p', { clase: 'sub' }, 'Todavía no compró nada.'))
  }
  h.ver = ver
  ver()
}
