export type EstadoCita = 'pend' | 'conf' | 'pay' | 'done' | 'canc' | 'no_asistio'
export type EstadoClienta = 'VIP' | 'Frecuente' | 'Activa' | 'Nueva' | 'Inactiva'
export type RolUsuario = 'admin' | 'gerente' | 'recepcion' | 'estilista'
export type UsoProducto = 'retail' | 'interno'
export type TipoLinea = 'servicio' | 'producto' | 'adicional'
export type EstadoVenta = 'pagada' | 'parcial' | 'pendiente' | 'apartado'
export type TipoMovimiento = 'entrada' | 'salida' | 'consumo'
export type EstadoMensaje = 'enviado' | 'entregado' | 'respondido'

// Excepción de comisión por servicio: un porcentaje o un monto fijo por
// unidad. Un número suelto se interpreta como porcentaje (retrocompat).
export type ComisionOverride = { tipo: 'porcentaje' | 'monto'; valor: number }

export interface Estilista {
  id: string
  nombre: string
  rol: string
  color: string
  ini: string
  com?: number
  // excepción por servicio: { [servicioId]: pct | { tipo, valor } } — si falta, se usa `com`
  comisiones?: Record<string, number | ComisionOverride>
  horarios?: boolean[]  // [Lun,Mar,Mié,Jue,Vie,Sáb,Dom]
  foto?: string
  bio?: string
}

export interface Servicio {
  id: string
  nombre: string
  cat: string
  precio: number
  dur: number
  anticipo: boolean
  online: boolean
  prof: string[]
  descripcion?: string
  precioVisible?: boolean   // mostrar precio en sitio de agendamiento
  precioVariable?: boolean  // precio/duración variable, consultar
  domicilio?: boolean       // servicio a domicilio disponible
  activo?: boolean          // false = no aparece para nuevas citas/ventas, sigue en historial
}

export interface FotoEntry {
  id: string
  antes: string
  despues: string
  fecha: string
  nota: string
}

export interface Clienta {
  id: string
  nombre: string
  tel: string
  email?: string
  estado: EstadoClienta
  ultima: string
  ticket: number
  fav: string
  est: string
  visitas: number
  gasto: number
  ini: string
  cumple: string
  ciclo: number
  notas?: string
  formulas?: { id: string; fecha: string; srv: string; formula: string; editadoEl?: string }[]
  fotos?: FotoEntry[]
  waOptin?: boolean   // consentimiento para recibir mensajes automáticos por WhatsApp
}

// Un servicio dentro de una cita. Una cita puede tener varios (ej. maquillaje +
// peinado). Cada servicio puede ir con distinto empleado (est) y a distinta
// hora (h) — así una clienta con 2 servicios en paralelo/otra hora no bloquea
// las horas de un solo empleado. Si est/h faltan, se usan los de la cita.
export interface CitaServicio {
  servicioId: string
  nombre: string
  precio: number
  dur: number
  est?: string
  h?: string
}

export interface Cita {
  id: string
  h: string
  dur: number          // suma de la duración de todos los servicios
  cl: string
  clienteId?: string
  tel?: string
  email?: string
  srv: string          // resumen: nombres de los servicios unidos con " + "
  servicioId?: string  // primer servicio (retrocompat / comisión)
  servicios?: CitaServicio[]  // detalle; si falta, la cita es de un solo servicio
  est: string
  estado: EstadoCita
  total: number        // suma del precio de todos los servicios
  ant: number
  notas?: string
  fecha?: string  // 'YYYY-MM-DD' — undefined significa hoy
}

export interface LineaVenta {
  tipo: TipoLinea
  nombre: string
  productoId?: string
  est: string | null
  cant: number
  precio: number
  com: number          // comisión en porcentaje
  comMonto?: number    // si está, comisión FIJA por unidad (ignora `com`)
}

export interface Venta {
  id: string
  ticket: string
  fecha: string
  cliente: string
  clienteId: string
  createdAt?: string   // timestamp real de creación (ISO), para cortes por rango
  pago: string
  pagos?: { metodo: string; monto: number }[]   // desglose si el cobro fue mixto
  estado: EstadoVenta
  desc: number
  anticipo: number
  lineas: LineaVenta[]
  citaId?: string
  saldoCobradoEn?: string
  saldoCobradoMonto?: number
}

export interface CierreCaja {
  id: string
  fecha: string
  usuarioId?: string
  usuarioNombre: string
  totalEfectivo: number
  totalTransferencia: number
  totalTarjeta: number
  totalPendiente: number
  anticiposCobrados: number
  saldosCobrados: number
  ventasTotal: number
  efectivoContado: number
  diferencia: number
  notas?: string
  cerradoEn: string
}

export interface Producto {
  id: string
  sku: string
  nombre: string
  marca: string
  cat: string
  uso: UsoProducto
  costo: number
  precio: number
  stock: number
  min: number
  vendidos: number
  // Comisión propia del producto (sobrescribe la global de "Productos"): un
  // porcentaje o un monto fijo por unidad. Si falta, se usa la global.
  comValor?: number
  comTipo?: 'porcentaje' | 'monto'
  foto?: string
  notas?: string
  proveedor?: string
}

export interface Movimiento {
  id: string
  fecha: string
  prod: string
  tipo: TipoMovimiento
  cant: number
  motivo: string
  ref: string
}

