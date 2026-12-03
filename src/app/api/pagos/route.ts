// src/app/api/pagos/route.ts
// RF 3.5 - Lista de pagos de las sesiones con sus totales (pantalla «Pagos»).
// Recepción ve todo el consultorio; el psicólogo, solo sus turnos.
import { type NextRequest, NextResponse } from "next/server"
import { getServerSession } from "next-auth/next"
import { authConfig } from "@/lib/auth/auth-config"
import { initializeDatabase } from "@/lib/database"
import { puedeConsultarPagos } from "@/lib/sesiones/pagos"
import { buscarPagos, leerFiltros } from "@/lib/pagos/listado"

export async function GET(request: NextRequest) {
  const session = await getServerSession(authConfig)
  if (!session?.user) return NextResponse.json({ error: "No autorizado" }, { status: 401 })
  if (!puedeConsultarPagos(session.user)) return NextResponse.json({ error: "Sin permisos para ver pagos" }, { status: 403 })
  try {
    const filtros = leerFiltros(request.nextUrl.searchParams)
    const datos = await buscarPagos(await initializeDatabase(), session.user, filtros)
    if (!datos) return NextResponse.json({ error: "Sin permisos para ver pagos" }, { status: 403 })
    return NextResponse.json({ filtros, ...datos })
  } catch (error) {
    console.error("Error en GET /api/pagos:", (error as Error)?.message)
    return NextResponse.json({ error: "No se pudieron cargar los pagos." }, { status: 500 })
  }
}
