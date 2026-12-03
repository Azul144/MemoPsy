// src/app/api/pagos/[id]/comprobante/route.ts
// RF 3.5 - Comprobante interno de un pago (PDF). [id] = id del turno.
// Lo descargan recepción (cualquier turno) y el psicólogo (solo los suyos).
import { type NextRequest, NextResponse } from "next/server"
import { getServerSession } from "next-auth/next"
import { authConfig } from "@/lib/auth/auth-config"
import { conAuditoria } from "@/lib/auditoria/con-auditoria"
import { initializeDatabase } from "@/lib/database"
import { puedeConsultarPagos } from "@/lib/sesiones/pagos"
import { buscarPago } from "@/lib/pagos/listado"
import { generarPdfComprobantePago } from "@/lib/pdf/pagos-pdf"
import { nombreDeUsuario } from "@/lib/pagos/usuario"

async function manejarGET(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const session = await getServerSession(authConfig)
  if (!session?.user) return NextResponse.json({ error: "No autorizado" }, { status: 401 })
  if (!puedeConsultarPagos(session.user)) return NextResponse.json({ error: "Sin permisos para ver pagos" }, { status: 403 })
  try {
    const pago = await buscarPago(await initializeDatabase(), session.user, id)
    if (!pago) return NextResponse.json({ error: "No hay un pago registrado para ese turno." }, { status: 404 })
    const bytes = await generarPdfComprobantePago(pago, nombreDeUsuario(session.user))
    return new NextResponse(Buffer.from(bytes), {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="comprobante-pago-${pago.numero}.pdf"`,
        "Cache-Control": "no-store",
      },
    })
  } catch (error) {
    console.error("Error en GET /api/pagos/[id]/comprobante:", (error as Error)?.message)
    return NextResponse.json({ error: "No se pudo generar el comprobante." }, { status: 500 })
  }
}

export const GET = conAuditoria(manejarGET, { modulo: "Sesiones", accion: "EXPORTAR_PDF", detalle: "Descarga de un comprobante de pago" })
