'use strict'
// GASTOS: los del dia y los fijos de todos los meses (alquiler, luz, sueldos),
// que avisan solos hasta que se pagan.

function filaGasto (g) {
  return el('button', { clase: 'item', onclick: () => editarGasto(g) }, el('div', { clase: 'ico-lista gasto' }, icono(g.proveedorId ? 'camion' : 'gasto')),
    el('div', { clase: 'cuerpo' }, el('b', {}, g.concepto || g.categoria), el('span', { clase: 'sub' }, [fechaCorta(g.fecha), g.pagoProveedor ? 'Proveedor' : g.categoria, g.chequeId ? 'Cheque de cliente' : NOMBRE_MEDIO[g.medio]].filter(Boolean).join(' · '))),
    el('div', { clase: 'fin num' }, el('b', { clase: 'rojo' }, '-' + plata(g.monto))))
}

VISTAS.gastos = function (main) {
  const hoy = hoyISO(); const actual = hoy.slice(0, 7); const mes = APP.filtros.gastosMes || actual
  const gastos = Datos.lista('gasto'); const fijos = Datos.lista('fijo')
  const delMes = gastos.filter((g) => Calculo.diaDe(g.fecha).slice(0, 7) === mes).sort((a, b) => String(b.fecha).localeCompare(String(a.fecha)) || String(b.creado).localeCompare(String(a.creado)))
  const r = Calculo.resumen([], [], gastos, mes + '-01', Calculo.finDeMes(mes))
  const pend = Calculo.fijosPendientes(fijos, gastos, mes)
  const f = APP.filtros.gastos || 'negocio'
  const lista = delMes.filter((g) => f === 'proveedores' ? g.pagoProveedor : !g.pagoProveedor)
  const mover = (n) => { APP.filtros.gastosMes = Calculo.sumarMeses(mes, n); pintar() }
  const max = r.categorias[0] ? r.categorias[0].plata : 1
  poner(main, cabecera('Gastos', null, esDuenio() ? el('button', { clase: 'btn', onclick: verFijos }, icono('calendario'), 'Gastos fijos') : null, el('button', { clase: 'btn primario', onclick: () => editarGasto() }, icono('sumar'), 'Gasto')),
    navegar(nombreMes(mes), () => mover(-1), () => mover(1), mes < actual),
    pend.length ? el('div', { clase: 'tarjeta sin-relleno' }, el('h2', {}, 'Falta pagar este mes'), el('div', { clase: 'lista' }, pend.map((x) => { const e = Calculo.estadoVence(x.vence, hoy); return el('div', { clase: 'item' }, el('div', { clase: 'cuerpo' }, el('b', {}, x.fijo.nombre), el('span', { clase: 'sub ' + (e.clase === 'vencido' ? 'rojo' : e.clase === 'ok' ? '' : 'ambar') }, e.texto)), el('div', { clase: 'fin num' }, x.fijo.monto ? plata(x.fijo.monto) : ''), el('button', { clase: 'btn chico primario', onclick: () => editarGasto({ concepto: x.fijo.nombre, categoria: x.fijo.categoria, monto: x.fijo.monto, fijoId: x.fijo.id, periodo: mes, medio: 'transferencia' }) }, 'Pagar')) }))) : null,
    esDuenio() ? el('div', { clase: 'grilla', estilo: { marginBottom: '12px' } }, el('div', { clase: 'tarjeta' }, el('div', { clase: 'tarjeta-cab' }, el('h2', {}, 'Gastos del negocio'), el('b', { clase: 'num' }, plata(r.gastos))),
      r.categorias.length ? el('div', { clase: 'ranking' }, r.categorias.map((c) => el('div', { clase: 'rank' }, el('div', { clase: 'fila-r' }, el('span', { clase: 'n' }, c.nombre), el('span', { clase: 'num' }, plata(c.plata))), el('div', { clase: 'pista' }, el('i', { estilo: { width: Math.max(2, c.plata / max * 100) + '%' } }))))) : el('p', { clase: 'sub' }, 'Sin gastos este mes.'))) : null,
    filtros([{ id: 'negocio', texto: 'Del negocio' }, esDuenio() ? { id: 'proveedores', texto: 'Pagos a proveedores' } : null], f, (id) => { APP.filtros.gastos = id; pintar() }),
    lista.length ? listaLarga(lista, filaGasto) : vacio('No hay nada anotado este mes.', 'gasto'))
}

