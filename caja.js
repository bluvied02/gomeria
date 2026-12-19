'use strict'
// CAJA: cuanto efectivo tiene que haber ahora, lo que entro y salio cada dia,
// los retiros del dueño y el cierre (contar, ver si falta o sobra, y dejar el fondo).

VISTAS.caja = function (main) {
  const hoy = hoyISO(); const dia = APP.filtros.cajaDia || hoy
  const pagos = Datos.lista('pago'); const gastos = Datos.lista('gasto'); const movs = Datos.lista('movcaja'); const cierres = Datos.lista('cierre')
  const c = Calculo.caja(pagos, gastos, movs, dia)
  const e = Calculo.efectivoEnCaja(cierres, pagos, gastos, movs)
  const mover = (n) => { APP.filtros.cajaDia = sumarDias(dia, n); pintar() }
  const hora = (x) => String(x.creado || x.fecha)
  const filas = [...c.pagos.map((p) => ({ h: hora(p), n: () => filaCobro(p) })), ...c.gastos.map((g) => ({ h: hora(g), n: () => filaGasto(g) })), ...c.movcaja.map((m) => ({ h: hora(m), n: () => filaMovcaja(m) })),
    ...cierres.filter((x) => Calculo.diaDe(x.creado) === dia).map((x) => ({ h: hora(x), n: () => filaCierre(x) }))].sort((a, b) => b.h.localeCompare(a.h))
  const medios = Calculo.MEDIOS.filter((m) => c.entro[m] || c.salio[m])
  poner(main, cabecera('Caja', null, el('button', { clase: 'btn', onclick: () => moverCaja() }, icono('retiro'), 'Retiro / ingreso'), el('button', { clase: 'btn primario', onclick: cerrarCaja }, icono('ok'), 'Cerrar caja')),
    el('div', { clase: 'tarjeta efectivo' }, el('div', {}, el('div', { clase: 'r' }, 'Efectivo que tiene que haber ahora'), el('div', { clase: 'v num' }, plata(e.esperado))),
      el('div', { clase: 'sub' }, e.ultimo ? 'Desde el cierre del ' + fechaHora(e.ultimo.creado) + ', que quedó con ' + plata(e.fondo) : 'Todavía no se cerró ninguna caja')),
    navegar(dia === hoy ? 'Hoy, ' + fechaCorta(dia) : fechaCorta(dia), () => mover(-1), () => mover(1), dia < hoy),
    el('div', { clase: 'grilla', estilo: { marginBottom: '12px' } }, el('div', { clase: 'tarjeta' }, el('h2', {}, 'Por forma de pago'),
      medios.length ? el('table', { clase: 'tabla' }, el('thead', {}, el('tr', {}, el('th', {}, ''), el('th', { clase: 'num' }, 'Entró'), el('th', { clase: 'num' }, 'Salió'))), el('tbody', {}, medios.map((m) => el('tr', {}, el('td', {}, NOMBRE_MEDIO[m]), el('td', { clase: 'num' }, plata(c.entro[m])), el('td', { clase: 'num' }, c.salio[m] ? '-' + plata(c.salio[m]) : '—'))))) : el('p', { clase: 'sub' }, 'Sin movimientos.')),
      el('div', { clase: 'tarjeta' }, el('h2', {}, 'Total del día'), fila('Entró', plata(c.totalEntro)), fila('Gastos y pagos', c.totalSalio ? '-' + plata(c.totalSalio) : plata(0)), c.movs ? fila('Retiros e ingresos', plata(c.movs)) : null, fila('Quedó', plata(c.neto), 'total'))),
    filas.length ? listaLarga(filas, (x) => x.n()) : vacio('No hubo movimientos este día.', 'caja'))
}
// En la caja importa de que venta es y a que hora.
function filaCobro (p) {
  const v = p.ventaId && Datos.get(p.ventaId)
  return el('button', { clase: 'item' + (Calculo.pagoValido(p) ? '' : ' inactivo'), onclick: () => verPago(p) }, el('div', { clase: 'ico-lista' + (p.monto < 0 ? ' gasto' : '') }, icono(ICONO_MEDIO[p.medio] || 'plata')),
    el('div', { clase: 'cuerpo' }, el('b', {}, v ? (p.monto < 0 ? 'Devolución: ' : '') + (resumenItems(v) || 'Venta N° ' + v.numero) : 'Pago de ' + nombreCliente(p.clienteId)), el('span', { clase: 'sub' }, [horaCorta(p.creado), p.plan || NOMBRE_MEDIO[p.medio], v ? 'Venta N° ' + v.numero : 'cuenta corriente', v && p.clienteId ? nombreCliente(p.clienteId) : null].filter(Boolean).join(' · '))),
    el('div', { clase: 'fin num' }, el('b', { clase: p.monto < 0 ? 'rojo' : '' }, plata(p.monto))))
}
function filaMovcaja (m) {
  return el('button', { clase: 'item', onclick: () => moverCaja(m) }, el('div', { clase: 'ico-lista' + (m.monto < 0 ? ' gasto' : '') }, icono('retiro')), el('div', { clase: 'cuerpo' }, el('b', {}, m.monto < 0 ? 'Retiro' : 'Ingreso de plata'), el('span', { clase: 'sub' }, [fechaCorta(m.fecha), m.nota].filter(Boolean).join(' · '))), el('div', { clase: 'fin num' }, el('b', { clase: m.monto < 0 ? 'rojo' : '' }, plata(m.monto))))
}
function textoDiferencia (d) { return Math.abs(d) < 0.01 ? 'Cerró justo' : d > 0 ? 'Sobraron ' + plata(d) : 'Faltaron ' + plata(-d) }
function filaCierre (c) {
  return el('button', { clase: 'item', onclick: () => verCierre(c) }, el('div', { clase: 'ico-lista' }, icono('candado')), el('div', { clase: 'cuerpo' }, el('b', {}, 'Cierre de caja'), el('span', { clase: 'sub ' + (Math.abs(c.diferencia) < 0.01 ? '' : c.diferencia < 0 ? 'rojo' : 'ambar') }, horaCorta(c.creado) + ' · ' + textoDiferencia(c.diferencia))), el('div', { clase: 'fin num' }, el('b', {}, plata(c.contado))))
}
function verCierre (c) {
  const ultimo = Datos.lista('cierre').every((x) => x.creado <= c.creado)
  const h = hoja({ titulo: 'Cierre del ' + fechaHora(c.creado), foco: false, cuerpo: [el('div', { clase: 'totales' }, fila('Había al empezar', plata(c.fondo)), fila('Entró en efectivo', plata(c.entro)), fila('Gastos en efectivo', '-' + plata(c.salio)), fila('Retiros e ingresos', plata(c.movs)), fila('Tenía que haber', plata(c.esperado), 'total')), el('div', { clase: 'totales' }, fila('Se contó', plata(c.contado)), fila(textoDiferencia(c.diferencia), plata(c.diferencia), c.diferencia < -0.01 ? 'rojo' : ''), fila('Se retiró', plata(c.retirado)), fila('Quedó en la caja', plata(c.queda), 'total')), c.quien ? el('p', { clase: 'sub' }, 'Cerró ' + c.quien) : null, c.nota ? el('div', { clase: 'aviso' }, c.nota) : null], pie: [ultimo && esDuenio() ? el('button', { clase: 'btn peligro', onclick: async () => { if (await confirmar('Deshacer el cierre', 'La caja sigue como si no se hubiera cerrado.', 'Deshacer', true)) { Datos.borrar(c.id); h.cerrar() } } }, 'Deshacer') : null, el('button', { clase: 'btn primario', onclick: () => h.cerrar() }, 'Listo')] })
}

