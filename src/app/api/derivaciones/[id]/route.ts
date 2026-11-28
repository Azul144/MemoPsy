// src/app/api/derivaciones/[id]/route.ts
// PATCH: el psicólogo que derivó actualiza el seguimiento: estado, fecha del turno, conclusión
// (lo que respondió el otro profesional) y si el paciente la ve.
import { type NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { z } from "zod";
import { authConfig } from "@/lib/auth/auth-config";
import { conAuditoria } from "@/lib/auditoria/con-auditoria";
import { initializeDatabase } from "@/lib/database";
import { accesoADerivacion } from "@/lib/derivaciones/acceso";
import { ESTADOS_DERIVACION, actualizarDerivacion, buscarDerivacion } from "@/lib/derivaciones/datos";

const cambiosSchema = z.object({
  estado: z.enum(ESTADOS_DERIVACION).optional(),
  fechaTurno: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Fecha de turno inválida.").nullable().optional().or(z.literal("")),
  conclusion: z.string().trim().max(8000).nullable().optional(),
  visiblePaciente: z.boolean().optional(),
});

type Contexto = { params: Promise<{ id: string }> };

async function manejarPATCH(request: NextRequest, { params }: Contexto) {
  const { id } = await params;
  const session = await getServerSession(authConfig);
  if (!session?.user) return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  const ds = await initializeDatabase();
  const acceso = await accesoADerivacion(ds, id, session.user);
  if (!acceso) return NextResponse.json({ error: "Derivación no encontrada." }, { status: 404 });
  if (!acceso.esAutor) return NextResponse.json({ error: "Solo el psicólogo que derivó puede cambiarla." }, { status: 403 });

  const validacion = cambiosSchema.safeParse(await request.json().catch(() => null));
  if (!validacion.success) {
    return NextResponse.json({ error: validacion.error.issues[0]?.message ?? "Datos inválidos" }, { status: 400 });
  }
  try {
    await actualizarDerivacion(ds, id, { ...validacion.data, fechaTurno: validacion.data.fechaTurno || (validacion.data.fechaTurno === undefined ? undefined : null) });
    return NextResponse.json({ derivacion: await buscarDerivacion(ds, id) });
  } catch (error) {
    console.error("Error en PATCH /api/derivaciones/[id]:", (error as Error)?.name);
    return NextResponse.json({ error: "No se pudieron guardar los cambios." }, { status: 500 });
  }
}

export const PATCH = conAuditoria(manejarPATCH, { modulo: "Historia clínica", accion: "EDITAR", detalle: "Seguimiento de una derivación" });
