'use strict'
// GOMERIA: arranque, entrar, menu, inicio y buscador.
//
// Archivos: calculo.js (las cuentas), comun.js (piezas de pantalla), datos.js
// (donde se guarda), ejemplo.js (datos de mentira para ?prueba), y una parte por
// seccion: vender.js, ventas.js, stock.js, clientes.js, cuentas.js,
// proveedores.js, gastos.js, caja.js, informes.js, ajustes.js y pdf.js.

const VERSION_APP = '1.0'
const APP = { vista: 'inicio', listo: false, email: null, filtros: {}, textos: {}, pendiente: false }

// duenio: true = no se ve en el modo mostrador.
const SECCIONES = [
  { id: 'inicio', nombre: 'Inicio', icono: 'inicio' },
  { id: 'vender', nombre: 'Vender', icono: 'vender' },
  { id: 'ventas', nombre: 'Ventas y presupuestos', corto: 'Ventas', icono: 'recibo' },
  { id: 'stock', nombre: 'Cubiertas y stock', corto: 'Stock', icono: 'cubierta' },
  { id: 'clientes', nombre: 'Clientes', icono: 'cliente' },
  { id: 'cuentas', nombre: 'Cuentas corrientes', corto: 'Cuentas', icono: 'cuenta' },
  { id: 'proveedores', nombre: 'Proveedores', corto: 'Proveed.', icono: 'camion', duenio: true },
  { id: 'gastos', nombre: 'Gastos', icono: 'gasto' },
  { id: 'caja', nombre: 'Caja', icono: 'caja' },
  { id: 'informes', nombre: 'Informes', icono: 'informe', duenio: true },
  { id: 'ajustes', nombre: 'Ajustes', icono: 'ajustes', duenio: true }
]
const VISTAS = {} // cada seccion se anota: VISTAS.stock = (main) => ...

// --- modo mostrador -----------------------------------------------------------------------------
// En la compu del mostrador se pueden esconder costos, ganancias, proveedores,
// informes y ajustes. Para volver hace falta la clave del dueño.
// Es una traba de pantalla para el dia a dia, no una caja fuerte.
const enMostrador = () => !!leerLocal(PRE + 'mostrador', false) && !!Datos.config().claveDuenio
const esDuenio = () => !enMostrador()
const seccionesVisibles = () => SECCIONES.filter((s) => !s.duenio || esDuenio())
const huellaClave = (c) => sha256('gomeria:' + c)
async function activarMostrador () {
  if (!Datos.config().claveDuenio && !(await ponerClaveDuenio())) return
  guardarLocal(PRE + 'mostrador', true)
  toast('Modo mostrador: se ocultan costos y ganancias', 'ok', 4)
  irA('inicio')
}
function salirMostrador () {
  const clave = el('input', { type: 'password', inputmode: 'numeric', autocomplete: 'off' })
  const error = el('div', { clase: 'error' })
  const entrar = async () => {
    if (await huellaClave(clave.value) !== Datos.config().claveDuenio) { error.textContent = 'No es esa clave.'; clave.select(); return }
    guardarLocal(PRE + 'mostrador', false)
    h.cerrar(); pintar()
  }
  clave.addEventListener('keydown', (ev) => { if (ev.key === 'Enter') entrar() })
  const h = hoja({ titulo: 'Entrar como dueño', cuerpo: [campo('Clave del dueño', clave), error], pie: [el('button', { clase: 'btn', onclick: () => h.cerrar() }, 'Volver'), el('button', { clase: 'btn primario', onclick: entrar }, 'Entrar')] })
}
function ponerClaveDuenio () {
  return new Promise((ok) => {
    let res = false
    const p1 = el('input', { type: 'password', inputmode: 'numeric', autocomplete: 'new-password', placeholder: '4 a 8 números' })
    const p2 = el('input', { type: 'password', inputmode: 'numeric', autocomplete: 'new-password' })
    const error = el('div', { clase: 'error' })
    const h = hoja({
      titulo: 'Clave del dueño',
      cuerpo: [el('p', { clase: 'tenue' }, 'Con esta clave se sale del modo mostrador y se vuelven a ver costos, ganancias y ajustes.'), campo('Clave nueva', p1), campo('Otra vez', p2), error],
      pie: [el('button', { clase: 'btn', onclick: () => h.cerrar() }, 'Cancelar'), el('button', { clase: 'btn primario', onclick: async () => {
        if (!/^\d{4,8}$/.test(p1.value)) { error.textContent = 'Tiene que ser de 4 a 8 números.'; return }
        if (p1.value !== p2.value) { error.textContent = 'No son iguales.'; return }
        Datos.guardar(Object.assign(Datos.config(), { claveDuenio: await huellaClave(p1.value) }))
        res = true; h.cerrar()
      } }, 'Guardar')],
      alCerrar: () => ok(res)
    })
  })
}