// Plata que sale (retiro del dueño, al banco) o que se pone (cambio). No es gasto ni venta.
function moverCaja (base) {
  const m = base || {}
  const que = botonesElegir([{ valor: 'retiro', texto: 'Saco plata' }, { valor: 'ingreso', texto: 'Pongo plata' }], m.monto > 0 ? 'ingreso' : 'retiro')
  const monto = entradaPlata(m.monto ? Math.abs(m.monto) : '', { clase: 'num plata-grande' }); const nota = entrada(m.nota, { placeholder: 'Ej.: retiro, depósito al banco, cambio' })
  const h = hoja({
    titulo: m.id ? 'Movimiento de caja' : 'Retiro o ingreso',
    cuerpo: [el('div', { clase: 'campo' }, 'Qué hacés', que), campo('Cuánto (efectivo)', monto), campo('Detalle', nota), el('p', { clase: 'sub' }, 'No cuenta como gasto: solo cambia el efectivo de la caja.'), m.id ? el('button', { clase: 'btn peligro chico', onclick: async () => { if (await confirmar('Borrar', '¿Borrar este movimiento?', 'Borrar', true)) { Datos.borrar(m.id); h.cerrar() } } }, icono('basura'), 'Borrar') : null],
    pie: [el('button', { clase: 'btn', onclick: () => h.cerrar() }, 'Cancelar'), el('button', { clase: 'btn primario', onclick: unaVez(() => {
      const n = Calculo.r2(monto.valor())
      if (!(n > 0)) { toast('Poné cuánto.', 'mal'); return false }
      Datos.guardar(Object.assign({}, m, { tipo: 'movcaja', monto: que.valor() === 'retiro' ? -n : n, nota: nota.value.trim(), fecha: m.fecha || hoyISO() })); h.cerrar(); toast('Anotado', 'ok')
    }) }, 'Guardar')]
  })
}

