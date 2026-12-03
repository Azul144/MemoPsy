// src/lib/pagos/listado.ts
// RF 3.5 - Lista de pagos de las sesiones, con sus totales.
// La usan la pantalla «Pagos», el PDF de la lista y el comprobante de cada pago.
// Recepción ve los pagos de todo el consultorio; el psicólogo, solo los de sus turnos.
import { In, type DataSource } from "typeorm"
import { PacienteTieneSesionEntity, SesionEntity } from "@/entities"
import { alcanceSesiones } from "@/lib/auth/alcance-sesiones"

export type EstadoFiltro = "pagados" | "pendientes" | "todos"

export interface FiltrosPagos {
  desde: string // yyyy-mm-dd (fecha del turno)
  hasta: string
  estado: EstadoFiltro
  medioId?: string | null
  psicologoId?: string | null
  paciente?: string | null // texto a buscar en nombre, apellido o DNI
}

export interface FilaPago {
  sesionId: string
  numero: string // número de comprobante interno (el del turno, con ceros)
  fechaTurno: string
  modalidad: string | null
  estadoTurno: string | null
  paciente: { nombre: string; apellido: string; dni: string | null; obraSocial: string | null } | null
  psicologo: { id: string; nombre: string; apellido: string; matricula: string | null } | null
  estadoPago: string
  medio: string | null
  monto: number | null
  comprobante: string | null
  registradoPor: string | null
  fechaPago: string | null
}

export interface ResumenPagos {
  cantidadPagados: number
  totalCobrado: number
  porMedio: { medio: string; cantidad: number; total: number }[]
  pendientesRealizados: number // turnos que ya pasaron y siguen sin pagar
}

export const numeroComprobante = (sesionId: string | number) => String(sesionId).padStart(6, "0")

const sinTildes = (t: string) => t.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase()

// Fecha por defecto: el mes en curso (hora de Argentina)
export function mesActual(): { desde: string; hasta: string } {
  const hoy = new Date(new Date().toLocaleString("en-US", { timeZone: "America/Argentina/Buenos_Aires" }))
  const a = hoy.getFullYear()
  const m = hoy.getMonth()
  const dos = (n: number) => String(n).padStart(2, "0")
  const ultimo = new Date(a, m + 1, 0).getDate()
  return { desde: `${a}-${dos(m + 1)}-01`, hasta: `${a}-${dos(m + 1)}-${dos(ultimo)}` }
}

const FECHA = /^\d{4}-\d{2}-\d{2}$/

export function leerFiltros(params: URLSearchParams): FiltrosPagos {
  const porDefecto = mesActual()
  const desde = FECHA.test(params.get("desde") ?? "") ? params.get("desde")! : porDefecto.desde
  const hasta = FECHA.test(params.get("hasta") ?? "") ? params.get("hasta")! : porDefecto.hasta
  const estado = params.get("estado")
  return {
    desde: desde <= hasta ? desde : hasta,
    hasta: desde <= hasta ? hasta : desde,
    estado: estado === "pendientes" || estado === "todos" ? estado : "pagados",
    medioId: params.get("medio") || null,
    psicologoId: params.get("psicologo") || null,
    paciente: params.get("paciente")?.trim() || null,
  }
}

type Usuario = Parameters<typeof alcanceSesiones>[0]

function aFila(s: SesionEntity, pts?: PacienteTieneSesionEntity): FilaPago {
  const p = pts?.paciente
  return {
    sesionId: String(s.id),
    numero: numeroComprobante(s.id),
    fechaTurno: s.fechaHoraInicio.toISOString(),
    modalidad: s.modalidad?.nombre ?? null,
    estadoTurno: s.estado?.nombre ?? null,
    paciente: p?.persona
      ? { nombre: p.persona.nombre, apellido: p.persona.apellido, dni: p.persona.dni ?? null, obraSocial: p.obraSocial?.nombre ?? null }
      : null,
    psicologo: s.psicologo?.persona
      ? { id: String(s.psicologo.id), nombre: s.psicologo.persona.nombre, apellido: s.psicologo.persona.apellido, matricula: s.psicologo.numeroLicencia || null }
      : null,
    estadoPago: s.estadoPago || "Pendiente",
    medio: s.medioDePago?.descripcion ?? null,
    monto: s.monto !== null && s.monto !== undefined ? Number(s.monto) : null,
    comprobante: s.comprobantePago ?? null,
    registradoPor: s.pagoRegistradoPor ?? null,
    fechaPago: s.fechaPago ? s.fechaPago.toISOString() : null,
  }
}

