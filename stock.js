'use strict'
// CUBIERTAS, SERVICIOS Y STOCK
//
// Un producto es una cubierta (medida + marca + modelo), un servicio (colocacion,
// balanceo...: no lleva stock) o cualquier otra cosa. La cantidad no se escribe:
// sale de las compras y ajustes (fichas 'movstock') menos lo vendido.

const nombreP = (p) => Calculo.nombreProducto(p)
const precioP = (p) => Calculo.precioProducto(p, Datos.config().redondeo)
const faltaReponer = (p, st) => p.activo !== false && p.clase !== 'servicio' && Number(p.minimo) > 0 && Calculo.estadoStock(st.get(p.id) || 0, p.minimo) !== 'ok'

function chipStock (p, st) {
  if (p.clase === 'servicio') return null
  const n = st.get(p.id) || 0
  const e = Calculo.estadoStock(n, p.minimo)
  return chip(n < 0 ? fmtCant(n) : n === 0 ? 'Sin stock' : 'Hay ' + fmtCant(n), e === 'falta' ? 'mal' : e === 'bajo' ? 'alerta' : 'ok')
}
function filaProducto (p, st, conf, fn) {
  const cub = p.clase === 'cubierta'
  return el('button', { clase: 'item producto' + (p.activo === false ? ' inactivo' : ''), onclick: fn || (() => verProducto(p.id)) },
    cub ? null : el('div', { clase: 'ico-lista' }, icono(claseDe(p.clase).icono)),
    el('div', { clase: 'cuerpo' },
      cub ? el('b', { clase: 'medida' }, p.medida || 'Sin medida', p.indice ? el('i', {}, p.indice) : null) : el('b', {}, nombreP(p)),
      el('span', { clase: 'sub' }, cub ? [p.marca, p.modelo, p.condicion !== 'Nueva' ? p.condicion : null, p.ubicacion].filter(Boolean).join(' · ') : [claseDe(p.clase).uno, p.codigo, p.ubicacion].filter(Boolean).join(' · '))),
    el('div', { clase: 'fin pila' }, el('b', { clase: 'num' }, plata(Calculo.precioProducto(p, conf.redondeo))), chipStock(p, st)))
}
const ordenProductos = (a, b) => CLASES.findIndex((c) => c.id === a.clase) - CLASES.findIndex((c) => c.id === b.clase) ||
  (Number(Calculo.rodado(a.medida)) || 99) - (Number(Calculo.rodado(b.medida)) || 99) || nombreP(a).localeCompare(nombreP(b), 'es', { numeric: true })