function cerrarCaja () {
  const calcular = () => Calculo.efectivoEnCaja(Datos.lista('cierre'), Datos.lista('pago'), Datos.lista('gasto'), Datos.lista('movcaja'))
  const e = calcular()
  const BILLETES = [20000, 10000, 2000, 1000, 500, 200, 100]
  const cant = new Map()
  const contado = entradaPlata('', { clase: 'num plata-grande' }); const queda = entradaPlata('', { placeholder: 'Cambio para mañana' }); const nota = entrada('')
  const zona = el('div', {})
  const conf = Datos.config()
  const quien = (conf.vendedores || []).length ? selector(['', ...conf.vendedores], leerLocal(PRE + 'vendedor', '') || '') : null
  const ver = () => { const n = contado.valor(); if (!Number.isFinite(n)) return limpiar(zona); const d = Calculo.r2(n - e.esperado); poner(zona, el('div', { clase: 'aviso ' + (Math.abs(d) < 0.01 ? 'ok' : d < 0 ? 'mal' : 'alerta') }, el('b', {}, textoDiferencia(d)), 'Tenía que haber ' + plata(e.esperado) + '.')) }
  contado.addEventListener('input', ver)
  const billetes = el('div', { clase: 'billetes' }, BILLETES.map((b) => { const i = entrada('', { inputmode: 'numeric', clase: 'chico-num', placeholder: '0' }); i.addEventListener('input', () => { cant.set(b, Math.max(0, Math.round(aNumero(i.value) || 0))); contado.value = formatoEntrada([...cant].reduce((s, [v, n]) => s + v * n, 0)); ver() }); return el('label', {}, el('span', { clase: 'num' }, plata(b)), i) }))
  const h = hoja({
    titulo: 'Cerrar caja', completa: true, foco: false,
    cuerpo: [el('p', { clase: 'tenue' }, 'Contá el efectivo del cajón y poné el total. Recién ahí te digo si falta o sobra.'), el('details', { clase: 'detalles' }, el('summary', {}, 'Contar por billetes'), billetes), campo('Efectivo contado', contado), zona, campo('Cuánto dejás en la caja', queda, 'El resto lo retirás. Vacío = no dejás nada.'), quien ? campo('Quién cierra', quien) : null, campo('Nota', nota)],
    pie: [el('button', { clase: 'btn', onclick: () => h.cerrar() }, 'Cancelar'), el('button', { clase: 'btn primario', onclick: unaVez(() => {
      const n = Calculo.r2(contado.valor()); const q = Calculo.r2(queda.valor() || 0)
      if (!(contado.valor() >= 0)) { toast('Poné cuánto contaste.', 'mal'); return false }
      if (q > n) { toast('No podés dejar más de lo que contaste.', 'mal'); return false }
      const x = calcular() // por si entro algo mientras contaban
      Datos.guardar({ tipo: 'cierre', fecha: hoyISO(), fondo: x.fondo, entro: x.entro, salio: x.salio, movs: x.movs, esperado: x.esperado, contado: n, diferencia: Calculo.r2(n - x.esperado), queda: q, retirado: Calculo.r2(n - q), nota: nota.value.trim(), quien: quien ? quien.value : '' })
      h.cerrar(); toast('Caja cerrada. ' + textoDiferencia(Calculo.r2(n - x.esperado)), 'ok', 5)
    }) }, 'Cerrar la caja')]
  })
}