// --- arranque ---------------------------------------------------------------------------------
async function arrancar () {
  aplicarTema()
  if ('serviceWorker' in navigator && !PRUEBA && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {})
  try { await Nubes.iniciar() } catch (e) {
    if (e.message === 'falta_nube') return pantallaMensaje('Falta conectar la nube', 'Todavía no está configurado dónde se guardan los datos. Mientras tanto se puede probar con datos de ejemplo.', el('a', { clase: 'btn primario ancho grande', href: '?prueba' }, 'Ver la prueba'))
    return pantallaMensaje('Sin conexión', 'Para entrar la primera vez hace falta internet.', el('button', { clase: 'btn primario ancho grande', onclick: () => location.reload() }, 'Probar de nuevo'))
  }
  if (/type=recovery/.test(location.hash)) return pantallaNuevaClave()
  try { await Datos.cargarLocal() } catch (e) {
    return pantallaMensaje('No se puede guardar en este navegador', 'Si está en modo incógnito o privado, abrilo en una ventana común.')
  }
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {})
  let email = null
  try { email = await Nubes.sesion() } catch (e) {}
  if (!email) return pantallaEntrar()
  entrarApp(email)
}

function entrarApp (email) {
  APP.email = email
  if (PRUEBA && !Datos.fichas.size) cargarEjemplo()
  APP.listo = true
  Datos.alCambiar((deLaNube) => {
    // Las fichas abiertas (cliente, proveedor...) se ponen al dia solas.
    for (const h of HOJAS.slice()) if (h.ver && !h.cerrado) h.ver()
    // Si llega algo de otro aparato mientras estan escribiendo, se redibuja al terminar.
    const a = document.activeElement
    const escribiendo = a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName) && document.getElementById('main') && document.getElementById('main').contains(a)
    if (deLaNube && (escribiendo || APP.vista === 'ajustes')) { APP.pendiente = true; return }
    pintar()
  })
  document.addEventListener('focusout', () => setTimeout(() => {
    const a = document.activeElement
    if (APP.pendiente && APP.vista !== 'ajustes' && !(a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName))) pintar()
  }, 200))
  armarApp()
  Datos.sincronizar()
}

function pantallaEntrar (mensaje) {
  const email = el('input', { type: 'email', autocomplete: 'username', placeholder: 'tu@email.com', inputmode: 'email' })
  const clave = el('input', { type: 'password', autocomplete: 'current-password', placeholder: 'Contraseña' })
  const error = el('div', { clase: 'error' }, mensaje || '')
  email.value = leerLocal('gom.email', '') || ''
  const boton = el('button', { clase: 'btn primario ancho grande' }, 'Entrar')
  const entrar = async () => {
    error.textContent = ''
    boton.disabled = true
    boton.textContent = 'Entrando…'
    try {
      const quien = email.value.trim().toLowerCase()
      await Nubes.entrar(quien, clave.value)
      guardarLocal('gom.email', quien)
      // Si antes entro otra cuenta en este navegador, no se mezclan los datos.
      if (leerLocal('gom.cuenta', null) !== quien) { await Datos.borrarLocal(); guardarLocal('gom.cuenta', quien) }
      boton.textContent = 'Trayendo los datos…'
      try { await Datos.traer() } catch (e) {}
      entrarApp(quien)
    } catch (e) {
      error.textContent = /invalid/i.test(e.message || '') ? 'Email o contraseña incorrectos.' : textoError(e)
    } finally {
      boton.disabled = false
      boton.textContent = 'Entrar'
    }
  }
  boton.addEventListener('click', entrar)
  clave.addEventListener('keydown', (ev) => { if (ev.key === 'Enter') entrar() })
  const olvide = async () => {
    if (!email.value.trim()) { error.textContent = 'Escribí tu email y tocá de nuevo.'; return }
    const r = await Nubes.recuperarClave(email.value.trim())
    error.textContent = r && r.error ? textoError(r.error) : 'Te mandamos un mail para crear una contraseña nueva.'
  }
  poner($app, el('div', { clase: 'entrar' },
    el('img', { clase: 'logo', src: 'icono-192.png', alt: '' }),
    el('h1', {}, Datos.config().negocio),
    el('p', {}, 'Entrá con tu email y contraseña.'),
    campo('Email', email), campo('Contraseña', clave),
    error, boton,
    el('p', { estilo: { marginTop: '16px', textAlign: 'center' } }, el('a', { href: '#', onclick: (ev) => { ev.preventDefault(); olvide() } }, 'Me olvidé la contraseña')),
    el('div', { estilo: { marginTop: '10px' } }, botonInstalar('suave'))))
  ;(email.value ? clave : email).focus()
}