VISTAS.stock = function (main) {
  const f = Object.assign({ clase: 'todo', rodado: '' }, APP.filtros.stock)
  const conf = Datos.config(); const st = Datos.stock()
  const todos = Datos.lista('producto')
  const activos = todos.filter((p) => p.activo !== false)
  const pone = (x) => { APP.filtros.stock = Object.assign({}, f, x); pintar() }
  const reponer = activos.filter((p) => faltaReponer(p, st))
  const base = (f.clase === 'reponer' ? reponer : f.clase === 'inactivos' ? todos.filter((p) => p.activo === false) : f.clase === 'todo' ? activos : activos.filter((p) => p.clase === f.clase)).sort(ordenProductos)
  const rodados = f.clase === 'cubierta' ? [...new Set(base.map((p) => Calculo.rodado(p.medida)).filter(Boolean))].sort((a, b) => a - b) : []
  const deRodado = f.rodado && rodados.includes(f.rodado) ? base.filter((p) => Calculo.rodado(p.medida) === f.rodado) : base
  const zona = el('div', {})
  const mostrar = (q) => {
    const lista = q ? (f.clase === 'todo' ? activos : deRodado).filter((p) => Calculo.coincideProducto(p, q)).sort(ordenProductos) : deRodado
    const conStock = lista.filter((p) => p.clase === 'cubierta' && (st.get(p.id) || 0) > 0)
    poner(zona,
      q && conStock.length ? el('button', { clase: 'btn chico suave', estilo: { marginBottom: '10px' }, onclick: () => cotizar(conStock) }, icono('whatsapp'), 'Mandar estas opciones por WhatsApp') : null,
      lista.length ? listaLarga(lista, (p) => filaProducto(p, st, conf)) : vacio(q ? 'No hay nada con "' + q + '".' : f.clase === 'reponer' ? 'No falta reponer nada.' : 'Todavía no hay productos cargados.', 'cubierta', esDuenio() ? el('button', { clase: 'btn primario', onclick: () => editarProducto(q ? { clase: 'cubierta', medida: Calculo.normalizarMedida(q) } : null) }, icono('sumar'), 'Cargar producto') : null))
  }
  const cubiertas = activos.filter((p) => p.clase === 'cubierta').reduce((s, p) => s + Math.max(0, st.get(p.id) || 0), 0)
  const valor = activos.reduce((s, p) => s + (p.clase === 'servicio' ? 0 : Math.max(0, st.get(p.id) || 0) * (Number(p.costo) || 0)), 0)
  const caja = buscador('Medida (ej.: 1756514), marca, código…', 'stock', mostrar)
  poner(main,
    cabecera('Cubiertas y stock', cuantos(cubiertas, 'cubierta', 'cubiertas') + ' en el local' + (esDuenio() ? ' · mercadería por ' + plata(valor) + ' al costo' : ''),
      esDuenio() ? [el('button', { clase: 'btn', onclick: menuStock }, icono('mas'), 'Más'), el('button', { clase: 'btn primario', onclick: () => editarProducto() }, icono('sumar'), 'Producto')] : null),
    caja,
    filtros([{ id: 'todo', texto: 'Todo', n: activos.length }, reponer.length ? { id: 'reponer', texto: 'Para reponer', n: reponer.length } : null,
      ...CLASES.map((c) => { const n = activos.filter((p) => p.clase === c.id).length; return n ? { id: c.id, texto: c.varios, n } : null }),
      todos.length > activos.length ? { id: 'inactivos', texto: 'Dados de baja' } : null], f.clase, (id) => pone({ clase: id, rodado: '' })),
    rodados.length > 1 ? filtros([{ id: '', texto: 'Todos los rodados' }, ...rodados.map((r) => ({ id: r, texto: 'R' + r }))], f.rodado, (r) => pone({ rodado: r })) : null,
    zona)
  mostrar((APP.textos.stock || '').trim())
}

function menuStock () {
  const h = hoja({
    titulo: 'Stock',
    cuerpo: eleccion([
      { id: 'compra', nombre: 'Entró mercadería', sub: 'Una compra: suma al stock', icono: 'camion' },
      { id: 'precios', nombre: 'Subir o bajar precios', sub: 'Por porcentaje: todo, una marca o una categoría', icono: 'plata' },
      { id: 'importar', nombre: 'Cargar una lista', sub: 'Copiar y pegar desde Excel', icono: 'descargar' },
      { id: 'contar', nombre: 'Contar el stock', sub: 'Poner lo que hay de verdad, de a uno', icono: 'ok' }
    ], (x) => { h.cerrar(); ({ compra: () => editarCompra(), precios: cambiarPrecios, importar: importarLista, contar: contarStock })[x.id]() })
  })
}

// --- cotizar por WhatsApp -------------------------------------------------------------------------
function cotizar (productos, telefono) {
  const conf = Datos.config()
  let cant = 4; let cuotas = true
  const vista = areaTexto('', { rows: 11 })
  const armar = () => {
    vista.value = ['Hola! Te paso ' + (productos.length > 1 ? 'las opciones' : 'el precio') + ' de ' + conf.negocio + ':', '', ...productos.slice(0, 8).map((p) => {
      const t = precioP(p) * cant
      const plan = cuotas && conf.planes.filter((x) => x.cuotas > 1).slice(-1)[0]
      return '*' + nombreP(p) + '*\n' + (cant > 1 ? cant + ' cubiertas: ' : '') + plata(t) + ' contado' + (plan ? '\no ' + plan.cuotas + ' cuotas de ' + plata(Calculo.conPlan(t, plan).cuota) : '')
    })].join('\n').replace(/\n\*/g, '\n\n*').replace(/\n{3,}/g, '\n\n') + (conf.direccion ? '\n\nEstamos en ' + [conf.direccion, conf.localidad].filter(Boolean).join(', ') : '')
  }
  armar()
  const tel = entrada(telefono || '', { type: 'tel', placeholder: '351 5551234 (vacío: elegís el contacto)' })
  const h = hoja({
    titulo: 'Mandar precio', foco: false,
    cuerpo: [el('div', { clase: 'campo' }, 'Cuántas', botonesElegir([1, 2, 4].map((n) => ({ valor: n, texto: '× ' + n })), cant, (n) => { cant = n; armar() })), casilla('Incluir las cuotas', true, (v) => { cuotas = v; armar() }), campo('Mensaje', vista), campo('Celular', tel)],
    pie: [el('button', { clase: 'btn', onclick: () => copiarTexto(vista.value) }, icono('copiar'), 'Copiar'), el('button', { clase: 'btn primario', onclick: () => { abrirWhatsApp(tel.value, vista.value, !tel.value.trim()); h.cerrar() } }, icono('whatsapp'), 'WhatsApp')]
  })
}

