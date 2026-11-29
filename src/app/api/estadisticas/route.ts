// src/app/api/estadisticas/route.ts
// GET ?periodo=anio|mes: estadísticas del psicólogo que inició sesión (solo las suyas).
import { type NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { authConfig } from "@/lib/auth/auth-config";
import { initializeDatabase } from "@/lib/database";
import { estadisticasDelPsicologo } from "@/lib/estadisticas/psicologo";

export async function GET(request: NextRequest) {
  const session = await getServerSession(authConfig);
  if (!session?.user) return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  if (!session.user.psicologoId) return NextResponse.json({ error: "Las estadísticas son del psicólogo." }, { status: 403 });
  const periodo = request.nextUrl.searchParams.get("periodo") === "mes" ? "mes" : "anio";
  try {
    const ds = await initializeDatabase();
    return NextResponse.json(await estadisticasDelPsicologo(ds, String(session.user.psicologoId), periodo));
  } catch (error) {
    console.error("Error en GET /api/estadisticas:", (error as Error)?.name);
    return NextResponse.json({ error: "No se pudieron calcular las estadísticas." }, { status: 500 });
  }
}
