// src/app/api/recepcion/resumen/route.ts
// «Mi día» de recepción: pacientes nuevos y turnos dados en un día (?fecha=aaaa-mm-dd; sin fecha, hoy).
//  - Recepcionista: solo lo suyo.
//  - Administrador y Auditor (Ver Auditoría): lo de todas las recepcionistas.
import { type NextRequest, NextResponse } from "next/server"
import { getServerSession } from "next-auth/next"
import { authConfig } from "@/lib/auth/auth-config"
import { initializeDatabase } from "@/lib/database"
import { resumenDelDia } from "@/lib/recepcion/resumen-dia"

const hoyEnArgentina = () => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Argentina/Buenos_Aires" }).format(new Date())

export async function GET(request: NextRequest) {
  const session = await getServerSession(authConfig)
  if (!session?.user) return NextResponse.json({ error: "No autorizado" }, { status: 401 })

  const permisos = session.user.permisos?.map((p) => p.nombre) ?? []
  const veTodo = permisos.includes("Ver Auditoría")
  if (!veTodo && !permisos.includes("Asignar Profesional")) {
    return NextResponse.json({ error: "Sin permiso para ver el resumen de recepción" }, { status: 403 })
  }

  const pedida = request.nextUrl.searchParams.get("fecha")?.trim() ?? ""
  const fecha = /^\d{4}-\d{2}-\d{2}$/.test(pedida) ? pedida : hoyEnArgentina()

  try {
    const ds = await initializeDatabase()
    const recepcionistas = await resumenDelDia(ds, fecha, veTodo ? undefined : String(session.user.id))
    return NextResponse.json({ fecha, todas: veTodo, recepcionistas })
  } catch (error) {
    console.error("Error en GET /api/recepcion/resumen:", (error as Error)?.name)
    return NextResponse.json({ error: "No se pudo armar el resumen del día." }, { status: 500 })
  }
}
