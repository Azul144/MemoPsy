// src/app/api/derivaciones/route.ts
// Derivaciones a otros profesionales de la salud (Ley 461 de Formosa, art. 11 b).
//  GET ?paciente=ID: el psicólogo ve las que le hizo a ese paciente (con motivo, estado y adjuntos).
//  GET sin parámetros: el paciente ve las suyas visibles (sin motivo ni conclusión).
//  POST: el psicólogo crea una derivación para un paciente que atiende.
import { type NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { z } from "zod";
import { authConfig } from "@/lib/auth/auth-config";
import { conAuditoria } from "@/lib/auditoria/con-auditoria";
import { initializeDatabase } from "@/lib/database";
import { atiendeAlPaciente } from "@/lib/historia-clinica/datos";
import { notificarPacientes } from "@/lib/notificaciones/notificar";
import {
  ESPECIALIDADES_DERIVACION,
  URGENCIAS,
  crearDerivacion,
  derivacionesDelPaciente,
  derivacionesParaElPaciente,
} from "@/lib/derivaciones/datos";

const texto = (max: number) => z.string().trim().max(max);

const nuevaSchema = z.object({
  pacienteId: z.union([z.string(), z.number()]).transform(String).refine((v) => /^\d+$/.test(v), "Paciente inválido."),
  especialidad: z.enum(ESPECIALIDADES_DERIVACION, { message: "Elegí a qué especialidad lo derivás." }),
  // Si eligió «Otra»: cuál, escrita o dictada (se guarda en lugar de «Otra»)
  especialidadOtra: texto(60).optional().default(""),
  destino: texto(200).optional().default(""),
  motivo: texto(4000).min(1, "Escribí el motivo de la derivación."),
  sugerencia: texto(2000).optional().default(""),
  urgencia: z.enum(URGENCIAS).default("normal"),
  visiblePaciente: z.boolean().default(true),
  acepta: z.literal(true, { message: "Confirmá que el paciente está de acuerdo con la derivación." }),
}).refine((d) => d.especialidad !== "Otra" || d.especialidadOtra, { message: "Escribí o dictá a qué especialidad lo derivás." });

async function manejarGET(request: NextRequest) {
  const session = await getServerSession(authConfig);
  if (!session?.user) return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  const ds = await initializeDatabase();
  const pacienteId = request.nextUrl.searchParams.get("paciente");

  if (pacienteId) {
    const psicologoId = session.user.psicologoId ? String(session.user.psicologoId) : null;
    if (!psicologoId) return NextResponse.json({ error: "Solo el psicólogo tratante ve las derivaciones." }, { status: 403 });
    if (!/^\d+$/.test(pacienteId) || !(await atiendeAlPaciente(ds, pacienteId, psicologoId))) {
      return NextResponse.json({ error: "Paciente no encontrado." }, { status: 404 });
    }
    return NextResponse.json({ derivaciones: await derivacionesDelPaciente(ds, pacienteId, psicologoId) });
  }

  if (!session.user.pacienteId) return NextResponse.json({ derivaciones: [] });
  return NextResponse.json({ derivaciones: await derivacionesParaElPaciente(ds, String(session.user.pacienteId)) });
}

async function manejarPOST(request: NextRequest) {
  const session = await getServerSession(authConfig);
  if (!session?.user) return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  const psicologoId = session.user.psicologoId ? String(session.user.psicologoId) : null;
  if (!psicologoId) return NextResponse.json({ error: "Solo un psicólogo puede derivar a un paciente." }, { status: 403 });

  const validacion = nuevaSchema.safeParse(await request.json().catch(() => null));
  if (!validacion.success) {
    return NextResponse.json({ error: validacion.error.issues[0]?.message ?? "Datos inválidos" }, { status: 400 });
  }
  const d = validacion.data;
  const especialidad = d.especialidad === "Otra" ? d.especialidadOtra : d.especialidad;
  try {
    const ds = await initializeDatabase();
    if (!(await atiendeAlPaciente(ds, d.pacienteId, psicologoId))) {
      return NextResponse.json({ error: "Paciente no encontrado." }, { status: 404 });
    }
    const id = await crearDerivacion(ds, d.pacienteId, psicologoId, {
      especialidad,
      destino: d.destino || null,
      motivo: d.motivo,
      sugerencia: d.sugerencia || null,
      urgencia: d.urgencia,
      visiblePaciente: d.visiblePaciente,
    });
    // El paciente se entera y descarga la carta desde Mi tratamiento (sin el motivo en el aviso)
    if (d.visiblePaciente) {
      await notificarPacientes([d.pacienteId], {
        tipo: "DERIVACION",
        titulo: "Derivación a otro profesional",
        mensaje: `Tu psicólogo/a te derivó a ${especialidad}.\nDescargá la carta en Mi tratamiento → Derivaciones y llevala al turno.`,
      });
    }
    return NextResponse.json({ id }, { status: 201 });
  } catch (error) {
    console.error("Error en POST /api/derivaciones:", (error as Error)?.name);
    return NextResponse.json({ error: "No se pudo guardar la derivación." }, { status: 500 });
  }
}

// RF 1.4 - Auditoría, sin el contenido clínico
export const GET = conAuditoria(manejarGET, { modulo: "Historia clínica", accion: "VER", detalle: "Consulta de derivaciones" });
export const POST = conAuditoria(manejarPOST, { modulo: "Historia clínica", accion: "CREAR", detalle: "Derivación a otro profesional" });