// --- ver un producto ---------------------------------------------------------------------------------
function verProducto (id) {
  const p = Datos.get(id)
  if (!p) return
  const conf = Datos.config(); const st = Datos.stock(); const serv = p.clase === 'servicio'
  const precio = precioP(p)
  const cantidades = p.clase === 'cubierta' ? [1, 2, 4] : [1]
  const planes = [{ nombre: 'Contado', pct: 0, cuotas: 1 }, ...conf.planes]
  const iguales = p.clase === 'cubierta' && p.medida ? Datos.lista('producto').filter((x) => x.id !== p.id && x.activo !== false && x.clase === 'cubierta' && x.medida === p.medida).sort((a, b) => (st.get(b.id) || 0) - (st.get(a.id) || 0)).slice(0, 5) : []
  const h = hoja({
    titulo: nombreP(p) || claseDe(p.clase).uno, foco: false,
    cuerpo: [
      el('div', { clase: 'dato-grande' + (serv || !esDuenio() ? ' dos-datos' : '') },
        el('div', {}, el('div', { clase: 'r' }, 'Precio'), el('div', { clase: 'v' }, plata(precio))),
        serv ? null : el('div', {}, el('div', { clase: 'r' }, 'Stock'), el('div', { clase: 'v' }, fmtCant(st.get(p.id) || 0))),
        esDuenio() ? el('div', {}, el('div', { clase: 'r' }, 'Costo'), el('div', { clase: 'v' }, plata(p.costo))) : null),
      el('div', { clase: 'chips', estilo: { marginBottom: '12px' } }, [p.indice ? 'Índice ' + p.indice : null, p.uso, p.condicion, p.codigo ? 'Cód. ' + p.codigo : null, p.ubicacion ? 'Está en ' + p.ubicacion : null, !serv && Number(p.minimo) ? 'Mínimo ' + fmtCant(p.minimo) : null].filter(Boolean).map((t) => chip(t)), p.activo === false ? chip('Dado de baja', 'mal') : null),
      conf.planes.length && precio > 0 ? el('div', { clase: 'tarjeta scroll-x', estilo: { padding: '4px 6px' } }, el('table', { clase: 'tabla cuotas' },
        el('thead', {}, el('tr', {}, el('th', {}, 'Forma de pago'), cantidades.map((n) => el('th', { clase: 'num' }, '× ' + n)))),
        el('tbody', {}, planes.map((pl) => el('tr', {}, el('td', {}, pl.nombre), cantidades.map((n) => { const x = Calculo.conPlan(precio * n, pl); return el('td', { clase: 'num' }, plata(x.total), x.cuotas > 1 ? el('span', { clase: 'sub' }, x.cuotas + ' de ' + plata(x.cuota)) : null) })))))) : null,
      el('div', { clase: 'acciones-trabajo' },
        p.activo === false ? null : el('button', { clase: 'btn primario', onclick: () => { cerrarHojas(); agregarAlCarrito(p, p.clase === 'cubierta' ? 2 : 1); irA('vender') } }, icono('vender'), 'Vender'),
        el('button', { clase: 'btn', onclick: () => cotizar([p]) }, icono('whatsapp'), 'Mandar precio'),
        esDuenio() ? el('button', { clase: 'btn', onclick: () => { h.cerrar(); editarProducto(p) } }, icono('editar'), 'Editar') : null,
        esDuenio() && !serv ? el('button', { clase: 'btn', onclick: () => { h.cerrar(); ajustarStock(p) } }, icono('ok'), 'Corregir stock') : null,
        serv ? null : el('button', { clase: 'btn', onclick: () => historialProducto(p) }, icono('historial'), 'Movimientos')),
      p.nota ? el('div', { clase: 'aviso' }, p.nota) : null,
      iguales.length ? [el('h3', {}, 'Otras en la misma medida'), el('div', { clase: 'tarjeta sin-relleno lista' }, iguales.map((x) => filaProducto(x, st, conf, () => { h.cerrar(); verProducto(x.id) })))] : null]
  })
}

