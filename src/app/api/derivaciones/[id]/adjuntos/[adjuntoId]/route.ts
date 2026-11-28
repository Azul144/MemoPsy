// src/app/api/derivaciones/[id]/adjuntos/[adjuntoId]/route.ts
// GET: el psicólogo que derivó ve o descarga un adjunto (se descifra en el momento).
// DELETE: lo borra.
import { type NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { authConfig } from "@/lib/auth/auth-config";
import { descifrarBytes } from "@/lib/auth/cifrado";
import { conAuditoria } from "@/lib/auditoria/con-auditoria";
import { initializeDatabase } from "@/lib/database";
import { accesoADerivacion } from "@/lib/derivaciones/acceso";

type Contexto = { params: Promise<{ id: string; adjuntoId: string }> };

async function autorizar(id: string) {
  const session = await getServerSession(authConfig);
  if (!session?.user) return { error: NextResponse.json({ error: "No autorizado" }, { status: 401 }) };
  const ds = await initializeDatabase();
  const acceso = await accesoADerivacion(ds, id, session.user);
  if (!acceso?.esAutor) return { error: NextResponse.json({ error: "Archivo no encontrado." }, { status: 404 }) };
  return { ds };
}

async function manejarGET(_request: NextRequest, { params }: Contexto) {
  const { id, adjuntoId } = await params;
  const { ds, error } = await autorizar(id);
  if (error) return error;
  const [fila] = await ds.query(
    "SELECT nombre, tipo_mime AS tipo, datos FROM derivacion_adjunto WHERE id_derivacion_adjunto = ? AND id_derivacion = ?",
    [adjuntoId, id],
  );
  if (!fila) return NextResponse.json({ error: "Archivo no encontrado." }, { status: 404 });
  const nombre = String(fila.nombre).replace(/[^\w.\- ]+/g, "_");
  return new NextResponse(new Uint8Array(descifrarBytes(fila.datos)), {
    headers: {
      "Content-Type": fila.tipo,
      "Content-Disposition": `inline; filename="${nombre}"`,
      "Cache-Control": "no-store",
    },
  });
}

async function manejarDELETE(_request: NextRequest, { params }: Contexto) {
  const { id, adjuntoId } = await params;
  const { ds, error } = await autorizar(id);
  if (error) return error;
  await ds.query("DELETE FROM derivacion_adjunto WHERE id_derivacion_adjunto = ? AND id_derivacion = ?", [adjuntoId, id]);
  return NextResponse.json({ ok: true });
}

export const GET = conAuditoria(manejarGET, { modulo: "Historia clínica", accion: "VER", detalle: "Consulta de un adjunto de derivación" });
export const DELETE = conAuditoria(manejarDELETE, { modulo: "Historia clínica", accion: "ELIMINAR", detalle: "Adjunto de derivación borrado" });
