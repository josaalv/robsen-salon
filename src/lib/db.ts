import { supabase } from './supabase'
import { fechaLocalIso } from './helpers'
import type { Cita, Clienta, Estilista, Servicio, Producto, Venta, LineaVenta, Movimiento, Plantilla, Usuario, SalonConfig, RBData, Bloqueo, Gasto, CierreCaja, WaMensaje, WaPlantilla } from '../types'

const BUCKET = 'media'
const BUCKET_PRIVADO = 'fotos-clientas'
const BUCKET_WA_MEDIA = 'wa-media'

// Paginado manual: PostgREST tope por defecto 1000 filas por consulta. Un
// solo .select('*') sin .range() en una tabla que ya pasó esa marca recorta
// la respuesta en silencio (sin error, sin aviso) — así se perdían las
// líneas de venta más nuevas (ver fix de "Ventas" en $0 del 28-oct-2026).
// Cualquier tabla que crece sin límite natural (una fila por cita, por
// venta, por contacto marcado…) corre el mismo riesgo tarde o temprano, así
// que toda lectura de "todas las filas" pasa por aquí en vez de un
// .select('*') suelto.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function fetchAllRows<T = any>(table: string, orderCol: string): Promise<T[]> {
  if (!supabase) return []
  const PAGE = 1000
  const filas: T[] = []
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await supabase.from(table).select('*')
      .order(orderCol, { ascending: true }).range(from, from + PAGE - 1)
    if (error) { console.error(`[db.fetchAllRows] ${table}`, error.message); break }
    filas.push(...((data ?? []) as T[]))
    if (!data || data.length < PAGE) break
  }
  return filas
}

// ─── Mappers DB ↔ TypeScript ──────────────────────────────────────────────────

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const mapCita = (r: any): Cita => ({
  id: r.id, h: r.h, dur: r.dur, cl: r.cl,
  clienteId: r.cliente_id ?? undefined,
  tel: r.tel ?? undefined,
  email: r.email ?? undefined,
  srv: r.srv,
  servicioId: r.servicio_id ?? undefined,
  servicios: r.servicios ?? undefined,
  est: r.est, estado: r.estado, total: r.total, ant: r.ant,
  notas: r.notas ?? undefined,
  fecha: r.fecha ?? undefined,
})

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const toCitaRow = (c: Partial<Cita> & { id: string }) => ({
  id: c.id, h: c.h, dur: c.dur, cl: c.cl,
  cliente_id: c.clienteId ?? null,
  tel: c.tel ?? null,
  email: c.email ?? null,
  srv: c.srv,
  servicio_id: c.servicioId ?? null,
  servicios: c.servicios ?? null,
  est: c.est, estado: c.estado, total: c.total, ant: c.ant ?? 0,
  notas: c.notas ?? null,
  fecha: c.fecha ?? null,
})

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const mapVenta = (r: any, lineas: any[]): Venta => ({
  id: r.id, ticket: r.ticket, fecha: r.fecha, cliente: r.cliente,
  clienteId: r.cliente_id ?? '',
  createdAt: r.created_at ?? undefined,
  pago: r.pago, pagos: r.pagos ?? undefined, estado: r.estado,
  desc: r.descuento ?? 0,
  anticipo: r.anticipo ?? 0,
  citaId: r.cita_id ?? undefined,
  saldoCobradoEn: r.saldo_cobrado_en ?? undefined,
  saldoCobradoMonto: r.saldo_cobrado_monto ?? undefined,
  lineas: lineas.filter(l => l.venta_id === r.id).map(l => ({
    tipo: l.tipo, nombre: l.nombre, productoId: l.producto_id ?? undefined, est: l.est ?? null,
    cant: l.cant, precio: l.precio, com: l.com, comMonto: l.com_monto ?? undefined,
  })),
})

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const mapConfig = (r: any): SalonConfig => ({
  agendaStart: r.agenda_start,
  agendaEnd: r.agenda_end,
  slotMin: r.slot_min,
  diasAbiertos: r.dias_abiertos,
  nombre: r.nombre, direccion: r.direccion, tel: r.tel, whatsapp: r.whatsapp,
  anticipoPct: r.anticipo_pct,
  requerirAnticipo: r.requerir_anticipo,
  iva: r.iva,
  metodospago: r.metodospago,
  acento: r.acento,
  comisiones: r.comisiones || {},
  escalaComisiones: r.escala_comisiones || [],
  permisos: r.permisos || {},
  logo: r.logo ?? undefined,
  notifs: r.notifs,
  waModoPrueba: r.wa_modo_prueba ?? true,
  waTestTel: r.wa_test_tel ?? undefined,
  mantenimiento: r.mantenimiento ?? false,
  mantenimientoMensaje: r.mantenimiento_mensaje ?? undefined,
})

const toConfigRow = (c: SalonConfig) => ({
  agenda_start: c.agendaStart, agenda_end: c.agendaEnd, slot_min: c.slotMin,
  dias_abiertos: c.diasAbiertos,
  nombre: c.nombre, direccion: c.direccion, tel: c.tel, whatsapp: c.whatsapp,
  anticipo_pct: c.anticipoPct, requerir_anticipo: c.requerirAnticipo,
  iva: c.iva, metodospago: c.metodospago, acento: c.acento,
  comisiones: c.comisiones, escala_comisiones: c.escalaComisiones || [], notifs: c.notifs,
  permisos: c.permisos ?? {},
  logo: c.logo ?? null,
  wa_modo_prueba: c.waModoPrueba,
  wa_test_tel: c.waTestTel ?? null,
  mantenimiento: c.mantenimiento ?? false,
  mantenimiento_mensaje: c.mantenimientoMensaje ?? null,
})

// Mapper explícito para clientas — evita enviar columnas desconocidas
const toClientaRow = (c: Clienta) => ({
  id: c.id,
  nombre: c.nombre,
  tel: c.tel,
  email: c.email ?? null,
  estado: c.estado,
  ultima: c.ultima,
  ticket: c.ticket,
  fav: c.fav,
  est: c.est,
  visitas: c.visitas,
  gasto: c.gasto,
  ini: c.ini,
  cumple: c.cumple,
  ciclo: c.ciclo,
  notas: c.notas ?? null,
  formulas: c.formulas ?? [],
  fotos: c.fotos ?? [],
  wa_optin: c.waOptin ?? true,
  // wa_optout_at se maneja solo desde el webhook (BAJA); no se toca desde la app.
})

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const mapClienta = (r: any): Clienta => ({
  id: r.id,
  nombre: r.nombre,
  tel: r.tel ?? '',
  email: r.email ?? undefined,
  estado: r.estado,
  ultima: r.ultima ?? '',
  ticket: r.ticket ?? 0,
  fav: r.fav ?? '',
  est: r.est ?? '',
  visitas: r.visitas ?? 0,
  gasto: r.gasto ?? 0,
  ini: r.ini ?? '',
  cumple: r.cumple ?? '',
  ciclo: r.ciclo ?? 8,
  notas: r.notas ?? undefined,
  formulas: r.formulas ?? [],
  fotos: r.fotos ?? [],
  waOptin: r.wa_optin ?? true,
})

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const mapWaMensaje = (r: any): WaMensaje => ({
  id: r.id,
  clientaId: r.clienta_id ?? undefined,
  tel: r.tel,
  flujo: r.flujo,
  plantilla: r.plantilla ?? undefined,
  variables: r.variables ?? {},
  cuerpo: r.cuerpo ?? '',
  mediaPath: r.media_path ?? undefined,
  mediaTipo: r.media_tipo ?? undefined,
  estado: r.estado,
  requiereAprobacion: r.requiere_aprobacion,
  programadoPara: r.programado_para ?? undefined,
  enviadoAt: r.enviado_at ?? undefined,
  waMessageId: r.wa_message_id ?? undefined,
  error: r.error ?? undefined,
  citaId: r.cita_id ?? undefined,
  creadoPor: r.creado_por,
  createdAt: r.created_at,
})