function editarGasto (base) {
  const conf = Datos.config()
  const g = Object.assign({ fecha: hoyISO(), medio: 'efectivo', categoria: conf.categorias[0] }, base || {})
  const nuevo = !g.id
  if (!nuevo && g.pagoProveedor) return verPagoProveedor(g)
  const monto = entradaPlata(g.monto || '', { clase: 'num plata-grande' })
  const concepto = entrada(g.concepto, { placeholder: 'Ej.: nafta, parches, boleta de luz' })
  const categoria = selector([...new Set(conf.categorias.concat(g.categoria || []))], g.categoria)
  const fecha = entradaFecha(g.fecha, { max: hoyISO() })
  const medio = botonesElegir([{ valor: 'efectivo', texto: 'Efectivo' }, { valor: 'transferencia', texto: 'Transferencia' }, { valor: 'debito', texto: 'Débito' }, { valor: 'credito', texto: 'Crédito' }], g.medio)
  const h = hoja({
    titulo: nuevo ? 'Gasto' : 'Editar gasto',
    cuerpo: [campo('Cuánto', monto), campo('En qué', concepto), el('div', { clase: 'dos' }, campo('Categoría', categoria), campo('Fecha', fecha)), el('div', { clase: 'campo' }, 'Cómo se pagó', medio, el('span', { clase: 'ayuda' }, 'En efectivo sale de la caja.')),
      nuevo ? el('p', { clase: 'sub' }, '¿Es mercadería para vender? Cargala en Proveedores como compra, así suma al stock.') : el('button', { clase: 'btn peligro chico', onclick: async () => { if (await confirmar('Borrar gasto', '¿Borrarlo?', 'Borrar', true)) { Datos.borrar(g.id); h.cerrar() } } }, icono('basura'), 'Borrar gasto')],
    pie: [el('button', { clase: 'btn', onclick: () => h.cerrar() }, 'Cancelar'), el('button', { clase: 'btn primario', onclick: unaVez(() => {
      const m = Calculo.r2(monto.valor())
      if (!(m > 0)) { toast('Poné cuánto fue.', 'mal'); return false }
      Datos.guardar(Object.assign({}, g, { tipo: 'gasto', monto: m, concepto: concepto.value.trim(), categoria: categoria.value, fecha: fecha.value || hoyISO(), medio: medio.valor() }))
      h.cerrar(); toast('Gasto anotado', 'ok')
    }) }, 'Guardar')]
  })
}
function verPagoProveedor (g) {
  const h = hoja({
    titulo: 'Pago a proveedor', foco: false,
    cuerpo: [el('div', { clase: 'contador' }, el('div', { clase: 'v' }, plata(g.monto))), el('div', { clase: 'totales' }, fila('Proveedor', nombreProveedor(g.proveedorId)), fila('Fecha', fechaCorta(g.fecha)), fila('Forma', g.chequeId ? 'Cheque de un cliente' : NOMBRE_MEDIO[g.medio]), g.concepto ? fila('Detalle', g.concepto) : null)],
    pie: [esDuenio() ? el('button', { clase: 'btn peligro', onclick: async () => {
      if (!(await confirmar('Borrar pago', 'La deuda con ' + nombreProveedor(g.proveedorId) + ' vuelve a subir.' + (g.chequeId ? ' El cheque vuelve a tus manos.' : ''), 'Borrar', true))) return
      const ch = g.chequeId && Datos.get(g.chequeId)
      Datos.guardarVarias([Object.assign({}, g, { borrado: true }), ...(ch && ch.cheque.estado === 'entregado' ? [Object.assign({}, ch, { cheque: Object.assign({}, ch.cheque, { estado: 'cartera' }) })] : [])])
      h.cerrar()
    } }, icono('basura'), 'Borrar') : null, el('button', { clase: 'btn primario', onclick: () => h.cerrar() }, 'Listo')].filter(Boolean)
  })
}

function verFijos () {
  const cuerpo = el('div', {})
  const h = hoja({ titulo: 'Gastos fijos', cuerpo, foco: false })
  h.ver = () => {
    const l = Datos.lista('fijo').sort((a, b) => a.dia - b.dia)
    poner(cuerpo, el('p', { clase: 'tenue' }, 'Los de todos los meses. Avisan en Inicio hasta que los marcás como pagados.'),
      l.length ? el('div', { clase: 'tarjeta sin-relleno lista' }, l.map((f) => el('button', { clase: 'item', onclick: () => editarFijo(f) }, el('div', { clase: 'cuerpo' }, el('b', {}, f.nombre), el('span', { clase: 'sub' }, 'Todos los ' + f.dia + ' · ' + f.categoria)), el('div', { clase: 'fin num' }, f.monto ? plata(f.monto) : '')))) : null,
      l.length ? fila('Total por mes', plata(l.reduce((s, f) => s + (Number(f.monto) || 0), 0)), 'total') : null,
      el('button', { clase: 'btn ancho primario', onclick: () => editarFijo() }, icono('sumar'), 'Agregar gasto fijo'))
  }
  h.ver()
}
function editarFijo (base) {
  const f = Object.assign({ dia: 10, categoria: 'Alquiler' }, base || {}); const conf = Datos.config()
  const nombre = entrada(f.nombre, { placeholder: 'Ej.: Alquiler del local' }); const monto = entradaPlata(f.monto || ''); const dia = entrada(f.dia, { inputmode: 'numeric', clase: 'num' }); const cat = selector([...new Set(conf.categorias.concat(f.categoria))], f.categoria)
  const h = hoja({
    titulo: f.id ? 'Gasto fijo' : 'Gasto fijo nuevo',
    cuerpo: [campo('Nombre', nombre), el('div', { clase: 'tres' }, campo('Monto aproximado', monto), campo('Día que vence', dia), campo('Categoría', cat)), f.id ? el('button', { clase: 'btn peligro chico', onclick: async () => { if (await confirmar('Sacar gasto fijo', 'No avisa más. Lo ya pagado queda.', 'Sacar', true)) { Datos.borrar(f.id); h.cerrar() } } }, icono('basura'), 'Sacar') : null],
    pie: [el('button', { clase: 'btn', onclick: () => h.cerrar() }, 'Cancelar'), el('button', { clase: 'btn primario', onclick: unaVez(() => {
      const d = Math.round(aNumero(dia.value))
      if (!nombre.value.trim() || !(d >= 1 && d <= 31)) { toast('Poné el nombre y un día del 1 al 31.', 'mal'); return false }
      Datos.guardar(Object.assign({}, f, { tipo: 'fijo', nombre: nombre.value.trim(), monto: Calculo.r2(monto.valor() || 0), dia: d, categoria: cat.value })); h.cerrar()
    }) }, 'Guardar')]
  })
}
