'use strict'
// INFORMES: cuanto se gano de verdad, que medidas se venden, que no se mueve, y
// las planillas para el contador (se abren con Excel).

function delta (ahora, antes, alReves) {
  if (!(antes > 0)) return null
  const p = Math.round((ahora / antes - 1) * 100)
  return el('span', { clase: 'delta ' + (p === 0 ? 'igual' : (p > 0) !== !!alReves ? 'sube' : 'baja') }, (p > 0 ? '+' : '') + p + '% que ' + (APP.filtros.informes === 'anio' ? 'el año' : 'el mes') + ' anterior')
}
// Barras de un solo color. datos: [{ rotulo, eje, valor, sub }]
function barras (datos) {
  const max = Math.max(1, ...datos.map((d) => d.valor))
  const pie = el('p', { clase: 'sub', estilo: { margin: '8px 0 0', minHeight: '20px' } }, 'Tocá una barra para ver cuánto fue.')
  const ver = (d, b) => { for (const x of caja.children) x.classList.toggle('tenue', x !== b); pie.textContent = d.rotulo + ': ' + plata(d.valor) + (d.sub ? ' · ' + d.sub : '') }
  const caja = el('div', { clase: 'barras' }, datos.map((d) => {
    const b = el('button', { type: 'button', clase: 'b' + (d.valor > 0 ? '' : ' vacia'), 'aria-label': d.rotulo + ': ' + plata(d.valor), estilo: { height: (d.valor > 0 ? Math.max(2, d.valor / max * 100) : 100) + '%' } })
    b.addEventListener('click', () => ver(d, b)); b.addEventListener('mouseenter', () => ver(d, b)); b.addEventListener('focus', () => ver(d, b))
    return b
  }))
  return el('div', {}, caja, el('div', { clase: 'eje', 'aria-hidden': 'true' }, datos.map((d) => el('span', {}, d.eje))), pie)
}
function ranking (filas, texto, max) {
  if (!filas.length) return el('p', { clase: 'sub' }, 'Todavía no hay datos.')
  const tope = Math.max(...filas.map((f) => max(f)), 1)
  return el('div', { clase: 'ranking' }, filas.map((f) => el('div', { clase: 'rank' }, el('div', { clase: 'fila-r' }, el('span', { clase: 'n' }, f.nombre), el('span', { clase: 'num' }, texto(f))), el('div', { clase: 'pista' }, el('i', { estilo: { width: Math.max(2, max(f) / tope * 100) + '%' } })))))
}