const toWaMensajeRow = (m: Omit<WaMensaje, 'id' | 'createdAt'>) => ({
  clienta_id: m.clientaId ?? null,
  tel: m.tel,
  flujo: m.flujo,
  plantilla: m.plantilla ?? null,
  variables: m.variables ?? {},
  cuerpo: m.cuerpo ?? '',
  estado: m.estado,
  requiere_aprobacion: m.requiereAprobacion,
  programado_para: m.programadoPara ?? null,
  cita_id: m.citaId ?? null,
  creado_por: m.creadoPor ?? 'sistema',
})

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const mapUsuario = (r: any): Usuario => ({
  id: r.id, nombre: r.nombre, rol: r.rol, ini: r.ini, color: r.color,
  email: r.email, tel: r.tel, activo: r.activo, ultimo: r.ultimo,
  avatar: r.avatar ?? undefined,
  estilistaId: r.estilista_id ?? undefined,
  authUserId: r.auth_user_id ?? undefined,
})

// Mapper para el selector de login (anon): solo trae columnas seguras
// (sin tel/auth_user_id), así que los campos que faltan se rellenan vacíos.
const mapUsuarioPublico = (r: any): Usuario => ({
  id: r.id, nombre: r.nombre, rol: r.rol, ini: r.ini, color: r.color,
  email: r.email, tel: '', activo: r.activo, ultimo: '',
  avatar: r.avatar ?? undefined,
})

// Mapper explícito para usuarios — la tabla usa snake_case (estilista_id) y
// nunca incluye auth_user_id: esa columna la gestiona solo la Edge Function
// crear-acceso-usuario, escribirla aquí podría desvincular una cuenta ya creada.
const toUsuarioRow = (u: Usuario) => ({
  id: u.id, nombre: u.nombre, rol: u.rol, ini: u.ini, color: u.color,
  email: u.email, tel: u.tel, activo: u.activo, ultimo: u.ultimo,
  avatar: u.avatar ?? null,
  estilista_id: u.estilistaId ?? null,
})

// ─── CRUD ─────────────────────────────────────────────────────────────────────

