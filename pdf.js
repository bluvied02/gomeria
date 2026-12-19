'use strict'
// PDF: comprobante de venta, presupuesto y resumen de cuenta corriente.
// En el celular se comparte directo (WhatsApp, mail...); en la compu se baja.

const JSPDF_URL = 'https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js'
let cargandoJsPDF = null
function cargarJsPDF () {
  if (window.jspdf) return Promise.resolve()
  if (!cargandoJsPDF) {
    cargandoJsPDF = new Promise((ok, mal) => {
      const s = el('script', { src: JSPDF_URL })
      s.onload = ok
      s.onerror = () => { cargandoJsPDF = null; s.remove(); mal(new Error('No se pudo armar el PDF: hace falta internet la primera vez.')) }
      document.head.append(s)
    })
  }
  return cargandoJsPDF
}
function fechaLarga (x) { return Calculo.aFecha(x).toLocaleDateString('es-AR', { day: 'numeric', month: 'long', year: 'numeric' }) }

const PDF = { NEGRO: [22, 24, 29], AMARILLO: [255, 194, 26], GRIS: [100, 108, 120], M: 16, W: 178 }
async function nuevoPDF (titulo, derecha) {
  toast('Armando el PDF…')
  await cargarJsPDF()
  const conf = Datos.config(); const { NEGRO, AMARILLO, M, W } = PDF
  const doc = new window.jspdf.jsPDF({ unit: 'mm', format: 'a4' })
  doc.setFillColor(...NEGRO); doc.rect(0, 0, 210, 34, 'F'); doc.setFillColor(...AMARILLO); doc.rect(0, 34, 210, 1.6, 'F')
  doc.setFont('helvetica', 'bold'); doc.setFontSize(20); doc.setTextColor(255, 255, 255); doc.text(doc.splitTextToSize(conf.negocio, 95)[0], M, 16)
  doc.setFont('helvetica', 'normal'); doc.setFontSize(9.5); doc.setTextColor(200, 204, 212)
  if (conf.rubro) doc.text(doc.splitTextToSize(conf.rubro, 95)[0], M, 23)
  ;[conf.telefono ? 'Tel. / WhatsApp ' + conf.telefono : '', [conf.direccion, conf.localidad].filter(Boolean).join(', '), conf.cuit ? 'CUIT ' + conf.cuit : '', conf.email].filter(Boolean).forEach((l, i) => doc.text(l, 210 - M, 11 + i * 5, { align: 'right' }))
  doc.setFont('helvetica', 'bold'); doc.setFontSize(14); doc.setTextColor(...NEGRO); doc.text(titulo, M, 46)
  doc.setFont('helvetica', 'normal'); doc.setFontSize(10); doc.setTextColor(...PDF.GRIS); doc.text(derecha, 210 - M, 46, { align: 'right' })
  doc.setDrawColor(220, 223, 228); doc.line(M, 50, M + W, 50)
  return doc
}
function datosPDF (doc, y, pares) {
  for (const [rot, val] of pares) {
    if (!val) continue
    doc.setFontSize(10); doc.setFont('helvetica', 'bold'); doc.setTextColor(...PDF.GRIS); doc.text(rot, PDF.M, y)
    doc.setFont('helvetica', 'normal'); doc.setTextColor(...PDF.NEGRO)
    const ls = doc.splitTextToSize(String(val), PDF.W - 28); doc.text(ls, PDF.M + 28, y); y += 5.4 * ls.length
  }
  return y
}
async function cerrarPDF (doc, nombre, pie) {
  const conf = Datos.config(); const n = doc.getNumberOfPages()
  for (let i = 1; i <= n; i++) {
    doc.setPage(i); doc.setDrawColor(220, 223, 228); doc.line(PDF.M, 284, PDF.M + PDF.W, 284)
    doc.setFont('helvetica', 'normal'); doc.setFontSize(8); doc.setTextColor(...PDF.GRIS); doc.text(pie, PDF.M, 289)
    doc.text(conf.negocio + (n > 1 ? ' · hoja ' + i + ' de ' + n : ''), 210 - PDF.M, 289, { align: 'right' })
  }
  nombre = nombre.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^\w .-]/g, '').trim().replace(/\s+/g, '-') + '.pdf'
  const archivo = new File([doc.output('blob')], nombre, { type: 'application/pdf' })
  if (matchMedia('(pointer: coarse)').matches && navigator.canShare && navigator.canShare({ files: [archivo] })) {
    try { await navigator.share({ files: [archivo], title: nombre }); return } catch (e) { if (e.name === 'AbortError') return }
  }
  doc.save(nombre)
  toast('PDF bajado: ' + nombre, 'ok', 5)
}
const conErrorPDF = (fn) => async (...a) => { try { await fn(...a) } catch (e) { console.error(e); toast(textoError(e), 'mal', 5) } }