function pantallaNuevaClave () {
  const clave = el('input', { type: 'password', autocomplete: 'new-password', placeholder: 'Contraseña nueva (8 o más)' })
  const error = el('div', { clase: 'error' })
  const guardar = async () => {
    if (clave.value.length < 8) { error.textContent = 'Tiene que tener 8 o más caracteres.'; return }
    try { await Nubes.nuevaClave(clave.value) } catch (e) { error.textContent = textoError(e); return }
    history.replaceState(null, '', location.pathname)
    location.reload()
  }
  poner($app, el('div', { clase: 'entrar' }, el('h1', {}, 'Contraseña nueva'), el('p', {}, 'Elegí la contraseña con la que vas a entrar.'),
    campo('Contraseña nueva', clave), error, el('button', { clase: 'btn primario ancho grande', onclick: guardar }, 'Guardar')))
}

// --- armazon: menu al costado (compu) o abajo (celular) -----------------------------------------
function armarApp () {
  poner($app, el('div', { clase: 'app' }, el('nav', { clase: 'lado', id: 'lado' }), el('main', { id: 'main' })), el('nav', { clase: 'tabbar', id: 'tabbar' }))
  pintar()
}

function insignias () {
  return Datos.hecho('insignias.' + hoyISO(), () => {
    const hoy = hoyISO()
    let vencidos = 0
    for (const c of Datos.cuentas().values()) for (const d of c.deudas) if (d.vence && d.vence < hoy) vencidos++
    const st = Datos.stock()
    let bajos = 0
    for (const p of Datos.lista('producto')) if (faltaReponer(p, st)) bajos++
    const prov = deudasProveedoresVencidas(hoy).length
    const fijos = Calculo.fijosPendientes(Datos.lista('fijo'), Datos.lista('gasto'), hoy.slice(0, 7)).filter((f) => f.vence <= hoy).length
    return { cuentas: vencidos, stock: bajos, proveedores: prov, gastos: fijos }
  })
}

function irA (vista, filtro) {
  const s = SECCIONES.find((x) => x.id === vista)
  if (s && s.duenio && !esDuenio()) vista = 'inicio'
  APP.vista = vista
  if (filtro) APP.filtros[vista] = filtro
  window.scrollTo(0, 0)
  pintar()
}