export const db = {

  // ─── Storage: archivos de imagen ────────────────────────────────────────────
  async uploadMedia(path: string, file: File): Promise<string | null> {
    if (!supabase) return null
    const { error } = await supabase.storage.from(BUCKET).upload(path, file, { upsert: true })
    if (error) { console.error('[storage.upload]', path, error.message); return null }
    const { data } = supabase.storage.from(BUCKET).getPublicUrl(path)
    return `${data.publicUrl}?t=${Date.now()}`
  },

  async deleteMedia(paths: string[]): Promise<void> {
    if (!supabase || paths.length === 0) return
    const { error } = await supabase.storage.from(BUCKET).remove(paths)
    if (error) console.error('[storage.delete]', error.message)
  },

  // Extrae el path relativo de una URL pública de Supabase Storage
  pathFromUrl(url: string): string {
    const marker = `/object/public/${BUCKET}/`
    const idx = url.indexOf(marker)
    return idx >= 0 ? url.slice(idx + marker.length) : ''
  },

  // ─── Storage privado: fotos antes/después de clientas ──────────────────────
  // El bucket "fotos-clientas" no es público. Se sube y se guarda solo el
  // path (no una URL), y para mostrarlas hay que pedir una URL firmada que
  // expira — nunca queda un enlace público permanente a una foto de clienta.
  // Devuelve el motivo real del fallo (antes se perdía y solo quedaba un
  // "no se pudo" genérico en el toast, imposible de diagnosticar después).
  async uploadMediaPrivado(path: string, file: File): Promise<{ path: string | null; error: string | null }> {
    if (!supabase) return { path: null, error: 'Sin conexión a Supabase.' }
    const { error } = await supabase.storage.from(BUCKET_PRIVADO).upload(path, file, { upsert: true })
    if (error) { console.error('[storage.uploadPrivado]', path, error.message); return { path: null, error: error.message } }
    return { path, error: null }
  },

  async deleteMediaPrivado(paths: string[]): Promise<void> {
    if (!supabase || paths.length === 0) return
    const { error } = await supabase.storage.from(BUCKET_PRIVADO).remove(paths)
    if (error) console.error('[storage.deletePrivado]', error.message)
  },

  async getSignedUrl(path: string, expiresIn = 3600): Promise<string | null> {
    if (!supabase || !path) return null
    const { data, error } = await supabase.storage.from(BUCKET_PRIVADO).createSignedUrl(path, expiresIn)
    if (error) { console.error('[storage.signedUrl]', path, error.message); return null }
    return data?.signedUrl ?? null
  },

  // — Config —
  async getConfig(): Promise<SalonConfig | null> {
    if (!supabase) return null
    const { data, error } = await supabase.from('config').select('*').limit(1).maybeSingle()
    if (error) console.error('[db.getConfig]', error.message)
    return data ? mapConfig(data) : null
  },
  async saveConfig(cfg: SalonConfig) {
    if (!supabase) throw new Error('Sin conexión a Supabase')
    const { error } = await supabase.from('config').upsert(
      { id: 'main', ...toConfigRow(cfg) },
      { onConflict: 'id' }
    )
    if (error) { console.error('[db.saveConfig]', error.message); throw new Error(error.message) }
  },

  // — Estilistas —
  async getEstilistas(): Promise<Estilista[]> {
    if (!supabase) return []
    const { data } = await supabase.from('estilistas').select('*')
    return (data ?? []) as Estilista[]
  },
  async upsertEstilista(e: Estilista) {
    if (!supabase) throw new Error('Sin conexión a Supabase')
    const { error } = await supabase.from('estilistas').upsert(e, { onConflict: 'id' })
    if (error) { console.error('[db.upsertEstilista]', error.message); throw new Error(error.message) }
  },
  async deleteEstilista(id: string) {
    if (!supabase) throw new Error('Sin conexión a Supabase')
    const { error } = await supabase.from('estilistas').delete().eq('id', id)
    if (error) { console.error('[db.deleteEstilista]', error.message); throw new Error(error.message) }
  },

  // — Servicios —
  async getServicios(): Promise<Servicio[]> {
    if (!supabase) return []
    const { data } = await supabase.from('servicios').select('*')
    return (data ?? []).map((r: any): Servicio => ({
      id: r.id, nombre: r.nombre, cat: r.cat, precio: r.precio, dur: r.dur,
      anticipo: r.anticipo ?? false, online: r.online ?? false, prof: r.prof ?? [],
      descripcion: r.descripcion ?? undefined,
      precioVisible: r.precio_visible ?? true,
      precioVariable: r.precio_variable ?? false,
      domicilio: r.domicilio ?? false,
      activo: r.activo ?? true,
    }))
  },
  async upsertServicio(s: Servicio) {
    if (!supabase) return
    const { error } = await supabase.from('servicios').upsert({
      id: s.id, nombre: s.nombre, cat: s.cat, precio: s.precio, dur: s.dur,
      anticipo: s.anticipo, online: s.online, prof: s.prof,
      descripcion: s.descripcion ?? null,
      precio_visible: s.precioVisible ?? true,
      precio_variable: s.precioVariable ?? false,
      domicilio: s.domicilio ?? false,
      activo: s.activo ?? true,
    }, { onConflict: 'id' })
    if (error) { console.error('[db.upsertServicio]', error.message); throw error }
  },
  async deleteServicio(id: string) {
    if (!supabase) throw new Error('Sin conexión a Supabase')
    const { error } = await supabase.from('servicios').delete().eq('id', id)
    if (error) { console.error('[db.deleteServicio]', error.message); throw new Error(error.message) }
  },

  // — Clientas —
  // PostgREST corta cualquier select('*') sin rango en 1000 filas por
  // defecto, sin avisar — con 1300+ clientas eso significa que una parte
  // real de la base nunca llegaba a cargar en la app (y cuál parte exacta
  // podía variar entre cargas, porque tampoco había un orden explícito).
  // Se pagina en bloques de 1000 hasta agotar la tabla completa.
  async getClientas(): Promise<Clienta[]> {
    const data = await fetchAllRows('clientas', 'id')
    return data.map(mapClienta)
  },
  async upsertClienta(c: Clienta) {
    if (!supabase) return
    const { error } = await supabase.from('clientas').upsert(toClientaRow(c), { onConflict: 'id' })
    if (error) { console.error('[db.upsertClienta]', error.message); throw error }
  },
  async deleteClienta(id: string) {
    if (!supabase) throw new Error('Sin conexión a Supabase')
    const { error } = await supabase.from('clientas').delete().eq('id', id)
    if (error) { console.error('[db.deleteClienta]', error.message); throw error }
  },

  // — Citas —
  async getCitas(): Promise<{ hoy: Cita[]; futuras: Cita[] }> {
    if (!supabase) return { hoy: [], futuras: [] }
    const today = fechaLocalIso()
    const data = await fetchAllRows('citas', 'id')
    const all = data.map(mapCita)
    // Sin el "|| !c.fecha" del filtro anterior: una cita sin fecha real ya
    // no cuenta como "hoy" para siempre — ese hueco es justo lo que hacía
    // que citas de días anteriores (ya 'done'/'canc') se siguieran mostrando
    // como pendientes de hoy indefinidamente.
    return {
      hoy:    all.filter(c => c.fecha === today),
      futuras: all.filter(c => c.fecha && c.fecha > today),
    }
  },
  async upsertCita(c: Partial<Cita> & { id: string }) {
    if (!supabase) throw new Error('Sin conexión a Supabase')
    const row = toCitaRow(c)
    // Editar una cita existente se hace con UPDATE, no con upsert: el estilista
    // tiene permiso RLS para actualizar SUS propias citas, pero un upsert exige
    // además una política de INSERT que su rol no posee (INSERT ... ON CONFLICT
    // valida el INSERT aunque la fila ya exista). Si la fila no existe todavía
    // (cita nueva, que crea gestión), caemos a INSERT.
    const { data, error } = await supabase.from('citas').update(row).eq('id', c.id).select('id')
    if (error) { console.error('[db.upsertCita:update]', error.message); throw error }
    if (!data || data.length === 0) {
      const { error: insErr } = await supabase.from('citas').insert(row)
      if (insErr) { console.error('[db.upsertCita:insert]', insErr.message); throw insErr }
    }
  },
  async deleteCita(id: string) {
    if (!supabase) throw new Error('Sin conexión a Supabase')
    const { error } = await supabase.from('citas').delete().eq('id', id)
    if (error) { console.error('[db.deleteCita]', error.message); throw error }
  },

  // — Agendamiento público (Booking.tsx, sin sesión) —
  // Los tres RPC de abajo son las únicas puertas que 'anon' tiene hacia
  // citas/clientas (ver 060_booking_publico.sql) — nunca un select directo
  // a esas tablas, que expondría nombre/teléfono de toda la base de clientas.
  async disponibilidadPublica(fecha: string, estilistaId?: string | null): Promise<{ h: string; dur: number; est: string }[]> {
    if (!supabase) return []
    const { data, error } = await supabase.rpc('disponibilidad_publica', { p_fecha: fecha, p_estilista_id: estilistaId ?? null })
    if (error) { console.error('[db.disponibilidadPublica]', error.message); return [] }
    return data ?? []
  },
  // Pasa por la función booking-crear-reserva (no por RPC directo) — la RPC
  // ya no es llamable con la anon key (H-12: cualquiera podía automatizar
  // la creación de citas/clientas falsas, gratis). La función verifica
  // reCAPTCHA del lado del servidor antes de agendar de verdad.
  async crearReservaPublica(cita: {
    id: string; h: string; dur: number; srv: string; servicioId?: string; est: string
    fecha: string; total: number; ant: number; notas?: string
  }, clienta: { nombre: string; tel?: string; email?: string }, recaptchaToken?: string | null): Promise<{ citaId: string; clientaId: string }> {
    if (!supabase) throw new Error('Sin conexión a Supabase')
    const { data, error } = await supabase.functions.invoke('booking-crear-reserva', {
      body: {
        cita: {
          id: cita.id, h: cita.h, dur: cita.dur, srv: cita.srv, servicio_id: cita.servicioId ?? null,
          est: cita.est, fecha: cita.fecha, total: cita.total, ant: cita.ant, notas: cita.notas ?? null,
        },
        clienta: { nombre: clienta.nombre, tel: clienta.tel ?? null, email: clienta.email ?? null },
        basePath: import.meta.env.BASE_URL,
        recaptchaToken,
      },
    })
    if (error) throw new Error(data?.error || error.message)
    if (data?.error) throw new Error(data.error)
    return { citaId: data.cita_id, clientaId: data.clienta_id }
  },
  async consultarEstadoPagoPublico(referencia: string): Promise<{ estado: string; monto: number; reservaError?: string | null } | null> {
    if (!supabase) return null
    const { data, error } = await supabase.rpc('consultar_estado_pago_publico', { p_referencia: referencia })
    if (error) { console.error('[db.consultarEstadoPagoPublico]', error.message); return null }
    if (!data) return null
    return { estado: data.estado, monto: data.monto, reservaError: data.reserva_error }
  },
  // Crea el cobro en Mercado Pago (Checkout Pro) para un anticipo — referencia
  // es el id de la cita/apartado, no algo que se le ocurra al frontend.
  // Genérico a propósito: sirve igual para el anticipo de Booking que para
  // una futura pantalla de "cobro virtual" interna. metadataExtra viaja con
  // la preferencia y regresa intacto en el webhook cuando Mercado Pago
  // confirma el pago — Booking lo usa para pasar los datos de la cita/
  // clienta, que solo se agendan de verdad si el pago se aprueba.
  async crearPreferenciaPago(monto: number, referencia: string, descripcion?: string, metadataExtra?: Record<string, unknown>, recaptchaToken?: string | null): Promise<{ preferenceId: string; checkoutUrl: string }> {
    if (!supabase) throw new Error('Sin conexión a Supabase')
    // basePath le dice a la función qué entorno la llamó ('/' o '/preview/')
    // — sin esto, el pago de una prueba en preview escribiría en la tabla de
    // pagos_online de producción y regresaría al usuario al dominio raíz en
    // vez de /preview/ después de pagar. origen (el dominio real, ej.
    // https://robsen.com.mx) es necesario aparte de basePath porque el
    // agendamiento público ahora vive en dos dominios distintos con el
    // mismo basePath de producción ('/') — sin el dominio real, Mercado
    // Pago regresaría siempre a robseninterno.com sin importar desde dónde
    // se inició el pago.
    const { data, error } = await supabase.functions.invoke('mp-crear-preferencia', {
      body: { monto, referencia, descripcion, basePath: import.meta.env.BASE_URL, origen: window.location.origin, metadataExtra, recaptchaToken },
    })
    if (error) throw new Error(data?.error || error.message)
    if (data?.error) throw new Error(data.error)
    return { preferenceId: data.preference_id, checkoutUrl: data.checkout_url }
  },
  // H-15: pago aprobado pero la cita no se pudo agendar sola (ej. alguien
  // más tomó el horario mientras se pagaba) — antes solo se veía
  // consultando la base a mano. RPC en vez de select directo: filtrar por
  // una clave dentro de un jsonb desde el cliente es frágil, mejor
  // resuelto una sola vez en SQL.
  async getPagosConError(): Promise<{
    id: string; referencia: string; monto: number; reservaError: string
    clienteNombre?: string; clienteTel?: string; servicio?: string; fechaCita?: string; horaCita?: string
    creadoEn: string; actualizadoEn: string | null
  }[]> {
    if (!supabase) return []
    const { data, error } = await supabase.rpc('listar_pagos_con_error')
    if (error) { console.error('[db.getPagosConError]', error.message); return [] }
    return (data || []).map((p: any) => ({
      id: p.id, referencia: p.external_reference, monto: Number(p.monto),
      reservaError: p.detalle?.reserva_error || '',
      clienteNombre: p.detalle?.cliente_nombre, clienteTel: p.detalle?.cliente_tel,
      servicio: p.detalle?.servicio, fechaCita: p.detalle?.fecha_cita, horaCita: p.detalle?.hora_cita,
      creadoEn: p.creado_en, actualizadoEn: p.actualizado_en,
    }))
  },
  async marcarPagoErrorResuelto(id: string): Promise<void> {
    if (!supabase) return
    const { error } = await supabase.rpc('marcar_pago_error_resuelto', { p_id: id })
    if (error) throw new Error(error.message)
  },

  // — Ventas —
  async getVentas(): Promise<Venta[]> {
    if (!supabase) return []
    const [ventas, lineas] = await Promise.all([
      fetchAllRows('ventas', 'created_at'),
      fetchAllRows('lineas_venta', 'id'),
    ])
    return ventas.map(v => mapVenta(v, lineas)).sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''))
  },
  // Venta + líneas (+ descuento de stock si aplica) en una sola transacción
  // de Postgres — ver crear_venta_con_lineas en
  // supabase/migrations/028_crear_venta_con_lineas.sql. Si cualquier parte
  // falla, la función entera revierte sola; no hace falta compensación manual.
  async addVenta(v: Venta): Promise<Venta> {
    if (!supabase) throw new Error('Sin conexión a Supabase')
    const { data, error } = await supabase.rpc('crear_venta_con_lineas', {
      p_venta: {
        id: v.id, ticket: v.ticket, fecha: v.fecha, cliente: v.cliente,
        cliente_id: v.clienteId || null, pago: v.pago, estado: v.estado,
        descuento: v.desc, anticipo: v.anticipo, cita_id: v.citaId ?? null,
        pagos: v.pagos && v.pagos.length ? v.pagos : null,
      },
      p_lineas: v.lineas.map(l => ({
        tipo: l.tipo, nombre: l.nombre, producto_id: l.productoId ?? null,
        est: l.est ?? null, cant: l.cant, precio: l.precio, com: l.com,
        com_monto: l.comMonto ?? null,
      })),
    })
    if (error) { console.error('[db.addVenta]', error.message); throw error }
    return mapVenta(data.venta, data.lineas)
  },
  async updateVenta(id: string, patch: Partial<Venta>) {
    if (!supabase) return
    const row: Record<string, unknown> = {}
    if (patch.estado         !== undefined) row.estado            = patch.estado
    if (patch.anticipo       !== undefined) row.anticipo           = patch.anticipo
    if (patch.desc           !== undefined) row.descuento          = patch.desc
    if (patch.pago           !== undefined) row.pago               = patch.pago
    if (patch.saldoCobradoEn     !== undefined) row.saldo_cobrado_en     = patch.saldoCobradoEn
    if (patch.saldoCobradoMonto  !== undefined) row.saldo_cobrado_monto  = patch.saldoCobradoMonto
    if (Object.keys(row).length) {
      const { error } = await supabase.from('ventas').update(row).eq('id', id)
      if (error) { console.error('[db.updateVenta]', error.message); throw error }
    }
  },
  // Completa una venta de apartado EN SU LUGAR (sin borrarla y recrearla) —
  // ver completar_venta_apartado en 068_completar_venta_apartado.sql. La
  // venta conserva su `fecha` original (el día en que se cobró el
  // anticipo): es la clave de la que depende el corte de caja para no
  // atribuir el anticipo al día — y al método — en que se cobra el saldo.
  async completarVentaApartado(ventaId: string, args: {
    lineas: LineaVenta[]; clienteId: string; desc: number
    pago: string; pagos?: { metodo: string; monto: number }[]
    saldoCobradoMonto: number
  }): Promise<Venta> {
    if (!supabase) throw new Error('Sin conexión a Supabase')
    const { data, error } = await supabase.rpc('completar_venta_apartado', {
      p_venta_id: ventaId,
      p_lineas: args.lineas.map(l => ({
        tipo: l.tipo, nombre: l.nombre, producto_id: l.productoId ?? null,
        est: l.est ?? null, cant: l.cant, precio: l.precio, com: l.com,
        com_monto: l.comMonto ?? null,
      })),
      p_cliente_id: args.clienteId || null,
      p_descuento: args.desc,
      p_pago: args.pago,
      p_pagos: args.pagos && args.pagos.length ? args.pagos : null,
      p_saldo_cobrado_monto: args.saldoCobradoMonto,
    })
    if (error) { console.error('[db.completarVentaApartado]', error.message); throw error }
    return mapVenta(data.venta, data.lineas)
  },
  async getVentaByCitaId(citaId: string): Promise<Venta | null> {
    if (!supabase) return null
    const { data: vRow } = await supabase.from('ventas').select('*').eq('cita_id', citaId).maybeSingle()
    if (!vRow) return null
    const { data: lineas } = await supabase.from('lineas_venta').select('*').eq('venta_id', vRow.id)
    return mapVenta(vRow, lineas ?? [])
  },
  async deleteVenta(id: string) {
    if (!supabase) throw new Error('Sin conexión a Supabase')
    // Borrado transaccional que repone el stock de los productos y registra el
    // movimiento inverso (ver eliminar_venta en 031_eliminar_venta.sql).
    // lineas_venta cae por ON DELETE CASCADE dentro de la función.
    const { error } = await supabase.rpc('eliminar_venta', { p_venta_id: id })
    if (error) { console.error('[db.deleteVenta]', error.message); throw error }
  },

  // — Productos —
  async getProductos(): Promise<Producto[]> {
    return fetchAllRows<Producto>('productos', 'id')
  },
  async upsertProducto(p: Producto) {
    if (!supabase) throw new Error('Sin conexión a Supabase')
    const { error } = await supabase.from('productos').upsert(p, { onConflict: 'id' })
    if (error) { console.error('[db.upsertProducto]', error.message); throw new Error(error.message) }
  },
  async deleteProducto(id: string) {
    if (!supabase) throw new Error('Sin conexión a Supabase')
    const { error } = await supabase.from('productos').delete().eq('id', id)
    if (error) { console.error('[db.deleteProducto]', error.message); throw new Error(error.message) }
  },
  // Ajuste de stock por rol operativo (recepción / estilista): la política RLS
  // productos_update_stock_operativo permite el UPDATE solo si precio y costo no
  // cambian, por eso se actualiza únicamente la columna stock (no un upsert de la
  // fila completa, que exigiría permiso de escritura total del catálogo).
  async updateStock(id: string, stock: number) {
    if (!supabase) throw new Error('Sin conexión a Supabase')
    const { error } = await supabase.from('productos').update({ stock }).eq('id', id)
    if (error) { console.error('[db.updateStock]', error.message); throw new Error(error.message) }
  },

  // — Movimientos —
  async getMovimientos(): Promise<Movimiento[]> {
    if (!supabase) return []
    const { data } = await supabase.from('movimientos').select('*').order('fecha', { ascending: false }).limit(200)
    return (data ?? []) as Movimiento[]
  },
  async addMovimiento(m: Movimiento) {
    if (!supabase) throw new Error('Sin conexión a Supabase')
    const { error } = await supabase.from('movimientos').insert(m)
    if (error) { console.error('[db.addMovimiento]', error.message); throw new Error(error.message) }
  },

  // — Gastos —
  async getGastos(): Promise<Gasto[]> {
    const data = await fetchAllRows<Gasto>('gastos', 'id')
    return data.sort((a, b) => (b.fecha || '').localeCompare(a.fecha || ''))
  },
  async upsertGasto(g: Gasto) {
    if (!supabase) throw new Error('Sin conexión a Supabase')
    const { error } = await supabase.from('gastos').upsert(g, { onConflict: 'id' })
    if (error) { console.error('[db.upsertGasto]', error.message); throw new Error(error.message) }
  },
  async deleteGasto(id: string) {
    if (!supabase) throw new Error('Sin conexión a Supabase')
    const { error } = await supabase.from('gastos').delete().eq('id', id)
    if (error) { console.error('[db.deleteGasto]', error.message); throw new Error(error.message) }
  },

  // — Bloqueos —
  async getBloqueos(): Promise<Bloqueo[]> {
    if (!supabase) return []
    const { data } = await supabase.from('bloqueos').select('*')
    return (data ?? []) as Bloqueo[]
  },
  async upsertBloqueo(b: Bloqueo) {
    if (!supabase) throw new Error('Sin conexión a Supabase')
    const { error } = await supabase.from('bloqueos').upsert(b, { onConflict: 'id' })
    if (error) { console.error('[db.upsertBloqueo]', error.message); throw new Error(error.message) }
  },
  async deleteBloqueo(id: string) {
    if (!supabase) throw new Error('Sin conexión a Supabase')
    const { error } = await supabase.from('bloqueos').delete().eq('id', id)
    if (error) { console.error('[db.deleteBloqueo]', error.message); throw new Error(error.message) }
  },

  // — Plantillas —
  async getPlantillas(): Promise<Plantilla[]> {
    if (!supabase) return []
    const { data } = await supabase.from('plantillas').select('*')
    return (data ?? []) as Plantilla[]
  },
  async upsertPlantilla(p: Plantilla) {
    if (!supabase) throw new Error('Sin conexión a Supabase')
    const { error } = await supabase.from('plantillas').upsert(p, { onConflict: 'id' })
    if (error) { console.error('[db.upsertPlantilla]', error.message); throw new Error(error.message) }
  },

  // — Usuarios —
  async getUsuarios(): Promise<Usuario[]> {
    if (!supabase) return []
    const { data, error } = await supabase.from('usuarios').select('*')
    if (error) console.error('[db.getUsuarios]', error.message)
    return (data ?? []).map(mapUsuario)
  },
  // Selector de login (contexto anon, antes de autenticar): usa una función
  // que solo expone columnas seguras, nunca select('*') sobre la tabla real.
  async getUsuariosPublicos(): Promise<Usuario[]> {
    if (!supabase) return []
    const { data, error } = await supabase.rpc('listar_usuarios_publicos')
    if (error) console.error('[db.getUsuariosPublicos]', error.message)
    return (data ?? []).map(mapUsuarioPublico)
  },
  async getUsuarioById(id: string): Promise<Usuario | null> {
    if (!supabase) return null
    const { data, error } = await supabase.from('usuarios').select('*').eq('id', id).maybeSingle()
    if (error) console.error('[db.getUsuarioById]', error.message)
    return data ? mapUsuario(data) : null
  },
  // Nota: a diferencia de otros getters de este archivo, aquí SÍ se relanza
  // el error (en vez de tragárselo y devolver null) — el login offline
  // necesita distinguir "sin perfil / cuenta desactivada" (null real, sin
  // error) de "no se pudo verificar por falta de red" (error), para no
  // cerrar sesión y borrar cachés locales solo porque no hay conexión.
  async getUsuarioByAuthId(authUserId: string): Promise<Usuario | null> {
    if (!supabase) return null
    const { data, error } = await supabase.from('usuarios').select('*').eq('auth_user_id', authUserId).maybeSingle()
    if (error) { console.error('[db.getUsuarioByAuthId]', error.message); throw new Error(error.message) }
    return data ? mapUsuario(data) : null
  },
  async upsertUsuario(u: Usuario): Promise<Usuario> {
    if (!supabase) throw new Error('Sin conexión a Supabase')
    const { data, error } = await supabase
      .from('usuarios')
      .upsert(toUsuarioRow(u), { onConflict: 'id' })
      .select()
      .single()
    if (error) throw new Error(error.message)
    return mapUsuario(data)
  },
  async getUsuarioByEmailOrTel(query: string): Promise<Usuario | null> {
    if (!supabase) return null
    const q = query.toLowerCase().trim()
    const { data, error } = await supabase.rpc('buscar_usuario_login', { q })
    if (error) console.error('[db.getUsuarioByEmailOrTel]', error.message)
    const row = Array.isArray(data) ? data[0] : data
    return row ? mapUsuarioPublico(row) : null
  },
  // Indica si un usuario tiene historial real (auditoría o cortes de caja
  // a su nombre), para advertir antes de eliminarlo permanentemente.
  async tieneHistorial(usuarioId: string): Promise<boolean> {
    if (!supabase) return false
    const [audit, cierres] = await Promise.all([
      supabase.from('audit_logs').select('id', { count: 'exact', head: true }).eq('usuario_id', usuarioId),
      supabase.from('cierres_caja').select('id', { count: 'exact', head: true }).eq('usuario_id', usuarioId),
    ])
    return (audit.count ?? 0) > 0 || (cierres.count ?? 0) > 0
  },
  // Crea (o vincula, si ya existía) la cuenta de Supabase Auth de un usuario
  // y le envía un correo de invitación para que configure su contraseña.
  // Solo un admin autenticado puede llamar esto (lo valida la función también).
  async crearAccesoUsuario(usuarioId: string, email: string): Promise<{ invited: boolean }> {
    if (!supabase) throw new Error('Sin conexión a Supabase')
    const { data, error } = await supabase.functions.invoke('crear-acceso-usuario', {
      body: { usuarioId, email },
    })
    if (error) throw new Error(data?.error || error.message)
    if (data?.error) throw new Error(data.error)
    return { invited: !!data?.invited }
  },
  // Elimina el perfil y, si tenía cuenta de acceso, también la cuenta
  // de Supabase Auth. Solo un admin autenticado puede llamarlo.
  async eliminarUsuario(usuarioId: string): Promise<void> {
    if (!supabase) throw new Error('Sin conexión a Supabase')
    const { data, error } = await supabase.functions.invoke('eliminar-usuario', {
      body: { usuarioId },
    })
    if (error) throw new Error(data?.error || error.message)
    if (data?.error) throw new Error(data.error)
  },
  async clearUsuarioAvatar(id: string): Promise<Usuario> {
    if (!supabase) throw new Error('Sin conexión a Supabase')
    const { data, error } = await supabase
      .from('usuarios')
      .update({ avatar: null })
      .eq('id', id)
      .select()
      .single()
    if (error) throw new Error(error.message)
    return mapUsuario(data)
  },
  // Guarda el propio perfil (pantalla "Mi perfil"). Usa UPDATE, no UPSERT:
  // los roles no-admin (estilista, recepción) tienen política de UPDATE de su
  // propia fila pero NO de INSERT, y un upsert es un INSERT que RLS rechaza aun
  // cuando la fila ya existe — por eso les fallaba el guardado. Solo actualiza
  // campos seguros del perfil (no rol/activo), para que un self-update no pueda
  // escalar privilegios.
  async updateMiPerfil(u: Usuario): Promise<Usuario> {
    if (!supabase) throw new Error('Sin conexión a Supabase')
    const { data, error } = await supabase
      .from('usuarios')
      .update({ nombre: u.nombre, tel: u.tel, ini: u.ini, avatar: u.avatar ?? null, color: u.color ?? null })
      .eq('id', u.id)
      .select()
      .single()
    if (error) throw new Error(error.message)
    return mapUsuario(data)
  },

  // — Cierres de caja —
  async getCierresCaja(): Promise<CierreCaja[]> {
    if (!supabase) return []
    const { data, error } = await supabase.from('cierres_caja').select('*').order('cerrado_en', { ascending: false }).limit(60)
    if (error) { console.error('[db.getCierresCaja]', error.message); return [] }
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    return (data ?? []).map((r: any): CierreCaja => ({
      id: r.id, fecha: r.fecha, usuarioId: r.usuario_id ?? undefined, usuarioNombre: r.usuario_nombre ?? '',
      totalEfectivo: r.total_efectivo, totalTransferencia: r.total_transferencia, totalTarjeta: r.total_tarjeta,
      totalPendiente: r.total_pendiente, anticiposCobrados: r.anticipos_cobrados, saldosCobrados: r.saldos_cobrados,
      ventasTotal: r.ventas_total, efectivoContado: r.efectivo_contado, diferencia: r.diferencia,
      notas: r.notas ?? undefined, cerradoEn: r.cerrado_en,
    }))
  },
  async addCierreCaja(c: Omit<CierreCaja, 'id' | 'cerradoEn'>): Promise<void> {
    if (!supabase) return
    const { error } = await supabase.from('cierres_caja').insert({
      fecha: c.fecha, usuario_id: c.usuarioId ?? null, usuario_nombre: c.usuarioNombre,
      total_efectivo: c.totalEfectivo, total_transferencia: c.totalTransferencia, total_tarjeta: c.totalTarjeta,
      total_pendiente: c.totalPendiente, anticipos_cobrados: c.anticiposCobrados, saldos_cobrados: c.saldosCobrados,
      ventas_total: c.ventasTotal, efectivo_contado: c.efectivoContado, diferencia: c.diferencia,
      notas: c.notas ?? null,
    })
    if (error) { console.error('[db.addCierreCaja]', error.message); throw error }
  },

  // ─── WhatsApp: plantillas y cola de mensajes ──────────────────────────────
  async getWaPlantillas(): Promise<WaPlantilla[]> {
    if (!supabase) return []
    const { data, error } = await supabase.from('wa_plantillas').select('*').order('flujo')
    if (error) { console.error('[db.getWaPlantillas]', error.message); return [] }
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    return (data ?? []).map((r: any): WaPlantilla => ({
      id: r.id, nombre: r.nombre, idioma: r.idioma, categoria: r.categoria,
      flujo: r.flujo ?? undefined, cuerpo: r.cuerpo ?? '', estadoMeta: r.estado_meta, activa: r.activa,
    }))
  },
  async getWaMensajes(limite = 300): Promise<WaMensaje[]> {
    if (!supabase) return []
    const { data, error } = await supabase.from('wa_mensajes')
      .select('*').order('created_at', { ascending: false }).limit(limite)
    if (error) { console.error('[db.getWaMensajes]', error.message); return [] }
    return (data ?? []).map(mapWaMensaje)
  },
  // Hilo completo de UNA clienta (pestaña WhatsApp en su perfil, CRM.tsx) —
  // a diferencia de getWaMensajes (los últimos 300 de TODO el salón), esto
  // no se puede perder entre el ruido de otras conversaciones. Filtra por
  // clienta_id (lo que ya traen los triggers/webhook, ver
  // 070_resolver_clienta_por_tel.sql) con el teléfono como respaldo —
  // mensajes viejos de antes de ese cambio solo tienen tel.
  async getWaMensajesPorClienta(clientaId: string, tel?: string): Promise<WaMensaje[]> {
    if (!supabase) return []
    const tel10 = (tel || '').replace(/\D/g, '').slice(-10)
    let query = supabase.from('wa_mensajes').select('*').order('created_at', { ascending: true }).limit(200)
    if (clientaId && tel10) query = query.or(`clienta_id.eq.${clientaId},tel.ilike.%${tel10}`)
    else if (clientaId) query = query.eq('clienta_id', clientaId)
    else if (tel10) query = query.ilike('tel', `%${tel10}`)
    else return []
    const { data, error } = await query
    if (error) { console.error('[db.getWaMensajesPorClienta]', error.message); return [] }
    return (data ?? []).map(mapWaMensaje)
  },
  async insertWaMensajes(rows: Omit<WaMensaje, 'id' | 'createdAt'>[]): Promise<void> {
    if (!supabase || rows.length === 0) return
    const { error } = await supabase.from('wa_mensajes').insert(rows.map(toWaMensajeRow))
    if (error) { console.error('[db.insertWaMensajes]', error.message); throw new Error(error.message) }
  },
  // Vacía la cola de solicitudes pendientes (todo lo que no se ha enviado):
  // por aprobar, listos, borradores y fallidos. Conserva el historial enviado.
  async vaciarColaWa(): Promise<void> {
    if (!supabase) throw new Error('Sin conexión a Supabase')
    const { error } = await supabase.from('wa_mensajes').delete()
      .in('estado', ['borrador', 'pendiente_aprobacion', 'aprobado', 'fallido'])
    if (error) { console.error('[db.vaciarColaWa]', error.message); throw new Error(error.message) }
  },
  // Dispara el conector: envía por WhatsApp los mensajes en estado 'aprobado'.
  async enviarWaAprobados(): Promise<{ procesados: number }> {
    if (!supabase) throw new Error('Sin conexión a Supabase')
    const { data, error } = await supabase.functions.invoke('wa-enviar', { body: {} })
    if (error) throw new Error(error.message)
    return data as { procesados: number }
  },
  // Lee el estado real de las plantillas en Meta y lo refleja en wa_plantillas.
  async sincronizarWaPlantillas(): Promise<{ sincronizados: number }> {
    if (!supabase) throw new Error('Sin conexión a Supabase')
    const { data, error } = await supabase.functions.invoke('wa-templates', { body: { action: 'sync' } })
    if (error) throw new Error(error.message)
    return (data as { sincronizados: number }) ?? { sincronizados: 0 }
  },
  // Somete una plantilla de campaña (Campañas) a aprobación de Meta y la
  // refleja en wa_plantillas como 'pendiente' — se confirma su aprobación
  // real después con sincronizarWaPlantillas, igual que el resto.
  async crearPlantillaCampana(etiqueta: string, cuerpo: string): Promise<{ nombre: string }> {
    if (!supabase) throw new Error('Sin conexión a Supabase')
    const { data, error } = await supabase.functions.invoke('wa-templates', { body: { action: 'create-campana', etiqueta, cuerpo } })
    if (error) throw new Error(error.message)
    const r = data as { submitted?: { ok: boolean; data?: { error?: { message?: string } } }; nombre?: string; error?: string }
    if (r?.error) throw new Error(r.error)
    if (!r?.submitted?.ok) throw new Error(r?.submitted?.data?.error?.message || 'Meta rechazó la plantilla.')
    const nombre = r.nombre!
    const { error: dbError } = await supabase.from('wa_plantillas').upsert({
      nombre, idioma: 'es_MX', categoria: 'marketing', flujo: 'campana',
      cuerpo, estado_meta: 'pendiente', activa: true,
    }, { onConflict: 'nombre,idioma' })
    if (dbError) console.error('[db.crearPlantillaCampana]', dbError.message)
    return { nombre }
  },
  // Manda texto libre a una clienta desde la bandeja de conversaciones —
  // solo funciona dentro de la ventana de 24h de servicio al cliente.
  async responderWa(tel: string, texto: string): Promise<{ ok: boolean }> {
    if (!supabase) throw new Error('Sin conexión a Supabase')
    const { data, error } = await supabase.functions.invoke('wa-responder', { body: { tel, texto } })
    if (error) {
      // wa-responder manda un mensaje de error específico (ventana de 24h
      // cerrada, sin mensajes entrantes) en el cuerpo de la respuesta — el
      // cliente de Supabase no lo expone en `error.message` para respuestas
      // no-2xx, hay que leerlo del Response crudo.
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const ctx = (error as any)?.context
      const body = await ctx?.json?.().catch(() => null)
      throw new Error(body?.error || error.message)
    }
    return data as { ok: boolean }
  },
  // Sube un archivo (foto, audio, documento) al bucket privado wa-media,
  // previo a mandarlo por WhatsApp — path sugerido: `${tel10}/${Date.now()}-${file.name}`.
  async uploadWaMedia(path: string, file: File): Promise<{ path: string | null; error: string | null }> {
    if (!supabase) return { path: null, error: 'Sin conexión a Supabase.' }
    const { error } = await supabase.storage.from(BUCKET_WA_MEDIA).upload(path, file, { upsert: true })
    if (error) { console.error('[storage.uploadWaMedia]', path, error.message); return { path: null, error: error.message } }
    return { path, error: null }
  },
  // URL firmada temporal para mostrar/reproducir media de WhatsApp (nunca
  // pública ni permanente — mismo criterio que las fotos de clientas).
  async getWaMediaUrl(path: string, expiresIn = 3600): Promise<string | null> {
    if (!supabase || !path) return null
    const { data, error } = await supabase.storage.from(BUCKET_WA_MEDIA).createSignedUrl(path, expiresIn)
    if (error) { console.error('[storage.waMediaSignedUrl]', path, error.message); return null }
    return data?.signedUrl ?? null
  },
  // Manda una foto/audio/documento ya subido a wa-media — mismo límite de
  // ventana de 24h que el texto libre (Meta lo exige para cualquier mensaje
  // que no sea una plantilla aprobada).
  async responderWaMedia(tel: string, mediaPath: string, tipo: 'image' | 'audio' | 'video' | 'document', caption?: string): Promise<{ ok: boolean }> {
    if (!supabase) throw new Error('Sin conexión a Supabase')
    const { data, error } = await supabase.functions.invoke('wa-responder', { body: { tel, media: { path: mediaPath, tipo, caption } } })
    if (error) {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const ctx = (error as any)?.context
      const body = await ctx?.json?.().catch(() => null)
      throw new Error(body?.error || error.message)
    }
    return data as { ok: boolean }
  },
  async updateWaMensaje(id: string, patch: Partial<WaMensaje>): Promise<void> {
    if (!supabase) return
    const row: Record<string, unknown> = {}
    if (patch.estado             !== undefined) row.estado              = patch.estado
    if (patch.requiereAprobacion !== undefined) row.requiere_aprobacion = patch.requiereAprobacion
    if (patch.error              !== undefined) row.error               = patch.error
    if (patch.waMessageId        !== undefined) row.wa_message_id        = patch.waMessageId
    row.updated_at = new Date().toISOString()
    const { error } = await supabase.from('wa_mensajes').update(row).eq('id', id)
    if (error) { console.error('[db.updateWaMensaje]', error.message); throw new Error(error.message) }
  },
  // Borra un mensaje suelto de la bandeja (ej. un ping de prueba con cuerpo
  // ilegible) o toda una conversación (varios ids a la vez) — administración
  // manual de la bandeja de Conversaciones, no afecta el envío automático.
  async deleteWaMensajes(ids: string[]): Promise<void> {
    if (!supabase || ids.length === 0) return
    const { error } = await supabase.from('wa_mensajes').delete().in('id', ids)
    if (error) { console.error('[db.deleteWaMensajes]', error.message); throw new Error(error.message) }
  },

  // ─── WhatsApp: "contactado" manual compartido (reemplaza localStorage) ────
  async getContactosManual(): Promise<Record<string, { por: string; at: string }>> {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const data = await fetchAllRows<any>('wa_contactos_manual', 'item_id')
    const out: Record<string, { por: string; at: string }> = {}
    for (const r of data) out[r.item_id] = { por: r.contactado_por || '', at: r.contactado_at }
    return out
  },
  async marcarContactosManual(ids: string[], por: string): Promise<void> {
    if (!supabase || ids.length === 0) return
    const rows = ids.map(item_id => ({ item_id, contactado_por: por, contactado_at: new Date().toISOString() }))
    const { error } = await supabase.from('wa_contactos_manual').upsert(rows, { onConflict: 'item_id' })
    if (error) { console.error('[db.marcarContactosManual]', error.message); throw new Error(error.message) }
  },
  async desmarcarContactosManual(ids: string[]): Promise<void> {
    if (!supabase || ids.length === 0) return
    const { error } = await supabase.from('wa_contactos_manual').delete().in('item_id', ids)
    if (error) { console.error('[db.desmarcarContactosManual]', error.message); throw new Error(error.message) }
  },
  async limpiarContactosManual(): Promise<void> {
    if (!supabase) return
    const { error } = await supabase.from('wa_contactos_manual').delete().neq('item_id', '')
    if (error) { console.error('[db.limpiarContactosManual]', error.message); throw new Error(error.message) }
  },

  // ─── Carga completa desde Supabase ────────────────────────────────────────
  async loadAll() {
    if (!supabase) return null
    const results = await Promise.allSettled([
      db.getConfig(),
      db.getEstilistas(),
      db.getServicios(),
      db.getClientas(),
      db.getCitas(),
      db.getVentas(),
      db.getProductos(),
      db.getPlantillas(),
      db.getUsuarios(),
      db.getMovimientos(),
      db.getBloqueos(),
      db.getGastos(),
    ])
    const [cfg, est, srv, cl, citas, ventas, prod, plant, usr, movs, blqs, gsts] = results
    return {
      config:      cfg.status    === 'fulfilled' ? cfg.value    : null,
      estilistas:  est.status    === 'fulfilled' ? est.value    : [],
      servicios:   srv.status    === 'fulfilled' ? srv.value    : [],
      clientas:    cl.status     === 'fulfilled' ? cl.value     : [],
      citas:       citas.status  === 'fulfilled' ? citas.value  : { hoy: [], futuras: [] },
      ventas:      ventas.status === 'fulfilled' ? ventas.value : [],
      productos:   prod.status   === 'fulfilled' ? prod.value   : [],
      plantillas:  plant.status  === 'fulfilled' ? plant.value  : [],
      usuarios:    usr.status    === 'fulfilled' ? usr.value    : [],
      movimientos: movs.status   === 'fulfilled' ? movs.value   : [],
      bloqueos:    blqs.status   === 'fulfilled' ? blqs.value   : [],
      gastos:      gsts.status   === 'fulfilled' ? gsts.value   : [],
    }
  },

  // ─── Migración: sube todos los datos locales a Supabase ───────────────────
  async seedAll(data: RBData): Promise<boolean> {
    if (!supabase) return false
    try {
      await db.saveConfig(data.config)

      if (data.estilistas.length)
        await supabase.from('estilistas').upsert(data.estilistas, { onConflict: 'id' })

      if (data.servicios.length)
        await supabase.from('servicios').upsert(data.servicios, { onConflict: 'id' })

      if (data.clientas.length)
        await supabase.from('clientas').upsert(data.clientas.map(toClientaRow), { onConflict: 'id' })

      const allCitas = [...data.hoy, ...(data.citasFuturas || [])]
      if (allCitas.length)
        await supabase.from('citas').upsert(allCitas.map(toCitaRow), { onConflict: 'id' })

      if (data.productos.length)
        await supabase.from('productos').upsert(data.productos, { onConflict: 'id' })

      if (data.plantillas.length)
        await supabase.from('plantillas').upsert(data.plantillas, { onConflict: 'id' })

      if (data.usuarios.length)
        await supabase.from('usuarios').upsert(data.usuarios, { onConflict: 'id' })

      for (const v of data.ventas) {
        await supabase.from('ventas').upsert({
          id: v.id, ticket: v.ticket, fecha: v.fecha, cliente: v.cliente,
          cliente_id: v.clienteId || null, pago: v.pago, estado: v.estado,
          descuento: v.desc, anticipo: v.anticipo,
        }, { onConflict: 'id' })
        await supabase.from('lineas_venta').delete().eq('venta_id', v.id)
        if (v.lineas.length) {
          await supabase.from('lineas_venta').insert(
            v.lineas.map(l => ({
              venta_id: v.id, tipo: l.tipo, nombre: l.nombre,
              est: l.est ?? null, cant: l.cant, precio: l.precio, com: l.com,
            }))
          )
        }
      }

      if (data.movimientos.length)
        await supabase.from('movimientos').upsert(data.movimientos, { onConflict: 'id' })

      if (data.bloqueos?.length)
        await supabase.from('bloqueos').upsert(data.bloqueos, { onConflict: 'id' })

      if (data.gastos?.length)
        await supabase.from('gastos').upsert(data.gastos, { onConflict: 'id' })

      return true
    } catch (e) {
      console.error('[db.seedAll]', e)
      return false
    }
  },
}
