'use strict'
// DONDE SE GUARDA TODO
//
// Todo (clientes, productos, ventas, pagos, gastos...) es una lista de "fichas".
// Cada ficha se guarda entera:
//   - en este navegador (IndexedDB: abre al instante, anda sin señal y entran
//     años de ventas), y
//   - en la nube (Supabase), para verlo igual en la compu y en los celulares.
// Lo que se anota sin señal queda en una cola y sube solo cuando vuelve.
//
// Con ?prueba en el link no se toca la nube: es una copia de mentira en este
// navegador, con datos de ejemplo (sirve para probarlo y para mostrarlo).
//
// Nada se borra de verdad: se marca "borrado" (asi se puede recuperar).

const PRUEBA = /[?&]prueba\b/.test(location.search) || window.SOLO_PRUEBA === true
const PRE = PRUEBA ? 'gomp.' : 'gom.'

// --- listas de siempre (las que tienen "config" se cambian en Ajustes) ---------------------------
const CLASES = [
  { id: 'cubierta', uno: 'Cubierta', varios: 'Cubiertas', icono: 'cubierta' },
  { id: 'servicio', uno: 'Servicio', varios: 'Servicios', icono: 'servicio' },
  { id: 'camara', uno: 'Cámara', varios: 'Cámaras', icono: 'cubierta' },
  { id: 'llanta', uno: 'Llanta', varios: 'Llantas', icono: 'llanta' },
  { id: 'bateria', uno: 'Batería', varios: 'Baterías', icono: 'bateria' },
  { id: 'lubricante', uno: 'Lubricante', varios: 'Lubricantes', icono: 'gota' },
  { id: 'otro', uno: 'Otro producto', varios: 'Otros', icono: 'stock' }
]
const claseDe = (id) => CLASES.find((c) => c.id === id) || CLASES[CLASES.length - 1]
const USOS = ['Auto', 'Camioneta / SUV', 'Utilitario', 'Camión / colectivo', 'Moto', 'Agro / vial']
const CONDICIONES = ['Nueva', 'Usada', 'Recapada']
const MARCAS_CUBIERTA = ['Fate', 'Pirelli', 'Bridgestone', 'Firestone', 'Michelin', 'Goodyear', 'Continental', 'Dunlop', 'Hankook', 'Yokohama', 'Kumho', 'Toyo', 'BFGoodrich', 'Nexen', 'Maxxis', 'Sailun', 'Linglong', 'Triangle', 'Westlake', 'Windforce']
const MEDIDAS_COMUNES = ['165/70 R13', '175/70 R13', '175/65 R14', '185/60 R14', '185/65 R14', '175/70 R14', '185/60 R15', '185/65 R15', '195/55 R15', '195/60 R15', '195/65 R15', '205/60 R15', '205/55 R16', '205/60 R16', '195/55 R16', '215/65 R16', '225/45 R17', '225/65 R17', '265/65 R17', '265/60 R18', '225/70 R15C', '195/75 R16C', '245/70 R16', '295/80 R22.5', '275/80 R22.5', '90/90-18', '110/90-17']
const CATEGORIAS_GASTO = ['Alquiler', 'Sueldos', 'Luz, agua y gas', 'Internet y teléfono', 'Impuestos y contador', 'Combustible', 'Insumos del taller (parches, plomos)', 'Herramientas y máquinas', 'Arreglos del local', 'Comisiones de tarjeta', 'Fletes', 'Publicidad', 'Comida', 'Otros']
const CONFIG_INICIAL = {
  negocio: 'Gomería', titular: '', rubro: 'Cubiertas · Alineación y balanceo', telefono: '', direccion: '', localidad: '', cuit: '', email: '', alias: '',
  margen: 35, redondeo: 100, diasCuenta: 30, limiteCuenta: 0, validezPresupuesto: 7, recordatorioDias: 180, minimoCubiertas: 4,
  planes: [{ nombre: 'Crédito 1 pago', cuotas: 1, pct: 10 }, { nombre: '3 cuotas', cuotas: 3, pct: 20 }, { nombre: '6 cuotas', cuotas: 6, pct: 35 }],
  recargoDebito: 0, vendedores: [], categorias: CATEGORIAS_GASTO, claveDuenio: null
}

