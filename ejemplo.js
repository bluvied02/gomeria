'use strict'
// DATOS DE EJEMPLO para ?prueba: una gomeria inventada con tres meses de movimiento.
// Nombres, telefonos y precios son de mentira.

function cargarEjemplo () {
  // Azar siempre igual, para que la prueba se vea pareja en todos los aparatos.
  let semilla = 20261
  const azar = () => { semilla = (semilla * 16807) % 2147483647; return semilla / 2147483647 }
  const entre = (a, b) => a + Math.floor(azar() * (b - a + 1))
  const uno = (l) => l[Math.floor(azar() * l.length)]
  const hoy = hoyISO(); const dia = (n) => sumarDias(hoy, n)
  const ahora = new Date()
  const hora = (d, h, m) => { const t = new Date(d + 'T' + String(h).padStart(2, '0') + ':' + String(m).padStart(2, '0') + ':00'); return (t > ahora ? new Date(ahora.getTime() - entre(1, 50) * 60000) : t).toISOString() }
  const F = []; const add = (f) => { if (!f.id) f.id = uuid(); F.push(f); return f }

  add(Object.assign({}, CONFIG_INICIAL, { id: 'config', tipo: 'config', negocio: 'Gomería El Rodado', telefono: '351 5550100', direccion: 'Av. de Ejemplo 1234', localidad: 'Córdoba', alias: 'gomeria.ejemplo', vendedores: ['Nico', 'Dani'], limiteCuenta: 1500000 }))

  // --- productos: medida, marca, modelo, indice, costo, stock, minimo, uso
  const P = []
  const cub = (medida, marca, modelo, indice, costo, stock, minimo, uso, cond) => { const p = add({ tipo: 'producto', clase: 'cubierta', medida, marca, modelo, indice, costo, porcentaje: 35, precioFijo: false, precio: 0, minimo, uso: uso || 'Auto', condicion: cond || 'Nueva', nombre: '', codigo: '', ubicacion: 'Estante ' + entre(1, 6), nota: '', activo: true }); p._s = stock; P.push(p); return p }
  cub('165/70 R13', 'Fate', 'AR-35 Advance', '79T', 58000, 10, 4); cub('175/70 R13', 'Fate', 'AR-35 Advance', '82T', 61000, 14, 6); cub('175/70 R13', 'Firestone', 'F-700', '82T', 66000, 6, 4)
  cub('175/65 R14', 'Fate', 'Prestiva', '82T', 69000, 18, 8); cub('175/65 R14', 'Pirelli', 'P400 Evo', '82H', 89000, 8, 4); cub('175/65 R14', 'Linglong', 'Green-Max', '82T', 54000, 3, 4)
  cub('185/60 R14', 'Bridgestone', 'B250', '82H', 94000, 8, 4); cub('185/65 R14', 'Firestone', 'F-600', '86T', 78000, 4, 4); cub('185/60 R15', 'Pirelli', 'Cinturato P1', '88H', 112000, 10, 4); cub('185/65 R15', 'Fate', 'Maxisport 2', '88H', 84000, 12, 6)
  cub('195/55 R15', 'Goodyear', 'Assurance', '85H', 108000, 6, 4); cub('195/55 R15', 'Westlake', 'RP18', '85V', 71000, 8, 4); cub('195/65 R15', 'Michelin', 'Primacy 4', '91H', 139000, 4, 4); cub('205/55 R16', 'Pirelli', 'Cinturato P7', '91V', 146000, 8, 4); cub('205/55 R16', 'Fate', 'Maxisport 2', '91V', 109000, 12, 6); cub('205/60 R16', 'Bridgestone', 'Ecopia', '92H', 138000, 2, 4)
  cub('225/45 R17', 'Hankook', 'Ventus V12', '94Y', 158000, 4, 2); cub('225/65 R17', 'Goodyear', 'Wrangler', '102T', 189000, 4, 4, 'Camioneta / SUV'); cub('265/65 R17', 'Bridgestone', 'Dueler A/T', '112T', 248000, 8, 4, 'Camioneta / SUV'); cub('265/60 R18', 'Pirelli', 'Scorpion ATR', '110H', 289000, 4, 4, 'Camioneta / SUV')
  cub('225/70 R15C', 'Fate', 'Range Runner', '112R', 152000, 6, 4, 'Utilitario'); cub('195/75 R16C', 'Firestone', 'CV5000', '107R', 168000, 4, 4, 'Utilitario'); cub('295/80 R22.5', 'Fate', 'SR-200', '152M', 412000, 6, 4, 'Camión / colectivo'); cub('295/80 R22.5', 'Fate', 'DR-400', '', 190000, 3, 0, 'Camión / colectivo', 'Recapada')
  cub('90/90-18', 'Pirelli', 'City Demon', '51P', 38000, 6, 2, 'Moto'); cub('110/90-17', 'Pirelli', 'MT 60', '60P', 56000, 4, 2, 'Moto'); cub('185/70 R14', 'Fate', 'AR-35', '88T', 22000, 5, 0, 'Auto', 'Usada')
  const otro = (clase, nombre, precio, costo, stock, minimo, x) => { const p = add(Object.assign({ tipo: 'producto', clase, nombre, medida: '', marca: '', modelo: '', costo, porcentaje: costo ? Calculo.porcentajeDesdePrecio(costo, precio) : 0, precioFijo: true, precio, minimo, codigo: '', ubicacion: '', nota: '', activo: true }, x)); p._s = stock; P.push(p); return p }
  const coloc = otro('servicio', 'Colocación', 6000, 0, 0, 0); const balan = otro('servicio', 'Balanceo', 7000, 500, 0, 0); const aline = otro('servicio', 'Alineación', 28000, 0, 0, 0)
  const parche = otro('servicio', 'Reparación de pinchadura', 8000, 600, 0, 0); const rota = otro('servicio', 'Rotación', 12000, 0, 0, 0); const aux = otro('servicio', 'Auxilio en ruta', 35000, 0, 0, 0)
  const valv = otro('otro', 'Válvula tubeless', 1500, 450, 120, 30); otro('camara', 'Cámara', 24000, 15000, 6, 3, { medida: '90/90-18' }); otro('llanta', 'Llanta de chapa', 68000, 46000, 5, 0, { medida: '', modelo: 'R14' }); const bat = otro('bateria', 'Batería 12x65', 165000, 118000, 5, 2, { marca: 'Moura' }); const aceite = otro('lubricante', 'Aceite 10W40 4 L', 42000, 29000, 8, 4, { marca: 'YPF' })

  // --- proveedores
  const pr = [['Distribuidora Ruedas del Centro', 'Marcos', '351 5550201', 30], ['Neumáticos Mayorista Sur', 'Carla', '351 5550202', 45], ['Insumos del Taller', 'Beto', '351 5550203', 15]].map(([nombre, contacto, telefono, dias]) => add({ tipo: 'proveedor', nombre, contacto, telefono, dias, cuit: '', email: '', direccion: '', alias: 'mayorista.ejemplo', nota: '' }))

  // --- clientes
  const cli = [
    ['Juan Pérez', '351 5550301', 'Particular', [['AB123CD', 'VW Gol Trend 2015', '175/65 R14']]], ['María Gómez', '351 5550302', 'Particular', [['AC456EF', 'Fiat Cronos 2020', '185/60 R15']]], ['Transportes La Docta', '351 5550303', 'Transporte / flota', [['AD789GH', 'Scania R450', '295/80 R22.5'], ['AE012IJ', 'Mercedes Atego', '295/80 R22.5'], ['AF345KL', 'Iveco Daily', '195/75 R16C']], 60, 4000000],
    ['Lucas Fernández', '351 5550304', 'Particular', [['OPQ678', 'Renault Sandero', '185/65 R15']]], ['Taller Hermanos Ruiz', '351 5550305', 'Taller', [], 15], ['Sofía Romero', '351 5550306', 'Particular', [['AG901MN', 'Ford Focus', '205/55 R16']]], ['Remises Centro', '351 5550307', 'Empresa', [['NMB234', 'Chevrolet Corsa', '175/70 R13'], ['PLK567', 'Fiat Siena', '175/65 R14']], 30],
    ['Diego Martínez', '351 5550308', 'Particular', [['AH234OP', 'Toyota Hilux', '265/65 R17']]], ['Campo Los Álamos', '3543 555309', 'Campo', [['AI567QR', 'Ford Ranger', '265/65 R17']], 60], ['Paula Sánchez', '351 5550310', 'Particular', [['A012BCD', 'Honda Wave', '90/90-18']]], ['Martín Acosta', '351 5550311', 'Particular', [['JKL890', 'Peugeot 207', '185/65 R14']]], ['Valeria Torres', '351 5550312', 'Particular', [['AJ890ST', 'VW Amarok', '265/60 R18']]]
  ].map(([nombre, telefono, clase, vs, dias, limite]) => add({ tipo: 'cliente', nombre, telefono, clase, documento: '', email: '', direccion: '', localidad: 'Córdoba', contacto: '', nota: '', limite: limite || 0, dias: dias || 0, sinCuenta: false, vehiculos: vs.map(([patente, modelo, medida]) => ({ id: uuid(), patente, marca: '', modelo, medida, nota: '' })) }))

  // --- ventas de los ultimos 90 dias
  const precio = (p) => Calculo.precioProducto(p, 100)
  const item = (p, cantidad) => ({ id: uuid(), productoId: p.id, nombre: Calculo.nombreProducto(p), clase: p.clase, medida: p.medida, cantidad, precio: precio(p), costo: p.costo })
  const usado = new Map(); const planes = CONFIG_INICIAL.planes
  let num = 0
  const venta = (d, h, items, c, medio, x) => {
    x = x || {}
    const f = hora(d, h, entre(0, 59))
    const neto = items.reduce((s, i) => s + i.cantidad * i.precio, 0)
    const pl = medio === 'credito' ? Calculo.conPlan(neto, x.plan || uno(planes)) : null
    const plan = pl && planes.find((p) => p.cuotas === pl.cuotas)
    const v = add(Object.assign({ tipo: 'venta', clase: 'venta', numero: ++num, fecha: f, creado: f, clienteId: c ? c.id : null, vehiculoId: c && c.vehiculos.length ? (x.veh || c.vehiculos[0]).id : null, km: null, items, descuento: 0, recargo: pl ? pl.recargo : 0, nota: '', vendedor: uno(['Nico', 'Dani']), vence: medio === 'cuenta' ? x.vence || sumarDias(d, (c && c.dias) || 30) : null }, x.datos))
    for (const i of items) usado.set(i.productoId, (usado.get(i.productoId) || 0) + i.cantidad)
    if (medio !== 'cuenta') add({ tipo: 'pago', ventaId: v.id, clienteId: v.clienteId, fecha: f, creado: f, medio, monto: pl ? pl.total : neto, plan: plan ? plan.nombre : undefined, cuotas: pl ? pl.cuotas : undefined, recargo: pl ? pl.recargo : undefined, cheque: x.cheque })
    return v
  }
  const conMedida = (m) => uno(P.filter((p) => p.clase === 'cubierta' && p.medida === m && p.condicion !== 'Recapada')) || P[3]
  const comunes = P.filter((p) => p.clase === 'cubierta' && !['295/80 R22.5', '225/45 R17', '185/70 R14'].includes(p.medida))
  for (let n = -92; n <= 0; n++) {
    const d = dia(n); const sem = Calculo.aFecha(d).getDay()
    if (sem === 0 && n !== 0) continue
    const cuantas = n === 0 ? 4 : sem === 6 ? entre(2, 4) : entre(3, 6)
    for (let i = 0; i < cuantas; i++) {
      const h = 8 + Math.min(10, Math.floor(i * 10 / cuantas) + entre(0, 1)); const t = azar()
      const medio = uno(['efectivo', 'efectivo', 'transferencia', 'transferencia', 'debito', 'credito', 'credito'])
      if (t < 0.36) venta(d, h, [item(parche, 1)], null, uno(['efectivo', 'efectivo', 'transferencia']))
      else if (t < 0.5) venta(d, h, [item(aline, 1), item(balan, 4)], azar() < 0.5 ? uno(cli) : null, medio)
      else if (t < 0.56) venta(d, h, [azar() < 0.5 ? item(bat, 1) : item(aceite, 1)], null, medio)
      else if (t < 0.62) venta(d, h, [item(uno([rota, aux]), 1)], azar() < 0.5 ? uno(cli) : null, uno(['efectivo', 'transferencia']))
      else {
        const part = cli.filter((c) => c.vehiculos.length && c.clase === 'Particular'); const c = azar() < 0.6 ? uno(part) : null; const q = uno([1, 2, 2, 2, 4])
        venta(d, h, [item(c ? conMedida(c.vehiculos[0].medida) : uno(comunes), q), item(coloc, q), item(balan, q), item(valv, q)], c, medio)
      }
    }
  }
  // Una que toca recordarle la rotacion.
  venta(dia(-188), 10, [item(P[8], 4), item(coloc, 4)], cli[1], 'transferencia')

  // --- cuentas corrientes: vencidas, por vencer y con pagos a cuenta
  const pago = (c, d, monto, medio, x) => { const f = hora(d, 11, entre(0, 59)); return add(Object.assign({ tipo: 'pago', ventaId: null, clienteId: c.id, fecha: f, creado: f, medio, monto, nota: '' }, x)) }
  const camion = P.find((p) => p.medida === '295/80 R22.5' && p.condicion === 'Nueva')
  venta(dia(-75), 9, [item(camion, 4), item(coloc, 4)], cli[2], 'cuenta', { vence: dia(-15) }); pago(cli[2], dia(-20), 1500000, 'cheque', { cheque: { numero: '00451289', banco: 'Banco de ejemplo', fechaCobro: dia(1), titular: '', estado: 'cartera' } })
  venta(dia(-12), 15, [item(camion, 2), item(aux, 1)], cli[2], 'cuenta', { vence: dia(48), veh: cli[2].vehiculos[1] })
  venta(dia(-40), 10, [item(P[1], 2), item(coloc, 2), item(balan, 2)], cli[6], 'cuenta', { vence: dia(-10) }); venta(dia(-8), 16, [item(P[3], 2), item(coloc, 2)], cli[6], 'cuenta', { vence: dia(22), veh: cli[6].vehiculos[1] })
  venta(dia(-15), 12, [item(P[9], 2)], cli[4], 'cuenta', { vence: dia(0) }); venta(dia(-25), 17, [item(P[18], 4), item(aline, 1)], cli[8], 'cuenta', { vence: dia(35) }); pago(cli[8], dia(-3), 500000, 'transferencia')
  add({ tipo: 'venta', clase: 'cargo', clienteId: cli[10].id, monto: 45000, fecha: dia(-60), creado: hora(dia(-60), 9, 0), vence: dia(-30), nota: 'Saldo del cuaderno' })
  pago(cli[4], dia(-2), 240000, 'cheque', { cheque: { numero: '00118822', banco: 'Banco del Sur', fechaCobro: dia(25), titular: 'Repuestos Ruiz', estado: 'cartera' } })
  F.filter((f) => f.tipo === 'venta' && f.clase === 'venta').sort((a, b) => a.fecha.localeCompare(b.fecha)).forEach((v, i) => { v.numero = i + 1 })
  // --- presupuestos
  ;[[cli[7], [item(P[18], 4), item(coloc, 4), item(balan, 4)], -2], [cli[11], [item(P[19], 4), item(aline, 1)], -5], [null, [item(P[13], 2)], 0]].forEach(([c, items, d], i) => { const f = hora(dia(d), 11 + i, 20); add({ tipo: 'venta', clase: 'presupuesto', numero: i + 1, fecha: f, creado: f, clienteId: c ? c.id : null, vehiculoId: c && c.vehiculos[0] ? c.vehiculos[0].id : null, km: null, items, descuento: 0, recargo: 0, nota: '', vendedor: 'Nico' }) })

  // --- compras: lo que se vendio se fue reponiendo
  const mov = (p, cantidad, motivo, fecha, compraId) => add({ tipo: 'movstock', productoId: p.id, cantidad, motivo, fecha, creado: fecha + 'T11:00:00.000Z', compraId })
  const entraron = new Map()
  ;[[-60, 0], [-38, 1], [-18, 0], [-6, 1], [-4, 2]].forEach(([d, quien], k) => {
    const its = P.filter((p) => (quien === 2 ? p.clase !== 'cubierta' && p.clase !== 'servicio' : p.clase === 'cubierta' && p.condicion === 'Nueva') && (usado.get(p.id) || 0) >= 4).filter((p, i) => quien === 2 || i % 2 === quien).map((p) => ({ productoId: p.id, nombre: Calculo.nombreProducto(p), clase: p.clase, medida: p.medida, cantidad: Math.max(4, Math.ceil((usado.get(p.id) || 0) / 4)), costo: p.costo }))
    if (!its.length) return
    const total = Calculo.r2(its.reduce((s, i) => s + i.cantidad * i.costo, 0))
    const c = add({ tipo: 'compra', proveedorId: pr[quien].id, fecha: dia(d), creado: dia(d) + 'T11:00:00.000Z', factura: 'A 0003-0000' + (4410 + k * 37), items: its, total, vence: sumarDias(dia(d), [30, 45, 4][quien]) })
    for (const i of its) { mov(P.find((p) => p.id === i.productoId), i.cantidad, 'compra', dia(d), c.id); entraron.set(i.productoId, (entraron.get(i.productoId) || 0) + i.cantidad) }
    if (d < -30) add({ tipo: 'gasto', categoria: 'Proveedores', concepto: 'Pago a ' + pr[quien].nombre, monto: d === -60 ? total : Calculo.r2(Math.round(total * 0.6 / 1000) * 1000), medio: 'transferencia', fecha: dia(d + 28), creado: hora(dia(d + 28), 13, 0), proveedorId: pr[quien].id, pagoProveedor: true, compraId: c.id })
  })
  for (const p of P) if (p.clase !== 'servicio') mov(p, p._s + (usado.get(p.id) || 0) - (entraron.get(p.id) || 0), 'inicial', dia(-190))

  // --- gastos fijos y del dia a dia
  const fijos = [['Alquiler del local', 'Alquiler', 650000, 5], ['Luz', 'Luz, agua y gas', 145000, 18], ['Internet', 'Internet y teléfono', 38000, 12], ['Contador', 'Impuestos y contador', 90000, 10], ['Sueldo de Dani', 'Sueldos', 900000, 4]].map(([nombre, categoria, monto, d]) => add({ tipo: 'fijo', nombre, categoria, monto, dia: d }))
  for (const k of [-2, -1, 0]) {
    const mes = Calculo.sumarMeses(hoy.slice(0, 7), k)
    for (const f of fijos) { const d = mes + '-' + String(f.dia).padStart(2, '0'); if (d > hoy || (k === 0 && f.nombre === 'Luz')) continue; add({ tipo: 'gasto', categoria: f.categoria, concepto: f.nombre, monto: f.monto, medio: 'transferencia', fecha: d, creado: hora(d, 12, 0), fijoId: f.id, periodo: mes }) }
  }
  for (let n = -88; n <= 0; n += entre(2, 5)) { const [concepto, categoria, a, b] = uno([['Nafta', 'Combustible', 20, 45], ['Parches y solución', 'Insumos del taller (parches, plomos)', 15, 40], ['Plomos de balanceo', 'Insumos del taller (parches, plomos)', 12, 30], ['Almuerzo', 'Comida', 9, 18], ['Artículos de limpieza', 'Otros', 6, 15]]); add({ tipo: 'gasto', categoria, concepto, monto: entre(a, b) * 1000, medio: 'efectivo', fecha: dia(n), creado: hora(dia(n), 13, entre(0, 59)) }) }

  // --- la caja: se cerro ayer (o el ultimo dia que se abrio)
  let ult = -1; while (Calculo.aFecha(dia(ult)).getDay() === 0) ult--
  const de = (t) => F.filter((f) => f.tipo === t)
  const inicio = new Date(dia(ult - 1) + 'T20:30:00').toISOString(); const fin = new Date(dia(ult) + 'T20:30:00').toISOString()
  add({ tipo: 'cierre', fecha: dia(ult - 1), creado: inicio, fondo: 0, entro: 0, salio: 0, movs: 0, esperado: 50000, contado: 50000, diferencia: 0, queda: 50000, retirado: 0, nota: '', quien: 'Nico' })
  const e = Calculo.efectivoEnCaja(de('cierre'), de('pago').filter((x) => x.creado <= fin), de('gasto').filter((x) => x.creado <= fin), [])
  add({ tipo: 'cierre', fecha: dia(ult), creado: fin, fondo: e.fondo, entro: e.entro, salio: e.salio, movs: 0, esperado: e.esperado, contado: e.esperado - 500, diferencia: -500, queda: 50000, retirado: Calculo.r2(e.esperado - 50500), nota: '', quien: 'Dani' })
  for (const p of P) delete p._s
  Datos.guardarVarias(F)
}