function historialProducto (p) {
  const movs = Datos.lista('movstock').filter((m) => m.productoId === p.id).map((m) => ({ fecha: m.fecha || m.creado, creado: m.creado, n: Number(m.cantidad) || 0, texto: m.motivo === 'compra' ? 'Compra' + (m.compraId && Datos.get(m.compraId) ? ' a ' + nombreProveedor(Datos.get(m.compraId).proveedorId) : '') : m.motivo === 'inicial' ? 'Stock inicial' : 'Corrección', nota: m.nota }))
  for (const v of Datos.lista('venta')) {
    if (!Calculo.esVenta(v)) continue
    const n = (v.items || []).filter((i) => i.productoId === p.id).reduce((s, i) => s + Number(i.cantidad), 0)
    if (n) movs.push({ fecha: v.fecha, creado: v.creado, n: -n, texto: 'Venta N° ' + v.numero, nota: v.clienteId ? nombreCliente(v.clienteId) : '', venta: v.id })
  }
  movs.sort((a, b) => Calculo.diaDe(a.fecha).localeCompare(Calculo.diaDe(b.fecha)) || String(a.creado).localeCompare(String(b.creado)))
  let s = 0
  for (const m of movs) { s = Calculo.r2(s + m.n); m.queda = s }
  hoja({ titulo: 'Movimientos', cuerpo: [el('p', { clase: 'tenue' }, nombreP(p)), movs.length ? listaLarga(movs.reverse(), (m) => el(m.venta ? 'button' : 'div', { clase: 'item', onclick: m.venta ? () => verVenta(m.venta) : null }, el('div', { clase: 'cuerpo' }, el('b', {}, m.texto), el('span', { clase: 'sub' }, [fechaCorta(m.fecha), m.nota].filter(Boolean).join(' · '))),
    el('div', { clase: 'fin num' }, el('b', { clase: m.n < 0 ? 'rojo' : 'verde' }, (m.n > 0 ? '+' : '') + fmtCant(m.n)), el('span', { clase: 'sub' }, 'quedan ' + fmtCant(m.queda))))) : vacio('Todavía no tiene movimientos.', 'historial')] })
}

// --- cargar o editar ------------------------------------------------------------------------------------
function listaSugerida (id, opciones) { return el('datalist', { id }, [...new Set(opciones)].filter(Boolean).map((o) => el('option', { value: o }))) }

