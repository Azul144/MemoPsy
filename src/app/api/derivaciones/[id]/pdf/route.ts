// src/app/api/derivaciones/[id]/pdf/route.ts
// Carta de derivación en PDF, generada en el momento. La descargan el psicólogo que derivó
// y el paciente (si la derivación está visible para él), para llevarla al turno.
import { type NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { authConfig } from "@/lib/auth/auth-config";
import { conAuditoria } from "@/lib/auditoria/con-auditoria";
import { initializeDatabase } from "@/lib/database";
import { accesoADerivacion } from "@/lib/derivaciones/acceso";
import { datosParaCarta } from "@/lib/derivaciones/datos";
import { generarPdfDerivacion } from "@/lib/pdf/derivacion-pdf";

type Contexto = { params: Promise<{ id: string }> };

async function manejarGET(_request: NextRequest, { params }: Contexto) {
  const { id } = await params;
  const session = await getServerSession(authConfig);
  if (!session?.user) return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  try {
    const ds = await initializeDatabase();
    const acceso = await accesoADerivacion(ds, id, session.user);
    if (!acceso) return NextResponse.json({ error: "Derivación no encontrada." }, { status: 404 });
    const d = acceso.derivacion;
    const { paciente, psicologo } = await datosParaCarta(ds, d);
    const bytes = await generarPdfDerivacion({
      id: d.id,
      fecha: d.fechaCreacion,
      especialidad: d.especialidad,
      destino: d.destino,
      motivo: d.motivo,
      sugerencia: d.sugerencia,
      urgencia: d.urgencia,
      paciente,
      psicologo,
    });
    const archivo = `derivacion-${d.especialidad}-${paciente.apellido}`
      .normalize("NFD")
      .replace(/[̀-ͯ]/g, "")
      .replace(/[^a-zA-Z0-9-]+/g, "-")
      .toLowerCase();
    return new NextResponse(Buffer.from(bytes), {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${archivo}.pdf"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    console.error("Error en GET /api/derivaciones/[id]/pdf:", (error as Error)?.name);
    return NextResponse.json({ error: "No se pudo generar la carta." }, { status: 500 });
  }
}

export const GET = conAuditoria(manejarGET, { modulo: "Historia clínica", accion: "EXPORTAR_PDF", detalle: "Descarga de una carta de derivación" });