VISTAS.informes = function (main) {
  const hoy = hoyISO(); const anual = APP.filtros.informes === 'anio'
  const actual = hoy.slice(0, 7); const mes = APP.filtros.informesMes || actual
  const anio = mes.slice(0, 4)
  const ventas = Datos.lista('venta'); const pagos = Datos.lista('pago'); const gastos = Datos.lista('gasto')
  const desde = anual ? anio + '-01-01' : mes + '-01'; const hasta = anual ? anio + '-12-31' : Calculo.finDeMes(mes)
  const r = Calculo.resumen(ventas, pagos, gastos, desde, hasta)
  // Para comparar parejo: si el periodo todavia no termino, el anterior se corta el mismo dia.
  const corte = hasta > hoy ? hoy : hasta
  const ant = anual
    ? Calculo.resumen(ventas, pagos, gastos, (anio - 1) + '-01-01', (anio - 1) + corte.slice(4))
    : (() => { const m = Calculo.sumarMeses(mes, -1); const fin = Calculo.finDeMes(m); const d = hasta > hoy ? m + '-' + corte.slice(8) : fin; return Calculo.resumen(ventas, pagos, gastos, m + '-01', d > fin ? fin : d) })()
  const mover = (n) => { APP.filtros.informesMes = Calculo.sumarMeses(mes, anual ? n * 12 : n); if (APP.filtros.informesMes > actual) APP.filtros.informesMes = actual; pintar() }

  const serie = []
  if (anual) {
    for (let i = 1; i <= 12; i++) {
      const m = anio + '-' + String(i).padStart(2, '0'); let v = 0; let c = 0
      for (const [d, x] of r.porDia) if (d.slice(0, 7) === m) { v += x.plata; c += x.cantidad }
      serie.push({ rotulo: nombreMes(m), eje: 'EFMAMJJASOND'[i - 1], valor: v, sub: cuantos(c, 'venta', 'ventas') })
    }
  } else {
    const ult = Number(hasta.slice(8))
    for (let i = 1; i <= ult; i++) { const d = mes + '-' + String(i).padStart(2, '0'); const x = r.porDia.get(d) || { plata: 0, cantidad: 0 }; serie.push({ rotulo: fechaCorta(d), eje: i === 1 || i % 5 === 0 ? i : '', valor: x.plata, sub: cuantos(x.cantidad, 'venta', 'ventas') }) }
  }

  // Lo que se vendio sin costo cargado infla la ganancia: se avisa.
  const sinCosto = new Set()
  for (const v of ventas) if (Calculo.esVenta(v) && Calculo.diaVenta(v) >= desde && Calculo.diaVenta(v) <= hasta) for (const i of v.items || []) if (i.clase !== 'servicio' && i.productoId && !(i.costo > 0)) sinCosto.add(i.nombre)

  // Mercaderia parada: con stock y sin una venta en 90 dias.
  const st = Datos.stock(); const limite = sumarDias(hoy, -90); const ultima = new Map()
  for (const v of ventas) if (Calculo.esVenta(v)) for (const i of v.items || []) if (i.productoId) { const d = Calculo.diaVenta(v); if (d > (ultima.get(i.productoId) || '')) ultima.set(i.productoId, d) }
  const entrada1 = new Map()
  for (const m of Datos.lista('movstock')) if (m.cantidad > 0) { const d = Calculo.diaDe(m.fecha || m.creado); if (d > (entrada1.get(m.productoId) || '')) entrada1.set(m.productoId, d) }
  const parados = Datos.lista('producto').filter((p) => p.activo !== false && p.clase !== 'servicio' && (st.get(p.id) || 0) > 0 && (ultima.get(p.id) || '') < limite && (entrada1.get(p.id) || '') < limite)
    .map((p) => ({ p, plata: st.get(p.id) * (Number(p.costo) || 0) })).sort((a, b) => b.plata - a.plata)
  const valorStock = Datos.lista('producto').reduce((s, p) => s + (p.clase === 'servicio' ? 0 : Math.max(0, st.get(p.id) || 0) * (Number(p.costo) || 0)), 0)
  let teDeben = 0; for (const k of Datos.cuentas().values()) teDeben += k.debe
  let debes = 0; for (const k of Datos.cuentasProv().values()) debes += k.debe

  const margen = r.vendido > 0 ? Math.round(r.ganancia / r.vendido * 100) : 0
  const conVend = r.vendedores.some((v) => v.nombre !== 'Sin anotar')
  const unidades = (f) => fmtCant(f.cantidad) + ' u.'
  poner(main, cabecera('Informes', null, el('button', { clase: 'btn', onclick: () => bajarPlanillas(desde, hasta) }, icono('descargar'), 'Planillas para Excel')),
    filtros([{ id: 'mes', texto: 'Por mes' }, { id: 'anio', texto: 'Por año' }], anual ? 'anio' : 'mes', (id) => { APP.filtros.informes = id; pintar() }),
    navegar(anual ? anio : nombreMes(mes), () => mover(-1), () => mover(1), anual ? anio < hoy.slice(0, 4) : mes < actual),
    el('div', { clase: 'kpis' },
      kpi('Ganancia', plata(r.ganancia), r.vendido ? margen + '% de lo vendido' : '', r.ganancia < 0 ? 'mal' : ''),
      kpi('Vendido', plata(r.vendido), delta(r.vendido, ant.vendido) || cuantos(r.cantidad, 'venta', 'ventas')),
      kpi('Cubiertas vendidas', fmtCant(r.cubiertas), delta(r.cubiertas, ant.cubiertas) || ''),
      kpi('Promedio por venta', plata(r.cantidad ? Math.round(r.vendido / r.cantidad) : 0), cuantos(r.cantidad, 'venta', 'ventas'))),
    sinCosto.size ? el('div', { clase: 'aviso alerta' }, el('b', {}, 'Ojo: hay ' + cuantos(sinCosto.size, 'producto vendido sin costo', 'productos vendidos sin costo')), 'La ganancia real es menor. Cargales el costo: ' + [...sinCosto].slice(0, 4).join(', ') + (sinCosto.size > 4 ? '…' : '.')) : null,
    el('div', { clase: 'tarjeta' }, el('h2', {}, anual ? 'Ventas por mes' : 'Ventas por día'), barras(serie)),
    el('div', { clase: 'grilla' },
      el('div', { clase: 'tarjeta' }, el('h2', {}, 'De dónde sale la ganancia'), fila('Vendido', plata(r.vendido)), fila('Costo de lo vendido', '-' + plata(r.costo)), fila('Ganancia de las ventas', plata(r.bruta), 'fuerte'), fila('Gastos del negocio', '-' + plata(r.gastos)), fila('Ganancia', plata(r.ganancia), 'total' + (r.ganancia < 0 ? ' rojo' : '')),
        el('p', { clase: 'sub' }, 'Lo que le pagás a los proveedores no se resta acá porque ya está en el costo. Tampoco los retiros.')),
      el('div', { clase: 'tarjeta' }, el('h2', {}, 'Hoy en el negocio'), fila('Mercadería (al costo)', plata(valorStock)), fila('Te deben los clientes', plata(teDeben)), fila('Les debés a proveedores', debes ? '-' + plata(debes) : plata(0)), fila('Le pagaste a proveedores', plata(r.pagoProveedores)), fila('Cobrado en ' + (anual ? 'el año' : 'el mes'), plata(r.cobrado))),
      el('div', { clase: 'tarjeta' }, el('h2', {}, 'Medidas más vendidas'), ranking(r.medidas.slice(0, 8), unidades, (f) => f.cantidad)),
      el('div', { clase: 'tarjeta' }, el('h2', {}, 'Lo que más plata dejó entrar'), ranking(r.productos.slice(0, 8), (f) => plata(f.plata), (f) => f.plata)),
      el('div', { clase: 'tarjeta' }, el('h2', {}, 'Por tipo'), ranking(r.clases.map((c) => Object.assign({}, c, { nombre: claseDe(c.nombre).varios })), (f) => plata(f.plata), (f) => f.plata)),
      el('div', { clase: 'tarjeta' }, el('h2', {}, 'Gastos'), ranking(r.categorias.slice(0, 8), (f) => plata(f.plata), (f) => f.plata)),
      conVend ? el('div', { clase: 'tarjeta' }, el('h2', {}, 'Por vendedor'), ranking(r.vendedores, (f) => plata(f.plata) + ' · ' + fmtCant(f.cantidad), (f) => f.plata)) : null,
      el('div', { clase: 'tarjeta' }, el('h2', {}, 'Mercadería parada'), el('p', { clase: 'sub', estilo: { marginTop: '-6px' } }, 'Sin ventas hace más de 90 días.'),
        parados.length ? [parados.slice(0, 8).map((x) => el('button', { clase: 'fila enlace ancho', onclick: () => verProducto(x.p.id) }, el('span', { clase: 'izq' }, nombreP(x.p) + ' (' + fmtCant(st.get(x.p.id)) + ')'), el('span', { clase: 'der num' }, plata(x.plata)))), fila('Plata parada', plata(parados.reduce((s, x) => s + x.plata, 0)), 'total')] : el('p', { clase: 'sub' }, 'Nada parado. ¡Bien!'))))
}