function editarProducto (base, alGuardar) {
  const conf = Datos.config()
  const nuevo = !(base && base.id)
  const p = Object.assign({ clase: 'cubierta', condicion: 'Nueva', uso: 'Auto', porcentaje: conf.margen, minimo: conf.minimoCubiertas, precioFijo: false }, base || {})
  const productos = Datos.lista('producto')
  const f = {
    medida: entrada(p.medida, { placeholder: '175/65 R14', list: 'lis-medidas', clase: 'medida-entrada', autocapitalize: 'characters' }),
    marca: entrada(p.marca, { list: 'lis-marcas' }), modelo: entrada(p.modelo, { placeholder: 'Ej.: Prestiva' }), nombre: entrada(p.nombre, { placeholder: 'Ej.: Balanceo, válvula tubeless…' }),
    indice: entrada(p.indice, { placeholder: 'Ej.: 82T' }), codigo: entrada(p.codigo), ubicacion: entrada(p.ubicacion, { placeholder: 'Ej.: Estante 3' }),
    uso: selector(USOS, p.uso), condicion: selector(CONDICIONES, p.condicion),
    costo: entradaPlata(p.costo), porcentaje: entrada(p.porcentaje == null ? '' : formatoEntrada(p.porcentaje), { inputmode: 'decimal', clase: 'num' }), precio: entradaPlata(precioP(p) || ''),
    minimo: entrada(p.minimo || '', { inputmode: 'numeric', clase: 'num' }), inicial: entrada('', { inputmode: 'decimal', clase: 'num', placeholder: '0' }), nota: entrada(p.nota)
  }
  f.medida.addEventListener('blur', () => { f.medida.value = Calculo.normalizarMedida(f.medida.value) })
  let fijo = !!p.precioFijo
  // Costo y porcentaje arman el precio; si se escribe el precio a mano, queda fijo.
  const desdeCosto = () => {
    const c = f.costo.valor(); const pc = aNumero(f.porcentaje.value)
    if (c > 0 && Number.isFinite(pc)) { f.precio.value = formatoEntrada(Calculo.precioDesdeCosto(c, pc, conf.redondeo)); fijo = false }
    cuenta()
  }
  const pie = el('p', { clase: 'sub', estilo: { marginTop: '-4px' } })
  const cuenta = () => { const c = f.costo.valor(); const v = f.precio.valor(); pie.textContent = c > 0 && v > 0 ? 'Ganás ' + plata(v - c) + ' por unidad (' + Calculo.porcentajeDesdePrecio(c, v) + '% sobre el costo)' : '' }
  f.costo.addEventListener('input', () => { if (fijo && f.precio.value) cuenta(); else desdeCosto() })
  f.porcentaje.addEventListener('input', desdeCosto)
  f.precio.addEventListener('input', () => {
    fijo = true
    const pc = Calculo.porcentajeDesdePrecio(f.costo.valor(), f.precio.valor())
    if (pc != null && f.precio.valor() > 0) f.porcentaje.value = formatoEntrada(pc)
    cuenta()
  })
  const clase = botonesElegir(CLASES.map((c) => ({ valor: c.id, texto: c.uno })), p.clase, () => ver())
  const zona = el('div', {})
  const ver = () => {
    const k = clase.valor(); const cub = k === 'cubierta'; const serv = k === 'servicio'
    poner(zona,
      cub ? [campo('Medida', f.medida, 'Podés escribirla junta: 1756514'), el('div', { clase: 'dos' }, campo('Marca', f.marca), campo('Modelo', f.modelo)), el('div', { clase: 'tres' }, campo('Uso', f.uso), campo('Estado', f.condicion), campo('Índice', f.indice))]
        : [campo('Nombre', f.nombre), serv ? null : el('div', { clase: 'dos' }, campo('Marca', f.marca), campo(k === 'llanta' || k === 'camara' ? 'Medida' : 'Modelo / medida', k === 'llanta' || k === 'camara' ? f.medida : f.modelo))],
      el('div', { clase: 'tres' }, campo(serv ? 'Costo (si tiene)' : 'Costo', f.costo), campo('Ganancia %', f.porcentaje), campo('Precio de venta', f.precio)), pie,
      serv ? null : el('div', { clase: nuevo ? 'dos' : '' }, nuevo ? campo('Cuántas hay ahora', f.inicial) : null, campo('Avisar cuando queden', f.minimo, '0 = no avisar')),
      el('details', { clase: 'detalles', open: p.codigo || p.ubicacion || p.nota ? true : null }, el('summary', {}, 'Más datos'), el('div', { clase: 'dos' }, campo('Código', f.codigo), serv ? null : campo('Dónde está', f.ubicacion)), campo('Nota', f.nota)))
  }
  ver(); cuenta()
  const guardar = unaVez(async () => {
    const k = clase.valor(); const v = (i) => i.value.trim()
    const x = Object.assign({}, p, { tipo: 'producto', clase: k, marca: v(f.marca), codigo: v(f.codigo), nota: v(f.nota), activo: p.activo !== false })
    if (k === 'cubierta') { Object.assign(x, { medida: Calculo.normalizarMedida(f.medida.value), modelo: v(f.modelo), indice: v(f.indice).toUpperCase(), uso: f.uso.value, condicion: f.condicion.value, nombre: '' }); if (!x.medida) { toast('Poné la medida.', 'mal'); return false } } else {
      Object.assign(x, { nombre: v(f.nombre), medida: k === 'llanta' || k === 'camara' ? Calculo.normalizarMedida(f.medida.value) : '', modelo: k === 'llanta' || k === 'camara' || k === 'servicio' ? '' : v(f.modelo), indice: '', uso: '', condicion: '' })
      if (k === 'servicio') x.marca = ''
      if (!x.nombre) { toast('Poné el nombre.', 'mal'); return false }
    }
    x.costo = Calculo.r2(f.costo.valor() || 0)
    const precio = f.precio.valor()
    if (!(precio >= 0)) { toast('Poné el precio de venta.', 'mal'); return false }
    x.precioFijo = fijo || k === 'servicio' || !(x.costo > 0)
    x.porcentaje = Number.isFinite(aNumero(f.porcentaje.value)) ? aNumero(f.porcentaje.value) : 0
    x.precio = Calculo.r2(precio)
    x.ubicacion = k === 'servicio' ? '' : v(f.ubicacion)
    x.minimo = k === 'servicio' ? 0 : Math.max(0, aNumero(f.minimo.value) || 0)
    const igual = productos.find((y) => y.id !== p.id && y.activo !== false && Calculo.sinTildes(nombreP(y)) === Calculo.sinTildes(nombreP(x)))
    if (igual && !(await confirmar('Ya existe uno igual', nombreP(x) + ' ya está cargado. ¿Guardarlo igual?', 'Guardar igual'))) return false
    const fichas = [x]
    const g = Datos.guardar(fichas[0])
    const ini = aNumero(f.inicial.value)
    if (nuevo && k !== 'servicio' && ini) Datos.guardar({ tipo: 'movstock', productoId: g.id, cantidad: ini, motivo: 'inicial', fecha: hoyISO() })
    h.cerrar()
    toast(nuevo ? 'Cargado: ' + nombreP(g) : 'Guardado', 'ok')
    if (alGuardar) alGuardar(g)
  })
  const h = hoja({
    titulo: nuevo ? 'Producto nuevo' : 'Editar producto', foco: false,
    cuerpo: [el('div', { clase: 'campo' }, 'Qué es', clase), zona, listaSugerida('lis-medidas', productos.map((x) => x.medida).concat(MEDIDAS_COMUNES)), listaSugerida('lis-marcas', productos.map((x) => x.marca).concat(MARCAS_CUBIERTA)),
      nuevo ? null : el('button', { clase: 'btn chico ' + (p.activo === false ? '' : 'peligro'), onclick: async () => {
        if (p.activo !== false && !(await confirmar('Dar de baja', 'No aparece más para vender, pero las ventas viejas quedan igual.', 'Dar de baja', true))) return
        Datos.guardar(Object.assign({}, p, { activo: p.activo === false })); h.cerrar()
      } }, p.activo === false ? 'Volver a activarlo' : 'Dar de baja')],
    pie: [el('button', { clase: 'btn', onclick: () => h.cerrar() }, 'Cancelar'), el('button', { clase: 'btn primario', onclick: guardar }, 'Guardar')]
  })
}

