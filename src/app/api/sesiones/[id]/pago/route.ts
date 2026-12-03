// src/app/api/sesiones/[id]/pago/route.ts
// RF 3.5 - Registrar el estado de pago de una sesión.
// Va aparte del PUT de la sesión porque el pago se suele cargar cuando la sesión
// ya está Finalizada, y esas sesiones no se pueden editar.
import { conDetalleAuditoria, describirTurno, fechaHoraCorta } from "@/lib/auditoria/detalle"
import { type NextRequest, NextResponse } from "next/server"
import { conAuditoria } from "@/lib/auditoria/con-auditoria"
import { getServerSession } from "next-auth/next"
import { z } from "zod"
import { authConfig } from "@/lib/auth/auth-config"
import { alcanceSesiones } from "@/lib/auth/alcance-sesiones"
import { initializeDatabase } from "@/lib/database"
import { SesionEntity, MedioDePagoEntity } from "@/entities"
import { ESTADOS_PAGO, datosPago, pideComprobante, puedeVerPagos } from "@/lib/sesiones/pagos"
import { notificarRecepcion } from "@/lib/notificaciones/notificar"

const pagoSchema = z
  .object({
    estadoPago: z.enum(ESTADOS_PAGO),
    medioDePagoId: z.coerce.number().int().positive().nullable().optional(),
    monto: z.coerce.number().nonnegative({ message: "El monto no puede ser negativo" }).nullable().optional(),
    comprobante: z.string().trim().max(60, { message: "El número de comprobante es demasiado largo" }).nullable().optional(),
  })
  .refine((d) => d.estadoPago !== "Pagado" || !!d.medioDePagoId, {
    message: "Indicá cómo se pagó la sesión",
    path: ["medioDePagoId"],
  })

async function manejarPATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params
    const session = await getServerSession(authConfig)
    if (!session?.user) {
      return NextResponse.json({ error: "No autorizado" }, { status: 401 })
    }
    if (!puedeVerPagos(session.user)) {
      return NextResponse.json({ error: "Sin permisos para registrar pagos" }, { status: 403 })
    }

    const validacion = pagoSchema.safeParse(await request.json())
    if (!validacion.success) {
      return NextResponse.json({ error: "Datos inválidos", details: validacion.error.issues }, { status: 400 })
    }
    const { estadoPago, medioDePagoId, monto, comprobante } = validacion.data

    const dataSource = await initializeDatabase()
    const sesionRepository = dataSource.getRepository(SesionEntity)
    const sesion = await sesionRepository.findOne({ where: { id }, relations: ["psicologo", "medioDePago", "estado"] })
    if (!sesion) {
      return NextResponse.json({ error: "Sesión no encontrada" }, { status: 404 })
    }

    // El psicólogo solo registra pagos de sus propias sesiones; recepción, de todas
    const alcance = alcanceSesiones(session.user)
    const esSuya = alcance.tipo === "psicologo" && String(sesion.psicologo?.id ?? "") === alcance.id
    if (alcance.tipo !== "todas" && !esSuya) {
      return NextResponse.json({ error: "No tenés permiso para registrar el pago de esta sesión." }, { status: 403 })
    }

    const yaEstabaPagada = sesion.estadoPago === "Pagado"
    if (estadoPago === "Pagado") {
      const medio = await dataSource.getRepository(MedioDePagoEntity).findOne({ where: { id: String(medioDePagoId) } })
      if (!medio) {
        return NextResponse.json(
          { error: "Medio de pago inválido", details: [{ path: ["medioDePagoId"], message: "Medio de pago inválido" }] },
          { status: 400 },
        )
      }
      const numero = comprobante?.trim() || null
      if (pideComprobante(medio.descripcion) && !numero) {
        const mensaje = "Cargá el número de operación del QR o la transferencia"
        return NextResponse.json({ error: mensaje, details: [{ path: ["comprobante"], message: mensaje }] }, { status: 400 })
      }
      // Quién lo registra queda guardado: si se edita el pago, pasa a figurar quien lo cambió
      const persona = session.user.persona
      const nombre = persona ? `${persona.nombre ?? ""} ${persona.apellido ?? ""}`.trim() : ""
      const perfil = (session.user.perfiles ?? []).map((p: any) => p?.nombre).filter(Boolean)[0]
      const quien = `${nombre || session.user.email || "Usuario"}${perfil ? ` (${perfil})` : ""}`.slice(0, 120)

      sesion.estadoPago = "Pagado"
      sesion.medioDePago = medio
      sesion.monto = monto !== null && monto !== undefined ? monto.toFixed(2) : null
      sesion.comprobantePago = pideComprobante(medio.descripcion) ? numero : null
      sesion.pagoRegistradoPor = quien
      // Si ya estaba pagada se conserva la fecha original del pago
      sesion.fechaPago = sesion.fechaPago ?? new Date()
    } else {
      sesion.estadoPago = "Pendiente"
      sesion.medioDePago = null
      sesion.monto = null
      sesion.fechaPago = null
      sesion.comprobantePago = null
      sesion.pagoRegistradoPor = null
    }

    await sesionRepository.save(sesion)

    // RF 3.5 - Si la sesión ya se realizó y recién ahora se cobró, recepción se entera
    if (sesion.estado?.nombre === "Finalizada" && estadoPago === "Pagado" && !yaEstabaPagada) {
      await notificarRecepcion({ sesionId: id, tipo: "PAGO_REGISTRADO", usuarioQueCambia: session.user.id })
    }

    return conDetalleAuditoria(
      NextResponse.json({ message: "Pago registrado", pago: datosPago(sesion) }),
      `Pago ${estadoPago === "Pagado" ? "registrado" : "pendiente"}: ${await describirTurno(dataSource, id)}` +
        (estadoPago === "Pagado" && sesion.medioDePago ? ` · ${sesion.medioDePago.descripcion}` : "") +
        (sesion.comprobantePago ? ` · comprobante ${sesion.comprobantePago}` : ""),
    )
  } catch (error: any) {
    console.error("Error registrando pago de sesión:", error)
    return NextResponse.json({ error: "Error interno del servidor", details: error.message }, { status: 500 })
  }
}

// RF 1.4 - Registro de auditoría de esta ruta
export const PATCH = conAuditoria(manejarPATCH, { modulo: "Sesiones", accion: "REGISTRAR_PAGO", detalle: (d) => (d?.pago?.estado ? `Estado de pago: ${d.pago.estado}` : "Registro de pago") })