function pintar () {
  const main = document.getElementById('main')
  if (!main) return
  APP.pendiente = false
  if (!seccionesVisibles().some((s) => s.id === APP.vista)) APP.vista = 'inicio'
  // Si estaban escribiendo en un buscador, el cursor queda donde estaba.
  const a = document.activeElement
  const foco = a && main.contains(a) && a.dataset && a.dataset.foco ? { clave: a.dataset.foco, pos: a.selectionStart } : null
  const ins = insignias()
  const conf = Datos.config()
  document.title = conf.negocio
  const insignia = (n) => n ? el('span', { clase: 'insignia' }, n) : null
  poner(document.getElementById('lado'),
    el('div', { clase: 'marca' }, el('img', { src: 'icono-192.png', alt: '' }), el('span', {}, conf.negocio)),
    el('button', { clase: 'btn primario nuevo', onclick: () => irA('vender') }, icono('vender'), 'Vender'),
    seccionesVisibles().filter((s) => s.id !== 'vender').map((s) => el('button', { clase: APP.vista === s.id ? 'activo' : '', onclick: () => irA(s.id) }, icono(s.icono), s.nombre, insignia(ins[s.id]))),
    el('div', { clase: 'pie-lado' },
      esDuenio() ? null : el('button', { onclick: salirMostrador }, icono('candado'), 'Entrar como dueño'),
      el('div', { clase: 'sub' }, 'Versión ' + VERSION_APP + (PRUEBA ? ' · prueba' : ''))))
  const abajo = ['inicio', 'stock', 'vender', 'clientes']
  const enMas = !abajo.includes(APP.vista)
  const actual = SECCIONES.find((s) => s.id === APP.vista)
  const boton = (id) => { const s = SECCIONES.find((x) => x.id === id); return el('button', { clase: APP.vista === id ? 'activo' : '', onclick: () => irA(id) }, icono(s.icono), s.corto || s.nombre, insignia(ins[id])) }
  poner(document.getElementById('tabbar'), boton('inicio'), boton('stock'),
    el('button', { clase: 'escanear' + (APP.vista === 'vender' ? ' activo' : ''), onclick: () => irA('vender') }, el('span', { clase: 'bola' }, icono('vender')), 'Vender'),
    boton('clientes'),
    el('button', { clase: enMas ? 'activo' : '', onclick: menuMas }, icono(enMas ? actual.icono : 'mas'), enMas ? (actual.corto || actual.nombre) : 'Más', insignia(ins.cuentas + ins.gastos + (esDuenio() ? ins.proveedores : 0))))
  const arriba = el('div', { clase: 'arriba' },
    el('div', { clase: 'quien' }, el('div', { clase: 'negocio' }, conf.negocio), el('div', { clase: 'sub' }, fechaCorta(hoyISO()) + (esDuenio() ? '' : ' · mostrador'))),
    el('button', { clase: 'btn-ico', 'aria-label': 'Buscar', onclick: buscarTodo }, icono('buscar')),
    el('button', { id: 'conexion', clase: 'conexion', onclick: () => Datos.sincronizar().then(() => toast(PRUEBA ? 'Es la prueba: los datos quedan solo en este navegador.' : Datos.estado === 'off' ? 'Sin señal: lo anotado queda guardado y sube cuando vuelva.' : 'Todo guardado en la nube', Datos.estado === 'off' ? 'mal' : 'ok')) }))
  pintarConexion(arriba.querySelector('#conexion'))
  const cuerpo = el('div', { clase: 'vista-' + APP.vista })
  poner(main, arriba, cuerpo)
  ;(VISTAS[APP.vista] || VISTAS.inicio)(cuerpo)
  if (foco) { const i = main.querySelector('[data-foco="' + foco.clave + '"]'); if (i) { i.focus(); try { i.setSelectionRange(foco.pos, foco.pos) } catch (e) {} } }
}

function menuMas () {
  const ins = insignias()
  const sub = {
    cuentas: ins.cuentas ? cuantos(ins.cuentas, 'venta vencida sin pagar', 'ventas vencidas sin pagar') : 'Quién te debe, pagos y cheques',
    proveedores: ins.proveedores ? cuantos(ins.proveedores, 'pago vencido', 'pagos vencidos') : 'Compras, lo que debés y pagos',
    gastos: ins.gastos ? cuantos(ins.gastos, 'gasto fijo sin pagar', 'gastos fijos sin pagar') : 'Alquiler, sueldos, insumos…',
    ventas: 'Todo lo vendido y los presupuestos', caja: 'Lo de hoy, retiros y cierre', informes: 'Ganancia del mes y lo más vendido', ajustes: 'Datos, cuotas, respaldo'
  }
  const items = seccionesVisibles().filter((s) => sub[s.id]).map((s) => ({ id: s.id, nombre: s.nombre, icono: s.icono, sub: sub[s.id], clase: ins[s.id] ? 'con-alerta' : '' }))
  if (!esDuenio()) items.push({ id: '_duenio', nombre: 'Entrar como dueño', icono: 'candado' })
  const h = hoja({ titulo: 'Más', cuerpo: eleccion(items, (x) => { h.cerrar(); if (x.id === '_duenio') salirMostrador(); else irA(x.id) }) })
}

