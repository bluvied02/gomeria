'use strict'
// AJUSTES: datos del negocio (salen en los PDF y en WhatsApp), cuotas y recargos,
// vendedores, el modo mostrador, el respaldo y salir.

VISTAS.ajustes = function (main) {
  const conf = Datos.config()
  const c = (k, props) => entrada(conf[k], props)
  const n = { inputmode: 'decimal', clase: 'num' }
  const f = {
    negocio: c('negocio'), titular: c('titular'), rubro: c('rubro'), telefono: c('telefono', { type: 'tel' }), direccion: c('direccion'), localidad: c('localidad'), cuit: c('cuit'), email: c('email', { type: 'email' }), alias: c('alias'),
    margen: c('margen', n), diasCuenta: c('diasCuenta', n), validezPresupuesto: c('validezPresupuesto', n), recordatorioDias: c('recordatorioDias', n), minimoCubiertas: c('minimoCubiertas', n), recargoDebito: c('recargoDebito', n)
  }
  const numeros = ['margen', 'diasCuenta', 'validezPresupuesto', 'recordatorioDias', 'minimoCubiertas', 'recargoDebito']
  const limite = entradaPlata(conf.limiteCuenta || '', { placeholder: 'Sin límite' })
  const redondeo = selector([{ valor: '0', texto: 'Sin redondear' }, { valor: '10', texto: 'A $10' }, { valor: '50', texto: 'A $50' }, { valor: '100', texto: 'A $100' }, { valor: '500', texto: 'A $500' }, { valor: '1000', texto: 'A $1.000' }], String(conf.redondeo))
  const vendedores = areaTexto((conf.vendedores || []).join('\n'), { rows: 4, placeholder: 'Uno por renglón' })
  const categorias = areaTexto(conf.categorias.join('\n'), { rows: 8 })
  const planes = conf.planes.map((p) => Object.assign({}, p))
  const zonaPlanes = el('div', {})
  const pintarPlanes = () => poner(zonaPlanes, planes.map((p) => {
    const nom = entrada(p.nombre, { placeholder: 'Ej.: 3 cuotas' }); const cu = entrada(p.cuotas, { inputmode: 'numeric', clase: 'chico-num' }); const pc = entrada(formatoEntrada(p.pct), { inputmode: 'decimal', clase: 'chico-num' })
    const ej = el('span', { clase: 'sub num' })
    const ver = () => { const x = Calculo.conPlan(100000, p); ej.textContent = '$ 100.000 → ' + (x.cuotas > 1 ? x.cuotas + ' de ' + plata(x.cuota) : plata(x.total)) }
    nom.addEventListener('input', () => { p.nombre = nom.value }); cu.addEventListener('input', () => { p.cuotas = Math.max(1, Math.round(aNumero(cu.value)) || 1); ver() }); pc.addEventListener('input', () => { p.pct = Math.max(0, aNumero(pc.value) || 0); ver() }); ver()
    return el('div', { clase: 'item-trabajo plan' }, el('label', { clase: 'mini nombre' }, 'Nombre', nom), el('label', { clase: 'mini' }, 'Cuotas', cu), el('label', { clase: 'mini' }, 'Recargo %', pc), el('button', { clase: 'btn-ico', 'aria-label': 'Sacar', onclick: () => { planes.splice(planes.indexOf(p), 1); pintarPlanes() } }, icono('basura')), ej)
  }), el('button', { clase: 'btn ancho', onclick: () => { planes.push({ nombre: '', cuotas: 1, pct: 0 }); pintarPlanes() } }, icono('sumar'), 'Agregar plan'))
  pintarPlanes()
  const guardar = () => {
    const x = Datos.config()
    for (const k in f) x[k] = numeros.includes(k) ? Math.max(0, aNumero(f[k].value) || 0) : f[k].value.trim()
    if (!x.negocio) x.negocio = 'Gomería'
    x.limiteCuenta = Math.max(0, Calculo.r2(limite.valor() || 0)); x.redondeo = Number(redondeo.value)
    const lineas = (t) => [...new Set(t.value.split('\n').map((s) => s.trim()).filter(Boolean))]
    x.vendedores = lineas(vendedores); x.categorias = lineas(categorias); if (!x.categorias.length) x.categorias = CATEGORIAS_GASTO
    x.planes = planes.map((p) => ({ nombre: p.nombre.trim() || (p.cuotas > 1 ? p.cuotas + ' cuotas' : 'Crédito 1 pago'), cuotas: p.cuotas, pct: p.pct })).sort((a, b) => a.cuotas - b.cuotas)
    Datos.guardar(x); toast('Ajustes guardados', 'ok')
  }
  poner(main, cabecera('Ajustes', 'Versión ' + VERSION_APP + (APP.email && !PRUEBA ? ' · ' + APP.email : '')),
    el('div', { clase: 'grilla' },
      el('div', { clase: 'tarjeta' }, el('h2', {}, 'Datos del negocio'), el('p', { clase: 'sub', estilo: { marginTop: '-6px' } }, 'Salen en los comprobantes y en los mensajes.'),
        campo('Nombre', f.negocio), campo('Qué hacen', f.rubro), el('div', { clase: 'dos' }, campo('Celular', f.telefono), campo('CUIT', f.cuit)), el('div', { clase: 'dos' }, campo('Dirección', f.direccion), campo('Localidad', f.localidad)), el('div', { clase: 'dos' }, campo('Titular', f.titular), campo('Email', f.email)), campo('Alias para transferencias', f.alias, 'Aparece al cobrar y en los recordatorios')),
      el('div', { clase: 'tarjeta' }, el('h2', {}, 'Tarjetas y cuotas'), el('p', { clase: 'sub', estilo: { marginTop: '-6px' } }, 'El recargo se suma al precio de contado.'), zonaPlanes, el('div', { estilo: { height: '12px' } }), campo('Recargo con débito %', f.recargoDebito)),
      el('div', { clase: 'tarjeta' }, el('h2', {}, 'Precios y cuenta corriente'),
        el('div', { clase: 'dos' }, campo('Ganancia % sobre el costo', f.margen, 'Para los productos nuevos'), campo('Redondear precios', redondeo)), el('div', { clase: 'dos' }, campo('Fiado: paga en (días)', f.diasCuenta), campo('Límite para fiar', limite, 'Se puede cambiar por cliente')), el('div', { clase: 'dos' }, campo('Presupuesto válido (días)', f.validezPresupuesto), campo('Avisar cuando queden', f.minimoCubiertas, 'Cubiertas de cada medida')), campo('Recordar rotación a los (días)', f.recordatorioDias, 'Para ofrecerle balanceo y rotación al que compró cubiertas. 0 = no avisar')),
      el('div', { clase: 'tarjeta' }, el('h2', {}, 'Vendedores y gastos'), campo('Quiénes atienden', vendedores, 'Vacío = no se pregunta al vender'), campo('Categorías de gastos', categorias)),
      el('div', { clase: 'tarjeta' }, el('h2', {}, 'Modo mostrador'), el('p', { clase: 'sub' }, 'Para la compu o el celular de los empleados: esconde costos, ganancias, proveedores, informes y ajustes. Para volver se pide tu clave. Se activa solo en este aparato.'),
        el('div', { clase: 'chips' }, el('button', { clase: 'btn', onclick: activarMostrador }, icono('candado'), 'Activar en este aparato'), conf.claveDuenio ? el('button', { clase: 'btn', onclick: ponerClaveDuenio }, 'Cambiar la clave') : null)),
      el('div', { clase: 'tarjeta' }, el('h2', {}, 'Copia de seguridad y este aparato'), el('p', { clase: 'sub' }, PRUEBA ? 'Es la prueba: los datos quedan solo en este navegador.' : 'Todo se guarda solo en la nube. Cada tanto podés bajar una copia.'),
        el('div', { clase: 'chips' }, el('button', { clase: 'btn', onclick: bajarRespaldo }, icono('descargar'), 'Bajar copia'), el('button', { clase: 'btn', onclick: subirRespaldo }, icono('compartir'), 'Recuperar una copia'), botonInstalar(''),
          PRUEBA ? el('button', { clase: 'btn peligro', onclick: async () => { if (await confirmar('Empezar de nuevo', 'Se borra todo lo de esta prueba y se cargan los datos de ejemplo otra vez.', 'Borrar', true)) { await Datos.borrarLocal(); for (const k of Object.keys(localStorage)) if (k.startsWith(PRE)) localStorage.removeItem(k); location.reload() } } }, icono('refrescar'), 'Reiniciar la prueba') : el('button', { clase: 'btn peligro', onclick: salir }, icono('salir'), 'Salir')))),
    el('div', { clase: 'pie-fijo' }, el('button', { clase: 'btn primario grande', onclick: guardar }, icono('ok'), 'Guardar ajustes')))
}

