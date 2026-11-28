// src/app/api/derivaciones/[id]/adjuntos/route.ts
// POST: el psicólogo que derivó adjunta la respuesta del otro profesional o resultados de estudios
// (foto JPG/PNG o PDF, hasta 10 MB). Se guarda cifrado en la base; nada queda en el disco del servidor.
import { type NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { authConfig } from "@/lib/auth/auth-config";
import { cifrarBytes } from "@/lib/auth/cifrado";
import { conAuditoria } from "@/lib/auditoria/con-auditoria";
import { initializeDatabase } from "@/lib/database";
import { accesoADerivacion } from "@/lib/derivaciones/acceso";
import { tipoDeImagen } from "@/lib/informes/imagenes";

const MAX_BYTES = 10 * 1024 * 1024;
const MAX_ADJUNTOS = 15;

// Se mira el contenido real del archivo, no la extensión
function tipoDeAdjunto(datos: Buffer): string | null {
  if (datos.length > 4 && datos.subarray(0, 5).toString("latin1") === "%PDF-") return "application/pdf";
  return tipoDeImagen(datos);
}

type Contexto = { params: Promise<{ id: string }> };

async function manejarPOST(request: NextRequest, { params }: Contexto) {
  const { id } = await params;
  const session = await getServerSession(authConfig);
  if (!session?.user) return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  const ds = await initializeDatabase();
  const acceso = await accesoADerivacion(ds, id, session.user);
  if (!acceso) return NextResponse.json({ error: "Derivación no encontrada." }, { status: 404 });
  if (!acceso.esAutor) return NextResponse.json({ error: "Solo el psicólogo que derivó puede adjuntar archivos." }, { status: 403 });

  let formulario: FormData;
  try {
    formulario = await request.formData();
  } catch {
    return NextResponse.json({ error: "No se recibió el archivo." }, { status: 400 });
  }
  const archivo = formulario.get("archivo");
  if (!(archivo instanceof Blob) || archivo.size === 0) return NextResponse.json({ error: "No se recibió el archivo." }, { status: 400 });
  if (archivo.size > MAX_BYTES) return NextResponse.json({ error: "El archivo supera los 10 MB." }, { status: 400 });
  if (acceso.derivacion.adjuntos.length >= MAX_ADJUNTOS) {
    return NextResponse.json({ error: `Cada derivación admite hasta ${MAX_ADJUNTOS} archivos.` }, { status: 400 });
  }

  const datos = Buffer.from(await archivo.arrayBuffer());
  const tipo = tipoDeAdjunto(datos);
  if (!tipo) return NextResponse.json({ error: "El archivo tiene que ser una foto (JPG o PNG) o un PDF." }, { status: 400 });

  const nombreRecibido = typeof (archivo as File).name === "string" ? (archivo as File).name.trim() : "";
  const nombre = (nombreRecibido || `adjunto-${acceso.derivacion.adjuntos.length + 1}`).slice(0, 255);
  try {
    const r = await ds.query(
      "INSERT INTO derivacion_adjunto (id_derivacion, nombre, tipo_mime, datos) VALUES (?, ?, ?, ?)",
      [id, nombre, tipo, cifrarBytes(datos)],
    );
    return NextResponse.json({ adjunto: { id: String(r.insertId), nombre, tipo, fecha: new Date().toISOString() } }, { status: 201 });
  } catch (error) {
    console.error("Error al adjuntar a la derivación:", (error as Error)?.name);
    return NextResponse.json({ error: "No se pudo guardar el archivo." }, { status: 500 });
  }
}

export const POST = conAuditoria(manejarPOST, { modulo: "Historia clínica", accion: "CREAR", detalle: "Adjunto en una derivación" });