// --- inicio -----------------------------------------------------------------------------------
function alertaFila (clase, ico, titulo, sub, fn) {
  return el('button', { clase: 'alerta-fila ' + clase, onclick: fn }, el('div', { clase: 'ico' }, icono(ico)),
    el('div', { clase: 'txt' }, el('b', {}, titulo), sub ? el('span', { clase: 'sub' }, sub) : null), icono('flecha'))
}
function acceso (texto, ico, fn) {
  return el('button', { clase: 'acceso', onclick: fn }, el('span', { clase: 'ico' }, icono(ico)), texto)
}
VISTAS.inicio = function (main) {
  const hoy = hoyISO(); const mes = hoy.slice(0, 7)
  const ventas = Datos.lista('venta'); const pagos = Datos.lista('pago'); const gastos = Datos.lista('gasto')
  const deHoy = Calculo.resumen(ventas, pagos, gastos, hoy, hoy)
  const caja = Calculo.caja(pagos, gastos, Datos.lista('movcaja'), hoy)
  let teDeben = 0; let vencido = 0; let nVencidos = 0; let nHoy = 0; let deudores = 0
  for (const c of Datos.cuentas().values()) {
    teDeben += c.debe; if (c.debe > 0) deudores++
    for (const d of c.deudas) {
      const e = Calculo.estadoVence(d.vence, hoy)
      if (e.clase === 'vencido') { vencido += d.saldo; nVencidos++ } else if (e.clase === 'hoy') nHoy++
    }
  }
  const ins = insignias()
  const cheques = pagos.filter((p) => Calculo.pagoValido(p) && p.medio === 'cheque' && p.cheque && p.cheque.estado === 'cartera' && p.cheque.fechaCobro && p.cheque.fechaCobro <= sumarDias(hoy, 2))
  const fijos = Calculo.fijosPendientes(Datos.lista('fijo'), gastos, mes).filter((f) => f.vence <= sumarDias(hoy, 3))
  const provs = esDuenio() ? deudasProveedoresVencidas(hoy) : []
  const rec = paraRecordar()
  const al = []
  if (nVencidos) al.push(alertaFila('mal', 'alerta', cuantos(nVencidos, 'cuenta vencida', 'cuentas vencidas'), plata(vencido) + ' · tocá para reclamar por WhatsApp', () => irA('cuentas', 'vencidos')))
  if (nHoy) al.push(alertaFila('alerta', 'calendario', cuantos(nHoy, 'cuenta vence hoy', 'cuentas vencen hoy'), 'Recordale al cliente', () => irA('cuentas', 'deben')))
  if (cheques.length) al.push(alertaFila('alerta', 'cheque', cuantos(cheques.length, 'cheque para depositar', 'cheques para depositar'), plata(cheques.reduce((s, p) => s + p.monto, 0)), () => irA('cuentas', 'cheques')))
  if (fijos.length) al.push(alertaFila('alerta', 'gasto', fijos.length === 1 ? 'Falta pagar: ' + fijos[0].fijo.nombre : cuantos(fijos.length, 'gasto fijo', 'gastos fijos') + ' para pagar', plata(fijos.reduce((s, f) => s + (Number(f.fijo.monto) || 0), 0)), () => irA('gastos')))
  if (provs.length) al.push(alertaFila('alerta', 'camion', 'Hay que pagarle a ' + (new Set(provs.map((x) => x.proveedorId)).size === 1 ? nombreProveedor(provs[0].proveedorId) : new Set(provs.map((x) => x.proveedorId)).size + ' proveedores'), plata(provs.reduce((s, x) => s + x.deuda.saldo, 0)) + ' · vence hoy o ya venció', () => irA('proveedores', 'debo')))
  if (ins.stock) al.push(alertaFila('alerta', 'cubierta', cuantos(ins.stock, 'producto para reponer', 'productos para reponer'), 'Llegaron al mínimo o no quedan', () => { APP.filtros.stock = { clase: 'reponer' }; irA('stock') }))
  if (rec.length) al.push(alertaFila('info', 'refrescar', cuantos(rec.length, 'cliente para recordarle la rotación', 'clientes para recordarles la rotación'), 'Compraron cubiertas hace unos meses', verRecordatorios))
  const ultimas = ventas.filter((v) => v.clase === 'venta').sort((a, b) => String(b.creado).localeCompare(String(a.creado))).slice(0, 6)
  poner(main,
    el('button', { clase: 'buscar-falso', onclick: buscarTodo }, icono('buscar'), 'Medida, patente, cliente, teléfono…'),
    el('div', { clase: 'kpis' },
      kpi('Vendido hoy', plata(deHoy.vendido), cuantos(deHoy.cantidad, 'venta', 'ventas') + (deHoy.cubiertas ? ' · ' + cuantos(deHoy.cubiertas, 'cubierta', 'cubiertas') : ''), '', () => irA('ventas')),
      kpi('Cobrado hoy', plata(caja.totalEntro), 'Efectivo ' + plata(caja.entro.efectivo), '', () => irA('caja')),
      kpi('Te deben', plata(teDeben), cuantos(deudores, 'cliente', 'clientes'), '', () => irA('cuentas', 'deben')),
      kpi('Vencido', plata(vencido), nVencidos ? cuantos(nVencidos, 'venta', 'ventas') + ' sin pagar' : 'Nada vencido', vencido > 0 ? 'mal' : '', () => irA('cuentas', 'vencidos'))),
    al.length ? el('div', { clase: 'alertas' }, al) : null,
    el('div', { clase: 'accesos' },
      acceso('Vender', 'vender', () => irA('vender')),
      acceso('Cobrar', 'plata', () => registrarPago({})),
      acceso('Gasto', 'gasto', () => editarGasto()),
      acceso('Cliente', 'cliente', () => editarCliente(null, (c) => verCliente(c.id))),
      esDuenio() ? acceso('Compra', 'camion', () => editarCompra()) : acceso('Ventas', 'recibo', () => irA('ventas')),
      acceso('Stock', 'cubierta', () => irA('stock')),
      acceso('Caja', 'caja', () => irA('caja')),
      esDuenio() ? acceso('Informes', 'informe', () => irA('informes')) : acceso('Cuentas', 'cuenta', () => irA('cuentas'))),
    el('div', { clase: 'tarjeta sin-relleno' },
      el('div', { clase: 'tarjeta-cab', estilo: { padding: '10px 16px 0' } }, el('h2', {}, 'Últimas ventas'), el('button', { clase: 'btn chico', onclick: () => irA('ventas') }, 'Ver todas')),
      ultimas.length ? el('div', { clase: 'lista' }, ultimas.map((v) => filaVenta(v))) : vacio('Todavía no hay ventas.', 'recibo', el('button', { clase: 'btn primario', onclick: () => irA('vender') }, 'Hacer la primera venta'))),
    PRUEBA ? el('div', { clase: 'aviso info' }, el('b', {}, 'Modo prueba'), 'Los datos son de ejemplo y quedan solo en este navegador. Tocá todo lo que quieras.') : null)
}