// --- guardado en el navegador: IndexedDB -----------------------------------------------------------
const Base = {
  db: null,
  abrir () {
    if (this.db) return Promise.resolve(this.db)
    return new Promise((ok, mal) => {
      const r = indexedDB.open('gomeria' + (PRUEBA ? '-prueba' : ''), 1)
      r.onupgradeneeded = () => { r.result.createObjectStore('fichas', { keyPath: 'id' }); r.result.createObjectStore('meta') }
      r.onsuccess = () => { this.db = r.result; ok(this.db) }
      r.onerror = () => mal(r.error)
    })
  },
  async leer () {
    const db = await this.abrir()
    const tx = db.transaction(['fichas', 'meta'])
    const pedir = (q) => new Promise((ok, mal) => { q.onsuccess = () => ok(q.result); q.onerror = () => mal(q.error) })
    const [fichas, cola, ultimo] = await Promise.all([pedir(tx.objectStore('fichas').getAll()), pedir(tx.objectStore('meta').get('cola')), pedir(tx.objectStore('meta').get('ultimo'))])
    return { fichas, cola: cola || [], ultimo: ultimo || null }
  },
  // Las fichas cambiadas y la cola van juntas: o se guarda todo o nada.
  async guardar (fichas, cola, ultimo) {
    const db = await this.abrir()
    return new Promise((ok, mal) => {
      const tx = db.transaction(['fichas', 'meta'], 'readwrite')
      const s = tx.objectStore('fichas')
      for (const f of fichas) s.put(f)
      tx.objectStore('meta').put(cola, 'cola')
      tx.objectStore('meta').put(ultimo, 'ultimo')
      tx.oncomplete = () => ok()
      tx.onerror = tx.onabort = () => mal(tx.error)
    })
  },
  async vaciar () {
    const db = await this.abrir()
    return new Promise((ok, mal) => {
      const tx = db.transaction(['fichas', 'meta'], 'readwrite')
      tx.objectStore('fichas').clear(); tx.objectStore('meta').clear()
      tx.oncomplete = () => ok(); tx.onerror = () => mal(tx.error)
    })
  }
}

// --- la nube (Supabase) -------------------------------------------------------------------------
const Nube = {
  sb: null,
  async iniciar () {
    let conf = leerLocal('gom.proyecto', null)
    let falta = false
    try {
      const r = await fetch('proyecto.json', { cache: 'no-store' })
      if (r.ok) { conf = await r.json(); guardarLocal('gom.proyecto', conf) } else falta = r.status === 404
    } catch (e) {}
    if (!conf || !conf.url || !conf.anon) throw new Error(falta || conf ? 'falta_nube' : 'sin_conexion')
    if (!window.supabase) throw new Error('sin_conexion')
    this.sb = window.supabase.createClient(conf.url, conf.anon, { auth: { persistSession: true, autoRefreshToken: true, storageKey: 'gomeria' } })
  },
  async sesion () {
    const { data } = await this.sb.auth.getSession()
    return data.session ? data.session.user.email : null
  },
  async entrar (email, clave) {
    const { error } = await this.sb.auth.signInWithPassword({ email, password: clave })
    if (error) throw error
  },
  recuperarClave (email) { return this.sb.auth.resetPasswordForEmail(email, { redirectTo: location.origin + location.pathname }) },
  async nuevaClave (clave) { const { error } = await this.sb.auth.updateUser({ password: clave }); if (error) throw error },
  async salir () { await this.sb.auth.signOut({ scope: 'local' }) },
  async traer (desde) {
    const out = []
    for (let i = 0; ; i += 1000) {
      let q = this.sb.from('gom_fichas').select('id,tipo,datos,borrado,actualizado').order('actualizado', { ascending: true }).order('id').range(i, i + 999)
      if (desde) q = q.gt('actualizado', desde)
      const { data, error } = await q
      if (error) throw error
      out.push(...data)
      if (data.length < 1000) break
    }
    return out
  },
  async subir (filas) {
    const { error } = await this.sb.from('gom_fichas').upsert(filas)
    if (error) throw error
  }
}
const SinNube = {
  async iniciar () {}, async sesion () { return 'prueba' }, async entrar () {}, async recuperarClave () { return {} },
  async nuevaClave () {}, async salir () {}, async traer () { return [] }, async subir () {}
}
const Nubes = PRUEBA ? SinNube : Nube