function ajustarStock (p, alTerminar) {
  const hay = Datos.stock().get(p.id) || 0
  const c = contador(Math.max(0, hay))
  const nota = entrada('', { placeholder: 'Ej.: conteo, pinchada, garantía al proveedor' })
  const h = hoja({
    titulo: 'Corregir stock',
    cuerpo: [el('p', { clase: 'tenue' }, nombreP(p) + '. El sistema dice ' + fmtCant(hay) + '. Poné las que hay de verdad.'), c, el('div', { estilo: { height: '12px' } }), campo('Motivo', nota)],
    pie: [el('button', { clase: 'btn', onclick: () => h.cerrar() }, 'Cancelar'), el('button', { clase: 'btn primario', onclick: unaVez(() => {
      const dif = Calculo.r2(c.valor() - (Datos.stock().get(p.id) || 0))
      h.cerrar()
      if (dif) Datos.guardar({ tipo: 'movstock', productoId: p.id, cantidad: dif, motivo: 'ajuste', nota: nota.value.trim(), fecha: hoyISO() })
      toast(dif ? 'Stock corregido (' + (dif > 0 ? '+' : '') + fmtCant(dif) + ')' : 'Estaba bien', 'ok')
      if (alTerminar) alTerminar()
    }) }, 'Guardar')]
  })
}
function contarStock () {
  const cuerpo = el('div', {}); const zona = el('div', {})
  const i = el('input', { type: 'search', placeholder: 'Medida o marca…', autocomplete: 'off' })
  const ver = () => {
    const st = Datos.stock(); const conf = Datos.config(); const q = i.value.trim()
    const l = Datos.lista('producto').filter((p) => p.activo !== false && p.clase !== 'servicio' && (!q || Calculo.coincideProducto(p, q))).sort(ordenProductos)
    poner(zona, l.length ? listaLarga(l, (p) => filaProducto(p, st, conf, () => ajustarStock(p, ver))) : vacio('No hay nada.', 'buscar'))
  }
  i.addEventListener('input', ver)
  poner(cuerpo, el('div', { clase: 'buscador' }, icono('buscar'), i), zona)
  ver()
  hoja({ titulo: 'Contar el stock', cuerpo, completa: true })
}