export interface Transaccion {
  id: string
  ticket: string
  fecha: string
  cliente: string
  est: string
  items: { n: string; q: number; p: number }[]
  total: number
  pago: string
  tipo: 'producto' | 'mixto'
}

export interface Mensaje {
  id: string
  cl: string
  est: string
  tipo: string
  estado: EstadoMensaje
  prev: string
  t: string
  sin: boolean
}

export interface Plantilla {
  id: string
  nombre: string
  icon: string
  txt: string
}

export interface Usuario {
  id: string
  nombre: string
  rol: RolUsuario
  ini: string
  color: string | null
  email: string
  tel: string
  activo: boolean
  ultimo: string
  avatar?: string
  estilistaId?: string
  authUserId?: string
}

export interface Rol {
  id: string
  nombre: string
  desc: string
  allow: string[] | '*'
}

export interface Modulo {
  id: string
  label: string
}

export interface Adicional {
  id: string
  nombre: string
  precio: number
  cat: string
}

export interface Bloqueo {
  id: string
  est: string
  h: string
  fin: string
  nota: string
  fecha?: string  // 'YYYY-MM-DD' — undefined = todos los días
}

export interface Gasto {
  id: string
  concepto: string
  monto: number
  fecha: string   // 'YYYY-MM-DD'
  categoria: string
}

// ─── WhatsApp (CRM automatizado) ─────────────────────────────────────────────
export type WaEstado =
  | 'borrador' | 'pendiente_aprobacion' | 'aprobado' | 'enviando'
  | 'enviado' | 'entregado' | 'leido' | 'respondido' | 'fallido' | 'cancelado'

export interface WaPlantilla {
  id: string
  nombre: string
  idioma: string
  categoria: string
  flujo?: string
  cuerpo: string
  estadoMeta: string   // borrador | pendiente | aprobada | rechazada
  activa: boolean
}

export interface WaMensaje {
  id: string
  clientaId?: string
  tel: string
  flujo: string
  plantilla?: string
  variables: Record<string, string | number>
  cuerpo: string
  mediaPath?: string
  mediaTipo?: 'image' | 'audio' | 'video' | 'document' | 'sticker'
  estado: WaEstado
  requiereAprobacion: boolean
  programadoPara?: string
  enviadoAt?: string
  waMessageId?: string
  error?: string
  citaId?: string
  creadoPor: string
  createdAt: string
}

export interface NavItem {
  id: string
  label: string
  icon: string
  title: string
  sub: string
  badge?: number
}

export interface NavGroup {
  grupo: string
  items: NavItem[]
}

export type SlotMinutos = 15 | 30 | 60

export interface SalonConfig {
  agendaStart: number
  agendaEnd: number
  slotMin: SlotMinutos
  diasAbiertos: [boolean, boolean, boolean, boolean, boolean, boolean, boolean]  // Lun-Dom

  nombre: string
  direccion: string
  tel: string
  whatsapp: string

  anticipoPct: number
  requerirAnticipo: boolean
  iva: 0 | 16
  metodospago: { efectivo: boolean; tarjeta: boolean; transferencia: boolean; credito: boolean }

  acento: string

  comisiones: Record<string, number>
  escalaComisiones: { limite: number | null; pct: number }[]

  // Permisos de módulos configurables por rol. Mapa { rolId: [moduloId, …] }.
  // Si un rol no aparece, se usa el permiso por defecto de mockData. El rol
  // admin nunca se guarda aquí: siempre tiene acceso total.
  permisos?: Record<string, string[]>

  logo?: string

  notifs: {
    citas: boolean
    recordatorios: boolean
    anticipos: boolean
    stock: boolean
    inactivas: boolean
    cumples: boolean
  }

  // Modo prueba de WhatsApp: mientras está activo, el envío real (cron y
  // manual) solo entrega mensajes dirigidos a waTestTel, sin importar qué
  // más haya en la cola. Se apaga para lanzar el envío a todas las clientas.
  waModoPrueba: boolean
  waTestTel?: string

  // Modo mantenimiento: bloquea el acceso a todo el sistema (incluso a
  // quien ya tenía sesión iniciada) con una pantalla honesta de "en
  // mantenimiento, contacta a soporte" — para ventanas de trabajo como
  // rotar credenciales de todo el equipo sin que alguien entre a medias.
  mantenimiento?: boolean
  mantenimientoMensaje?: string
}

export interface RBData {
  config: SalonConfig
  estilistas: Estilista[]
  servicios: Servicio[]
  clientas: Clienta[]
  estadosCita: Record<string, { k: string; label: string }>
  hoy: Cita[]
  citasFuturas: Cita[]
  servMasVendidos: { srv: string; n: number; ingreso: number }[]
  ventas7: { d: string; v: number }[]
  ventasMes: { d: string; v: number }[]
  finanzas: {
    ingresosServicio: number
    ingresosProducto: number
    gastos: number
    anticipos: number
    comisiones: number
    utilidad: number
  }
  ingresosPorCategoria: { cat: string; v: number; c: string }[]
  mensajes: Mensaje[]
  plantillas: Plantilla[]
  modulos: Modulo[]
  roles: Record<string, Rol>
  usuarios: Usuario[]
  productos: Producto[]
  marcas: string[]
  transacciones: Transaccion[]
  movimientos: Movimiento[]
  adicionales: Adicional[]
  ventas: Venta[]
  bloqueos: Bloqueo[]
  gastos: Gasto[]
}