const pdfVenta = conErrorPDF(async (v) => {
  const conf = Datos.config(); const { M, W, NEGRO, GRIS } = PDF
  const pres = v.clase === 'presupuesto'; const t = Calculo.totalesVenta(v)
  const cli = v.clienteId && Datos.get(v.clienteId); const veh = cli && (cli.vehiculos || []).find((x) => x.id === v.vehiculoId)
  const doc = await nuevoPDF((pres ? 'Presupuesto' : 'Comprobante de venta') + ' N° ' + String(v.numero).padStart(5, '0'), fechaLarga(v.fecha))
  let y = datosPDF(doc, 58, [['Cliente', cli ? cli.nombre : 'Consumidor final'], ['DNI / CUIT', cli && cli.documento], ['Teléfono', cli && cli.telefono], ['Vehículo', veh && [textoVehiculo(veh), v.km ? fmtCant(v.km) + ' km' : ''].filter(Boolean).join(' · ')], ['Atendió', v.vendedor]]) + 4
  const der = 210 - M
  const cab = () => { doc.setFillColor(240, 241, 244); doc.rect(M, y, W, 8, 'F'); doc.setFont('helvetica', 'bold'); doc.setFontSize(9.5); doc.setTextColor(...GRIS); doc.text('Cant.', M + 2, y + 5.4); doc.text('Detalle', M + 18, y + 5.4); doc.text('Precio', der - 34, y + 5.4, { align: 'right' }); doc.text('Importe', der - 2, y + 5.4, { align: 'right' }); y += 14; doc.setFont('helvetica', 'normal'); doc.setFontSize(10); doc.setTextColor(...NEGRO) }
  cab()
  for (const i of v.items || []) {
    const ls = doc.splitTextToSize(i.nombre, 96)
    if (y + ls.length * 5 > 265) { doc.addPage(); y = 18; cab() }
    doc.text(fmtCant(i.cantidad), M + 2, y); doc.text(ls, M + 18, y); doc.text(plata(i.precio), der - 34, y, { align: 'right' }); doc.text(plata(i.cantidad * i.precio), der - 2, y, { align: 'right' })
    y += 5 * ls.length + 1; doc.setDrawColor(235, 237, 241); doc.line(M, y - 2.4, der, y - 2.4); y += 2.6
  }
  if (y > 225) { doc.addPage(); y = 20 }
  y += 2
  const tot = (rot, val, fuerte) => { doc.setFont('helvetica', fuerte ? 'bold' : 'normal'); doc.setFontSize(fuerte ? 14 : 10); doc.setTextColor(...NEGRO); doc.text(rot, der - 44, y, { align: 'right' }); doc.text(val, der - 2, y, { align: 'right' }); y += fuerte ? 8.5 : 5.8 }
  if (t.descuento || t.recargo) tot('Subtotal', plata(t.subtotal))
  if (t.descuento) tot('Descuento', '-' + plata(t.descuento))
  if (t.recargo) tot('Recargo de tarjeta', plata(t.recargo))
  if (t.descuento || t.recargo) y += 1.5
  tot('TOTAL', plata(t.total), true)
  const notas = []
  if (pres) {
    const planes = conf.planes.filter((p) => p.pct || p.cuotas > 1)
    if (planes.length) {
      y += 2; doc.setFont('helvetica', 'bold'); doc.setFontSize(10.5); doc.text('Con tarjeta', M, y); y += 6; doc.setFont('helvetica', 'normal'); doc.setFontSize(10)
      for (const p of planes) { const x = Calculo.conPlan(t.total, p); doc.text(p.nombre, M, y); doc.text((x.cuotas > 1 ? x.cuotas + ' cuotas de ' + plata(x.cuota) + '  (' : '') + plata(x.total) + (x.cuotas > 1 ? ')' : ''), M + 50, y); y += 5.4 }
    }
    if (conf.validezPresupuesto) notas.push('Presupuesto válido por ' + conf.validezPresupuesto + ' días, sujeto a disponibilidad.')
  } else {
    const ps = Datos.lista('pago').filter((p) => p.ventaId === v.id && Calculo.pagoValido(p)); const s = ventaSaldo(v)
    for (const p of ps) tot((p.monto < 0 ? 'Devuelto ' : 'Pagó ') + (p.plan || NOMBRE_MEDIO[p.medio]).toLowerCase(), plata(Math.abs(p.monto)))
    if (!v.anulada && s.saldo > 0) tot('Queda en cuenta', plata(s.saldo), true)
    if (!v.anulada && v.vence && s.saldo > 0) notas.push('Saldo a pagar hasta el ' + fechaLarga(v.vence) + '.')
    if (v.anulada) { doc.setFont('helvetica', 'bold'); doc.setFontSize(16); doc.setTextColor(185, 28, 28); doc.text('ANULADA', M, y); y += 8 }
  }
  if (v.nota) notas.unshift(v.nota)
  if (conf.alias) notas.push('Alias para transferencias: ' + conf.alias)
  y += 4; doc.setFont('helvetica', 'normal'); doc.setFontSize(9.5); doc.setTextColor(...GRIS)
  for (const n of notas) { const ls = doc.splitTextToSize(n, W); doc.text(ls, M, y); y += 4.8 * ls.length }
  await cerrarPDF(doc, (pres ? 'Presupuesto ' : 'Venta ') + v.numero + (cli ? ' ' + cli.nombre : ''), 'Documento no válido como factura')
})