// --- las fichas -------------------------------------------------------------------------------
const Datos = {
  fichas: new Map(), // id -> ficha
  cola: new Map(), // id -> version local que falta subir
  ultimo: null, // hasta cuando ya se trajo de la nube
  estado: 'ok', // 'ok' | 'sinc' | 'off'
  error: null,
  oyentes: [],
  subiendo: false,
  cache: {},

  async cargarLocal () {
    const d = await Base.leer()
    this.fichas = new Map(d.fichas.map((f) => [f.id, f]))
    this.cola = new Map(d.cola)
    this.ultimo = d.ultimo
    this.cache = {}
  },
  persistir (fichas) {
    return Base.guardar(fichas || [], [...this.cola], this.ultimo).catch((e) => {
      console.error(e)
      toast('El navegador no pudo guardar. Bajá una copia desde Ajustes y avisá.', 'mal', 8)
    })
  },
  async borrarLocal () {
    this.fichas.clear(); this.cola.clear(); this.ultimo = null; this.cache = {}
    await Base.vaciar()
  },
  alCambiar (fn) { this.oyentes.push(fn) },
  avisar (deLaNube) { this.cache = {}; for (const fn of this.oyentes) try { fn(deLaNube) } catch (e) { console.error(e) } },
  ponerEstado (e, error) {
    this.estado = e
    this.error = error || null
    const n = document.getElementById('conexion')
    if (n) pintarConexion(n)
  },

  // --- leer (las listas y cuentas se guardan hechas hasta el proximo cambio) ---
  hecho (clave, fn) { if (!(clave in this.cache)) this.cache[clave] = fn(); return this.cache[clave] },
  lista (tipo) { return this.hecho('l.' + tipo, () => [...this.fichas.values()].filter((f) => f.tipo === tipo && !f.borrado)).slice() },
  get (id) { const f = this.fichas.get(id); return f && !f.borrado ? f : null },
  config () { return Object.assign({}, CONFIG_INICIAL, this.fichas.get('config') || {}, { id: 'config', tipo: 'config' }) },
  stock () { return this.hecho('stock', () => Calculo.stock(this.lista('movstock'), this.lista('venta'))) },
  cuentas () { return this.hecho('cuentas', () => Calculo.cuentas(this.lista('venta'), this.lista('pago'))) },
  cuentasProv () { return this.hecho('cuentasProv', () => Calculo.cuentasProveedores(this.lista('compra'), this.lista('gasto'))) },
  cuenta (clienteId) { return this.cuentas().get(clienteId) || Calculo.cuentaCliente([], []) },
  cuentaProv (id) { return this.cuentasProv().get(id) || Calculo.cuentaProveedor([], []) },
  siguienteNumero (clase) {
    let n = 0
    for (const f of this.fichas.values()) if (f.tipo === 'venta' && f.clase === clase && f.numero > n) n = f.numero
    return n + 1
  },

  // --- escribir ---
  guardar (ficha) { return this.guardarVarias([ficha])[0] },
  guardarVarias (fichas) {
    const ahora = new Date().toISOString()
    const out = fichas.map((ficha) => {
      if (!ficha.tipo) throw new Error('ficha sin tipo')
      const f = Object.assign({}, ficha)
      if (!f.id) f.id = uuid()
      if (!f.creado) f.creado = ahora
      f.modificado = ahora
      f._v = ((this.fichas.get(f.id) || {})._v || 0) + 1
      this.fichas.set(f.id, f)
      this.cola.set(f.id, f._v)
      return f
    })
    this.persistir(out)
    this.avisar(false)
    this.subir()
    return out
  },
  borrar (id) {
    const f = this.fichas.get(id)
    if (f) this.guardar(Object.assign({}, f, { borrado: true }))
  },

  // --- nube ---
  async subir () {
    if (this.subiendo) return
    if (!this.cola.size) { if (this.estado === 'sinc') this.ponerEstado('ok'); return }
    this.subiendo = true
    this.ponerEstado('sinc')
    try {
      while (this.cola.size) {
        const ids = [...this.cola.keys()].slice(0, 200)
        const versiones = ids.map((id) => this.cola.get(id))
        const filas = ids.map((id) => {
          const f = this.fichas.get(id)
          const datos = Object.assign({}, f)
          for (const k of ['id', 'tipo', 'borrado', '_v', '_nube']) delete datos[k]
          return { id: f.id, tipo: f.tipo, datos, borrado: !!f.borrado }
        })
        await Nubes.subir(filas)
        ids.forEach((id, i) => { if (this.cola.get(id) === versiones[i]) this.cola.delete(id) })
        await this.persistir()
      }
      this.ponerEstado('ok')
    } catch (e) {
      this.ponerEstado('off', e)
    } finally {
      this.subiendo = false
    }
  },
  async traer () {
    try {
      // Se piden 2 minutos para atras por las dudas (lo repetido no molesta).
      const desde = this.ultimo ? new Date(new Date(this.ultimo).getTime() - 120000).toISOString() : null
      const filas = await Nubes.traer(desde)
      const cambiadas = []
      for (const r of filas) {
        if (!this.ultimo || r.actualizado > this.ultimo) this.ultimo = r.actualizado
        if (this.cola.has(r.id)) continue // lo de aca es mas nuevo y todavia no subio
        const actual = this.fichas.get(r.id)
        if (actual && actual._nube === r.actualizado) continue
        const f = Object.assign({}, r.datos, { id: r.id, tipo: r.tipo, _nube: r.actualizado, _v: actual ? actual._v : 0 })
        if (r.borrado) f.borrado = true
        // Lo que subio este mismo aparato vuelve igual: no hace falta redibujar.
        if (!actual || actual.modificado !== f.modificado || !!actual.borrado !== !!f.borrado) cambiadas.push(f)
        else this.fichas.set(r.id, f)
        this.fichas.set(r.id, f)
      }
      if (filas.length) await this.persistir(filas.map((r) => this.fichas.get(r.id)))
      if (cambiadas.length) this.avisar(true)
      if (this.estado === 'off' && !this.cola.size) this.ponerEstado('ok')
      return cambiadas.length > 0
    } catch (e) {
      this.ponerEstado('off', e)
      throw e
    }
  },
  async sincronizar () {
    await this.subir()
    try { await this.traer() } catch (e) {}
  }
}

function pintarConexion (n) {
  const pend = Datos.cola.size
  n.className = 'conexion' + (Datos.estado === 'sinc' ? ' sinc' : Datos.estado === 'off' ? ' off' : '')
  const txt = PRUEBA ? 'Prueba' : Datos.estado === 'off' ? (pend ? 'Sin señal · ' + pend + ' sin subir' : 'Sin señal') : Datos.estado === 'sinc' ? 'Guardando…' : 'Guardado'
  poner(n, el('span', { clase: 'punto' }), txt)
  n.title = Datos.error ? String(Datos.error.message || Datos.error) : ''
}

window.addEventListener('online', () => { if (APP.listo) Datos.sincronizar() })
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && APP.listo) Datos.sincronizar() })
setInterval(() => { if (document.visibilityState === 'visible' && APP.listo) Datos.sincronizar() }, 20000)

const esDeRed = (e) => !!e && (e instanceof TypeError || /fetch|network|Failed to|Load failed|conexi/i.test(String(e.message || e)))
function textoError (e) {
  if (!e) return 'Algo salió mal.'
  if (typeof e === 'string') return e
  if (esDeRed(e)) return 'Sin conexión. Revisá el wifi o los datos y probá de nuevo.'
  return e.message || String(e)
}