// --- cambiar precios de a muchos -------------------------------------------------------------------------
function cambiarPrecios () {
  const activos = Datos.lista('producto').filter((p) => p.activo !== false)
  const clase = selector([{ valor: '', texto: 'Todas las categorías' }, ...CLASES.filter((c) => activos.some((p) => p.clase === c.id)).map((c) => ({ valor: c.id, texto: c.varios }))], 'cubierta')
  const marca = selector([{ valor: '', texto: 'Todas las marcas' }, ...[...new Set(activos.map((p) => p.marca).filter(Boolean))].sort().map((m) => ({ valor: m, texto: m }))], '')
  const pct = entrada('', { inputmode: 'text', clase: 'num', placeholder: 'Ej.: 8 (o -5 para bajar)' })
  const que = botonesElegir([{ valor: 'costo', texto: 'El costo aumentó' }, { valor: 'precio', texto: 'Solo el precio de venta' }], 'costo', () => ver())
  const zona = el('div', {})
  const conf = Datos.config()
  let cambios = []
  const ver = () => {
    const n = aNumero(pct.value)
    const l = activos.filter((p) => (!clase.value || p.clase === clase.value) && (!marca.value || p.marca === marca.value))
    if (!Number.isFinite(n) || !n || n <= -100) { cambios = []; return poner(zona, el('p', { clase: 'sub' }, cuantos(l.length, 'producto', 'productos') + ' en total. Poné el porcentaje para ver cómo quedan.')) }
    const k = 1 + n / 100
    cambios = l.map((p) => {
      const antes = Calculo.precioProducto(p, conf.redondeo)
      const x = Object.assign({}, p)
      if (que.valor() === 'costo') x.costo = Calculo.r2(p.costo * k)
      if (que.valor() === 'precio' || p.precioFijo) { x.precio = Calculo.redondearPrecio(antes * k, conf.redondeo); x.precioFijo = true; const pc = Calculo.porcentajeDesdePrecio(x.costo, x.precio); if (pc != null) x.porcentaje = pc }
      return { x, antes, despues: Calculo.precioProducto(x, conf.redondeo) }
    })
    poner(zona, el('h3', {}, 'Así quedan (' + cambios.length + ')'), listaLarga(cambios, (c) => el('div', { clase: 'item' }, el('div', { clase: 'cuerpo' }, el('b', {}, nombreP(c.x))), el('div', { clase: 'fin num' }, el('b', {}, plata(c.despues)), el('span', { clase: 'sub' }, 'antes ' + plata(c.antes)))), 15))
  }
  for (const i of [clase, marca]) i.addEventListener('change', ver)
  pct.addEventListener('input', ver)
  ver()
  const h = hoja({
    titulo: 'Subir o bajar precios', completa: true, foco: false,
    cuerpo: [el('div', { clase: 'dos' }, campo('Categoría', clase), campo('Marca', marca)), campo('Porcentaje', pct), el('div', { clase: 'campo' }, 'Qué cambia', que, el('span', { clase: 'ayuda' }, 'Si aumentó el costo, el precio sube solo y mantenés tu ganancia.')), zona],
    pie: [el('button', { clase: 'btn', onclick: () => h.cerrar() }, 'Cancelar'), el('button', { clase: 'btn primario', onclick: async () => {
      if (!cambios.length) { toast('Poné el porcentaje.', 'mal'); return }
      if (!(await confirmar('Cambiar precios', 'Se cambian ' + cuantos(cambios.length, 'producto', 'productos') + ' (' + pct.value + '%).', 'Cambiar'))) return
      Datos.guardarVarias(cambios.map((c) => c.x)); h.cerrar(); toast('Precios cambiados', 'ok')
    } }, 'Aplicar')]
  })
}