const pdfCuenta = conErrorPDF(async (c) => {
  const conf = Datos.config(); const { M, W, NEGRO, GRIS } = PDF; const der = 210 - M
  const movs = Calculo.movimientosCuenta(Datos.lista('venta').filter((v) => v.clienteId === c.id), Datos.lista('pago').filter((p) => p.clienteId === c.id))
  const k = Datos.cuenta(c.id); const hoy = hoyISO()
  // Los ultimos 60 movimientos; lo de antes va como saldo anterior.
  const ver = movs.slice(-60); const antes = movs.length > 60 ? movs[movs.length - 61].saldo : 0
  const doc = await nuevoPDF('Resumen de cuenta corriente', fechaLarga(hoy))
  let y = datosPDF(doc, 58, [['Cliente', c.nombre], ['DNI / CUIT', c.documento], ['Teléfono', c.telefono]]) + 3
  const vencido = k.deudas.filter((d) => d.vence && d.vence < hoy).reduce((s, d) => s + d.saldo, 0)
  doc.setFillColor(240, 241, 244); doc.roundedRect(M, y, W, 17, 2.5, 2.5, 'F'); doc.setFontSize(9.5); doc.setTextColor(...GRIS); doc.text(k.saldo < 0 ? 'Saldo a favor' : 'Saldo a pagar', M + 5, y + 6)
  doc.setFont('helvetica', 'bold'); doc.setFontSize(16); doc.setTextColor(...NEGRO); doc.text(plata(Math.abs(k.saldo)), M + 5, y + 13.2)
  if (vencido > 0) { doc.setFontSize(11); doc.setTextColor(185, 28, 28); doc.text('Vencido: ' + plata(vencido), der - 5, y + 10.6, { align: 'right' }) }
  y += 24
  const cab = () => { doc.setFont('helvetica', 'bold'); doc.setFontSize(9); doc.setTextColor(...GRIS); doc.text('Fecha', M, y); doc.text('Detalle', M + 24, y); doc.text('Debe', der - 58, y, { align: 'right' }); doc.text('Pagó', der - 29, y, { align: 'right' }); doc.text('Saldo', der, y, { align: 'right' }); y += 2.6; doc.setDrawColor(200, 204, 212); doc.line(M, y, der, y); y += 5; doc.setFont('helvetica', 'normal'); doc.setFontSize(9.5); doc.setTextColor(...NEGRO) }
  cab()
  if (antes) { doc.text('Saldo anterior', M + 24, y); doc.text(plata(antes), der, y, { align: 'right' }); y += 6 }
  for (const m of ver) {
    const txt = m.venta ? (m.venta.clase === 'cargo' ? m.venta.nota || 'Deuda anterior' : 'Venta N° ' + m.venta.numero + ': ' + resumenItems(m.venta)) : m.haber < 0 ? 'Devolución' : 'Pago, ' + NOMBRE_MEDIO[m.pago.medio].toLowerCase()
    const ls = doc.splitTextToSize(txt, 72).slice(0, 2)
    if (y + ls.length * 4.6 > 278) { doc.addPage(); y = 18; cab() }
    doc.text(Calculo.diaDe(m.fecha).split('-').reverse().join('/'), M, y); doc.text(ls, M + 24, y)
    const debe = m.debe + Math.max(0, -m.haber)
    if (debe) doc.text(plata(debe), der - 58, y, { align: 'right' })
    if (m.haber > 0) doc.text(plata(m.haber), der - 29, y, { align: 'right' })
    doc.text(plata(m.saldo), der, y, { align: 'right' }); y += 4.6 * ls.length + 1.8
  }
  if (!movs.length) { doc.text('Todavía no hay movimientos.', M, y); y += 6 }
  if (conf.alias && k.debe > 0) { if (y > 270) { doc.addPage(); y = 20 } y += 4; doc.setTextColor(...GRIS); doc.text('Podés transferir al alias ' + conf.alias, M, y) }
  await cerrarPDF(doc, 'Cuenta ' + c.nombre + ' ' + hoy, 'Resumen de cuenta, no válido como factura')
})