async function salir () {
  const pend = Datos.cola.size
  if (pend && !(await confirmar('Hay cosas sin subir', cuantos(pend, 'cambio todavía no llegó', 'cambios todavía no llegaron') + ' a la nube (falta señal). Si salís ahora se pierden.', 'Salir igual', true))) return
  if (!pend && !(await confirmar('Salir', '¿Cerrar la sesión en este aparato?', 'Salir'))) return
  await Nubes.salir()
  await Datos.borrarLocal()
  guardarLocal(PRE + 'carrito', null)
  location.reload()
}

function bajarRespaldo () {
  const fichas = [...Datos.fichas.values()].map((f) => { const x = Object.assign({}, f); delete x._v; delete x._nube; return x })
  const blob = new Blob([JSON.stringify({ app: 'gomeria', version: VERSION_APP, fecha: new Date().toISOString(), fichas })], { type: 'application/json' })
  const a = el('a', { href: URL.createObjectURL(blob), download: 'gomeria-copia-' + hoyISO() + '.json' })
  document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 10000)
  toast('Copia bajada', 'ok')
}
function subirRespaldo () {
  const archivo = el('input', { type: 'file', accept: '.json,application/json' })
  archivo.addEventListener('change', async () => {
    const f = archivo.files && archivo.files[0]
    if (!f) return
    let d = null
    try { d = JSON.parse(await f.text()) } catch (e) {}
    if (!d || d.app !== 'gomeria' || !Array.isArray(d.fichas) || d.fichas.some((x) => !x || !x.id || !x.tipo)) return toast('Ese archivo no es una copia de este sistema.', 'mal', 5)
    if (!(await confirmar('Recuperar copia', 'Copia del ' + fechaCorta(d.fecha) + '. Lo que está en la copia reemplaza a lo de ahora. Lo nuevo que no está en la copia se mantiene.', 'Recuperar', true))) return
    Datos.guardarVarias(d.fichas); toast('Copia recuperada', 'ok')
  })
  archivo.click()
}