// --- cargar una lista pegada de Excel ---------------------------------------------------------------------
function importarLista () {
  const texto = areaTexto('', { rows: 7, placeholder: 'Medida\tMarca\tModelo\tCosto\tPrecio\tStock\n1756514\tFate\tPrestiva\t85000\t\t8' })
  const clase = selector(CLASES.map((c) => ({ valor: c.id, texto: c.varios })), 'cubierta')
  const zona = el('div', {})
  let plan = null
  const clave = (p) => Calculo.sinTildes([p.clase, p.medida, p.marca, p.modelo, p.nombre].map((x) => String(x || '').trim()).join('|'))
  const ver = () => {
    plan = null
    if (!texto.value.trim()) return limpiar(zona)
    const r = Calculo.leerLista(texto.value)
    if (r.error || !r.filas.length) return poner(zona, el('div', { clase: 'aviso mal' }, r.error || 'No encontré renglones para cargar.'))
    const actuales = Datos.lista('producto')
    const porCodigo = new Map(actuales.filter((p) => p.codigo).map((p) => [Calculo.sinTildes(p.codigo), p])); const porClave = new Map(actuales.map((p) => [clave(p), p]))
    const conf = Datos.config(); const st = Datos.stock()
    plan = { nuevos: 0, cambian: 0, filas: [] }
    for (const x of r.filas) {
      const base = { tipo: 'producto', clase: clase.value, medida: x.medida || '', marca: x.marca || '', modelo: x.modelo || '', nombre: clase.value === 'cubierta' ? '' : (x.nombre || x.medida || ''), codigo: x.codigo || '' }
      // Cubierta que viene solo con descripcion: se busca la medida adentro del texto.
      if (clase.value === 'cubierta' && !base.medida && x.nombre) { const m = x.nombre.match(/\d{2,3}\s?[/ ]\s?\d{2,3}\s?(?:Z?R|-|\/| )\s?\d{2}(?:[.,]\d)?C?/i); if (m) { base.medida = Calculo.normalizarMedida(m[0]); base.modelo = base.modelo || x.nombre.replace(m[0], '').replace(/\s+/g, ' ').trim() } else base.modelo = x.nombre }
      const ya = (base.codigo && porCodigo.get(Calculo.sinTildes(base.codigo))) || porClave.get(clave(base))
      const p = ya ? Object.assign({}, ya) : Object.assign({ id: uuid(), activo: true, condicion: clase.value === 'cubierta' ? 'Nueva' : '', uso: clase.value === 'cubierta' ? 'Auto' : '', porcentaje: conf.margen, costo: 0, minimo: clase.value === 'servicio' ? 0 : 0, precioFijo: false }, base)
      if (x.costo >= 0) p.costo = Calculo.r2(x.costo)
      if (x.minimo >= 0) p.minimo = x.minimo
      if (x.precio > 0) { p.precio = Calculo.r2(x.precio); p.precioFijo = true; const pc = Calculo.porcentajeDesdePrecio(p.costo, p.precio); if (pc != null) p.porcentaje = pc }
      if (ya) plan.cambian++; else { plan.nuevos++; porClave.set(clave(p), p); if (p.codigo) porCodigo.set(Calculo.sinTildes(p.codigo), p) }
      plan.filas.push({ p, stock: clase.value !== 'servicio' && Number.isFinite(x.stock) ? Calculo.r2(x.stock - (ya ? st.get(ya.id) || 0 : 0)) : 0, total: x.stock })
    }
    poner(zona, el('div', { clase: 'aviso ok' }, el('b', {}, cuantos(plan.nuevos, 'producto nuevo', 'productos nuevos') + ' y ' + plan.cambian + ' que ya estaban'), 'Columnas que reconocí: ' + r.columnas.join(', ') + '.'),
      listaLarga(plan.filas, (f) => el('div', { clase: 'item' }, el('div', { clase: 'cuerpo' }, el('b', {}, nombreP(f.p)), el('span', { clase: 'sub' }, 'Costo ' + plata(f.p.costo) + (Number.isFinite(f.total) ? ' · stock ' + fmtCant(f.total) : ''))), el('div', { clase: 'fin num' }, plata(precioP(f.p)))), 10))
  }
  texto.addEventListener('input', ver); clase.addEventListener('change', ver)
  const h = hoja({
    titulo: 'Cargar una lista', completa: true,
    cuerpo: [el('p', { clase: 'tenue' }, 'En Excel marcá la lista con los títulos, copiá y pegá acá. Títulos que entiende: Código, Medida, Marca, Modelo, Nombre, Costo, Precio, Stock, Mínimo. Si un producto ya está, se actualiza.'), campo('Qué son', clase), campo('La lista', texto), zona],
    pie: [el('button', { clase: 'btn', onclick: () => h.cerrar() }, 'Cancelar'), el('button', { clase: 'btn primario', onclick: unaVez(() => {
      if (!plan) { toast('Pegá la lista primero.', 'mal'); return false }
      const porId = new Map(plan.filas.map((f) => [f.p.id, f.p]))
      // Si un producto esta repetido en la lista, vale el ultimo stock.
      const stockDe = new Map(plan.filas.filter((f) => f.stock).map((f) => [f.p.id, f.stock]))
      Datos.guardarVarias([...porId.values(), ...[...stockDe].map(([productoId, cantidad]) => ({ tipo: 'movstock', productoId, cantidad, motivo: Datos.get(productoId) ? 'ajuste' : 'inicial', nota: 'Lista importada', fecha: hoyISO() }))])
      h.cerrar(); toast('Lista cargada: ' + porId.size + ' productos', 'ok', 5)
    }) }, 'Cargar')]
  })
}