// --- recordatorio de rotacion y balanceo -----------------------------------------------------------
function paraRecordar () {
  const dias = Number(Datos.config().recordatorioDias) || 0
  if (!dias) return []
  const hoy = hoyISO()
  return Datos.lista('venta').filter((v) => {
    if (!Calculo.esVenta(v) || v.recordado || !v.clienteId || !(v.items || []).some((i) => i.clase === 'cubierta')) return false
    const d = Calculo.diasEntre(Calculo.diaVenta(v), hoy)
    return d >= dias && d <= dias + 45 && Datos.get(v.clienteId)
  }).sort((a, b) => Calculo.diaVenta(a).localeCompare(Calculo.diaVenta(b)))
}
function verRecordatorios () {
  const conf = Datos.config()
  const cuerpo = el('div', {})
  hoja({ titulo: 'Rotación y balanceo', cuerpo })
  const armar = () => {
    const lista = paraRecordar()
    if (!lista.length) return poner(cuerpo, vacio('No hay clientes para avisar.', 'ok'))
    poner(cuerpo, el('p', { clase: 'tenue' }, 'Compraron cubiertas hace ' + conf.recordatorioDias + ' días o más. Es buen momento para ofrecerles rotación, balanceo y alineación.'),
      el('div', { clase: 'tarjeta sin-relleno lista' }, lista.map((v) => {
        const c = Datos.get(v.clienteId)
        const it = v.items.find((i) => i.clase === 'cubierta')
        return el('div', { clase: 'item' }, el('div', { clase: 'cuerpo' }, el('b', {}, c.nombre), el('span', { clase: 'sub' }, fmtCant(it.cantidad) + ' × ' + it.nombre + ' · ' + fechaCorta(Calculo.diaVenta(v)))),
          el('div', { clase: 'rapidas' },
            el('button', { clase: 'btn-ico', 'aria-label': 'WhatsApp', onclick: () => abrirWhatsApp(c.telefono, 'Hola ' + primerNombre(c.nombre) + ', te escribimos de ' + conf.negocio + '. Ya pasaron unos meses desde que pusiste las cubiertas ' + (it.medida || '') + ': conviene hacer rotación, balanceo y control de alineación para que duren más. ¿Querés que te reservemos un turno?') }, icono('whatsapp')),
            el('button', { clase: 'btn chico', onclick: () => { Datos.guardar(Object.assign({}, v, { recordado: new Date().toISOString() })); armar() } }, icono('ok'), 'Listo')))
      })))
  }
  armar()
}

