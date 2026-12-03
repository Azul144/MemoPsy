// src/app/api/pagos/pdf/route.ts
// RF 3.5 - La lista de pagos en PDF, con los mismos filtros que la pantalla.
import { type NextRequest, NextResponse } from "next/server"
import { getServerSession } from "next-auth/next"
import { authConfig } from "@/lib/auth/auth-config"
import { conAuditoria } from "@/lib/auditoria/con-auditoria"
import { initializeDatabase } from "@/lib/database"
import { puedeConsultarPagos } from "@/lib/sesiones/pagos"
import { buscarPagos, leerFiltros } from "@/lib/pagos/listado"
import { generarPdfListaPagos } from "@/lib/pdf/pagos-pdf"
import { nombreDeUsuario } from "@/lib/pagos/usuario"

async function manejarGET(request: NextRequest) {
  const session = await getServerSession(authConfig)
  if (!session?.user) return NextResponse.json({ error: "No autorizado" }, { status: 401 })
  if (!puedeConsultarPagos(session.user)) return NextResponse.json({ error: "Sin permisos para ver pagos" }, { status: 403 })
  try {
    const filtros = leerFiltros(request.nextUrl.searchParams)
    const datos = await buscarPagos(await initializeDatabase(), session.user, filtros)
    if (!datos) return NextResponse.json({ error: "Sin permisos para ver pagos" }, { status: 403 })
    const bytes = await generarPdfListaPagos({ filtros, ...datos, generadoPor: nombreDeUsuario(session.user) })
    return new NextResponse(Buffer.from(bytes), {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="pagos-${filtros.desde}-al-${filtros.hasta}.pdf"`,
        "Cache-Control": "no-store",
      },
    })
  } catch (error) {
    console.error("Error en GET /api/pagos/pdf:", (error as Error)?.message)
    return NextResponse.json({ error: "No se pudo generar el PDF." }, { status: 500 })
  }
}

export const GET = conAuditoria(manejarGET, { modulo: "Sesiones", accion: "EXPORTAR_PDF", detalle: "Descarga de la lista de pagos" })