// --- planillas (CSV con ; y coma decimal, como las abre el Excel en español) ---------------------------
function bajarPlanilla (nombre, titulos, filas) {
  const c = (v) => { let s = typeof v === 'number' ? String(v).replace('.', ',') : String(v == null ? '' : v); if (typeof v === 'string' && /^[=+\-@]/.test(s)) s = "'" + s; return /[";\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s }
  const blob = new Blob(['\ufeff' + [titulos, ...filas].map((f) => f.map(c).join(';')).join('\r\n')], { type: 'text/csv;charset=utf-8' })
  const a = el('a', { href: URL.createObjectURL(blob), download: nombre + '.csv' })
  document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 10000)
  toast('Bajado: ' + nombre + '.csv', 'ok')
}
function bajarPlanillas (desde, hasta) {
  const dia = (x) => Calculo.diaDe(x).split('-').reverse().join('/')
  const dentro = (x) => { const d = Calculo.diaDe(x.fecha || x.creado); return d >= desde && d <= hasta }
  const por = (a, b) => String(a.fecha).localeCompare(String(b.fecha))
  const suf = desde.slice(0, 7) === hasta.slice(0, 7) ? desde.slice(0, 7) : desde.slice(0, 4)
  const hacer = {
    ventas: () => bajarPlanilla('ventas-' + suf, ['Fecha', 'N°', 'Cliente', 'DNI / CUIT', 'Detalle', 'Subtotal', 'Descuento', 'Recargo', 'Total', 'Costo', 'Ganancia', 'Pagó con', 'Vendedor', 'Anulada'], Datos.lista('venta').filter((v) => v.clase === 'venta' && dentro(v)).sort(por).map((v) => {
      const t = Calculo.totalesVenta(v); const cli = v.clienteId && Datos.fichas.get(v.clienteId); const ps = Datos.lista('pago').filter((p) => p.ventaId === v.id && p.monto > 0)
      return [dia(v.fecha), v.numero, cli ? cli.nombre : 'Consumidor final', cli ? cli.documento || '' : '', resumenItems(v), t.subtotal, t.descuento, t.recargo, t.total, t.costo, t.ganancia, [...new Set(ps.map((p) => NOMBRE_MEDIO[p.medio]).concat(v.vence ? 'Cuenta corriente' : []))].join(' + '), v.vendedor || '', v.anulada ? 'Sí' : '']
    })),
    gastos: () => bajarPlanilla('gastos-' + suf, ['Fecha', 'Categoría', 'Detalle', 'Proveedor', 'Forma de pago', 'Monto'], Datos.lista('gasto').filter(dentro).sort(por).map((g) => [dia(g.fecha), g.categoria || '', g.concepto || '', g.proveedorId ? nombreProveedor(g.proveedorId) : '', NOMBRE_MEDIO[g.medio] || '', g.monto])),
    compras: () => bajarPlanilla('compras-' + suf, ['Fecha', 'Proveedor', 'CUIT', 'Factura', 'Detalle', 'Total'], Datos.lista('compra').filter((c) => !c.anulada && dentro(c)).sort(por).map((c) => [dia(c.fecha), nombreProveedor(c.proveedorId), (Datos.fichas.get(c.proveedorId) || {}).cuit || '', c.factura || '', resumenItems(c), c.total])),
    stock: () => { const st = Datos.stock(); bajarPlanilla('stock-' + hoyISO(), ['Código', 'Tipo', 'Medida', 'Marca', 'Modelo', 'Nombre', 'Costo', 'Precio', 'Stock', 'Mínimo'], Datos.lista('producto').filter((p) => p.activo !== false).sort(ordenProductos).map((p) => [p.codigo || '', claseDe(p.clase).uno, p.medida || '', p.marca || '', p.modelo || '', p.nombre || '', p.costo || 0, precioP(p), p.clase === 'servicio' ? '' : st.get(p.id) || 0, p.minimo || 0])) },
    cuentas: () => bajarPlanilla('cuentas-corrientes-' + hoyISO(), ['Cliente', 'Teléfono', 'Debe', 'A favor', 'Vence lo más viejo'], [...Datos.cuentas()].filter(([id, k]) => Datos.get(id) && (k.debe || k.aFavor)).map(([id, k]) => [nombreCliente(id), Datos.get(id).telefono || '', k.debe, k.aFavor, (k.deudas.map((d) => d.vence).filter(Boolean).sort()[0] || '').split('-').reverse().join('/')]))
  }
  const h = hoja({ titulo: 'Planillas para Excel', cuerpo: eleccion([{ id: 'ventas', nombre: 'Ventas', sub: 'Del período que estás viendo', icono: 'recibo' }, { id: 'gastos', nombre: 'Gastos y pagos', sub: 'Del período que estás viendo', icono: 'gasto' }, { id: 'compras', nombre: 'Compras', sub: 'Del período que estás viendo', icono: 'camion' }, { id: 'stock', nombre: 'Lista de precios y stock', sub: 'Como está hoy', icono: 'cubierta' }, { id: 'cuentas', nombre: 'Cuentas corrientes', sub: 'Quién debe hoy', icono: 'cuenta' }], (x) => { h.cerrar(); hacer[x.id]() }) })
}