// --- buscador de todo -----------------------------------------------------------------------------
function buscarTodo () {
  const input = el('input', { type: 'search', placeholder: 'Medida, patente, cliente, teléfono, N° de venta…', autocomplete: 'off' })
  const res = el('div', { clase: 'res' })
  const cerrar = () => { capa.remove(); document.removeEventListener('keydown', esc) }
  const esc = (ev) => { if (ev.key === 'Escape') cerrar() }
  const capa = el('div', { clase: 'busqueda-global' }, el('div', { clase: 'cab' }, el('button', { clase: 'btn-ico', 'aria-label': 'Cerrar', onclick: cerrar }, icono('atras')), input), res)
  document.addEventListener('keydown', esc)
  const ir = (fn) => () => { cerrar(); fn() }
  const buscar = () => {
    const q = input.value.trim()
    if (!q) return poner(res, el('p', { clase: 'sub', estilo: { padding: '14px 4px' } }, 'La medida se puede escribir toda junta: 1756514 encuentra las 175/65 R14. También busca por patente, cliente, teléfono, marca, código o número de venta.'))
    const st = Datos.stock(); const conf = Datos.config()
    const productos = Datos.lista('producto').filter((p) => p.activo !== false && Calculo.coincideProducto(p, q)).sort((a, b) => (st.get(b.id) || 0) - (st.get(a.id) || 0)).slice(0, 12)
    const clientes = Datos.lista('cliente').filter((c) => coincide(textoCliente(c), q)).slice(0, 10)
    const nro = /^#?\d{1,6}$/.test(q) ? Number(q.replace('#', '')) : null
    const ventas = nro ? Datos.lista('venta').filter((v) => v.clase !== 'cargo' && v.numero === nro).slice(0, 6) : []
    const provs = esDuenio() ? Datos.lista('proveedor').filter((p) => coincide([p.nombre, p.contacto, p.telefono, p.cuit].join(' '), q)).slice(0, 5) : []
    const grupo = (titulo, filas) => filas.length ? [el('h3', {}, titulo), el('div', { clase: 'tarjeta sin-relleno lista' }, filas)] : null
    poner(res, grupo('Productos y servicios', productos.map((p) => filaProducto(p, st, conf, ir(() => verProducto(p.id))))),
      grupo('Clientes', clientes.map((c) => filaCliente(c, ir(() => verCliente(c.id))))),
      grupo('Ventas', ventas.map((v) => filaVenta(v, ir(() => verVenta(v.id))))),
      grupo('Proveedores', provs.map((p) => el('button', { clase: 'item', onclick: ir(() => verProveedor(p.id)) }, el('div', { clase: 'cuerpo' }, el('b', {}, p.nombre), el('span', { clase: 'sub' }, p.telefono || '')), icono('flecha', 'tenue')))),
      productos.length + clientes.length + ventas.length + provs.length ? null : vacio('No encontré nada con "' + q + '".', 'buscar', el('button', { clase: 'btn', onclick: ir(() => editarCliente({ nombre: q }, (c) => verCliente(c.id))) }, icono('sumar'), 'Crear cliente "' + q + '"')))
  }
  input.addEventListener('input', buscar)
  document.body.append(capa)
  buscar()
  setTimeout(() => input.focus(), 30)
}

document.addEventListener('DOMContentLoaded', arrancar)