async function pacientesDe(ds: DataSource, ids: string[]) {
  const mapa = new Map<string, PacienteTieneSesionEntity>()
  if (ids.length === 0) return mapa
  const filas = await ds.getRepository(PacienteTieneSesionEntity).find({
    where: { sesionId: In(ids) },
    relations: ["paciente", "paciente.persona", "paciente.obraSocial"],
  })
  for (const f of filas) if (!mapa.has(String(f.sesionId))) mapa.set(String(f.sesionId), f)
  return mapa
}

function consultaBase(ds: DataSource) {
  return ds
    .getRepository(SesionEntity)
    .createQueryBuilder("s")
    .leftJoinAndSelect("s.psicologo", "psi")
    .leftJoinAndSelect("psi.persona", "psiPersona")
    .leftJoinAndSelect("s.medioDePago", "medio")
    .leftJoinAndSelect("s.estado", "estado")
    .leftJoinAndSelect("s.modalidad", "modalidad")
}

// null = el usuario no tiene alcance para ver pagos
function filtroAlcance(usuario: Usuario): { psicologoId: string | null } | null {
  const alcance = alcanceSesiones(usuario)
  if (alcance.tipo === "todas") return { psicologoId: null }
  if (alcance.tipo === "psicologo") return { psicologoId: alcance.id }
  return null
}

export async function buscarPagos(ds: DataSource, usuario: Usuario, f: FiltrosPagos) {
  const alcance = filtroAlcance(usuario)
  if (!alcance) return null

  const q = consultaBase(ds)
    .where("s.fecha_hora_inicio >= :desde AND s.fecha_hora_inicio < DATE_ADD(:hasta, INTERVAL 1 DAY)", { desde: f.desde, hasta: f.hasta })
    .andWhere("(estado.nombre IS NULL OR estado.nombre <> 'Cancelada')")
    .orderBy("s.fecha_hora_inicio", "DESC")

  const psicologo = alcance.psicologoId ?? f.psicologoId
  if (psicologo) q.andWhere("psi.id_psicologo = :psicologo", { psicologo })

  // Se traen todos los turnos del período: los pendientes se cuentan siempre, aunque se listen solo los pagados
  const sesiones = await q.getMany()
  const pacientes = await pacientesDe(ds, sesiones.map((s) => String(s.id)))
  let todas = sesiones.map((s) => aFila(s, pacientes.get(String(s.id))))

  if (f.paciente) {
    const buscado = sinTildes(f.paciente)
    todas = todas.filter((r) =>
      r.paciente ? sinTildes(`${r.paciente.nombre} ${r.paciente.apellido} ${r.paciente.dni ?? ""}`).includes(buscado) : false,
    )
  }

  const pagado = (r: FilaPago) => r.estadoPago === "Pagado"
  const filas = todas.filter((r) => {
    if (f.estado === "pagados" && !pagado(r)) return false
    if (f.estado === "pendientes" && pagado(r)) return false
    if (f.medioId && f.estado !== "pendientes" && pagado(r) && String(sesiones.find((s) => String(s.id) === r.sesionId)?.medioDePago?.id ?? "") !== String(f.medioId)) return false
    if (f.medioId && f.estado === "todos" && !pagado(r)) return false
    return true
  })

  const ahora = Date.now()
  const pagadas = filas.filter(pagado)
  const medios = new Map<string, { cantidad: number; total: number }>()
  for (const r of pagadas) {
    const m = medios.get(r.medio ?? "Sin medio") ?? { cantidad: 0, total: 0 }
    m.cantidad++
    m.total += r.monto ?? 0
    medios.set(r.medio ?? "Sin medio", m)
  }
  const resumen: ResumenPagos = {
    cantidadPagados: pagadas.length,
    totalCobrado: pagadas.reduce((t, r) => t + (r.monto ?? 0), 0),
    porMedio: [...medios.entries()].map(([medio, v]) => ({ medio, ...v })).sort((a, b) => b.total - a.total),
    pendientesRealizados: todas.filter((r) => !pagado(r) && new Date(r.fechaTurno).getTime() < ahora).length,
  }
  return { filas, resumen, verTodo: !alcance.psicologoId }
}

// Un pago, para su comprobante. null si no existe, no está pagado o no le corresponde verlo.
export async function buscarPago(ds: DataSource, usuario: Usuario, sesionId: string): Promise<FilaPago | null> {
  const alcance = filtroAlcance(usuario)
  if (!alcance || !/^\d+$/.test(sesionId)) return null
  const s = await consultaBase(ds).where("s.id_sesion = :id", { id: sesionId }).getOne()
  if (!s || s.estadoPago !== "Pagado") return null
  if (alcance.psicologoId && String(s.psicologo?.id ?? "") !== alcance.psicologoId) return null
  const pacientes = await pacientesDe(ds, [String(s.id)])
  return aFila(s, pacientes.get(String(s.id)))
}
