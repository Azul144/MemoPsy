// src/app/api/tests/route.ts
// Tests aplicados al paciente. Solo el psicólogo tratante; el paciente no los ve.
//  GET ?paciente=ID: los tests que este psicólogo le tomó a ese paciente (historia clínica y carpeta).
//  GET ?informe=ID: los tests cargados en esa nota clínica.
//  POST: carga un test en la nota clínica de la sesión (test, resultados por área e interpretación).
//        La fecha del test es la de la nota; el paciente tiene que estar asociado a la nota.
import { type NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { authConfig } from "@/lib/auth/auth-config";
import { conAuditoria } from "@/lib/auditoria/con-auditoria";
import { initializeDatabase } from "@/lib/database";
import { atiendeAlPaciente } from "@/lib/historia-clinica/datos";
import { crearTest, diaDeLaNota, testsDeLaNota, testsDelPaciente } from "@/lib/tests/datos";
import { datosDelTest, testSchema } from "@/lib/tests/validacion";

async function manejarGET(request: NextRequest) {
  const session = await getServerSession(authConfig);
  if (!session?.user) return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  const psicologoId = session.user.psicologoId ? String(session.user.psicologoId) : null;
  if (!psicologoId) return NextResponse.json({ error: "Solo el psicólogo tratante ve los tests." }, { status: 403 });

  const ds = await initializeDatabase();
  const informeId = request.nextUrl.searchParams.get("informe");
  if (informeId !== null) {
    if (!/^\d+$/.test(informeId)) return NextResponse.json({ error: "Nota no encontrada." }, { status: 404 });
    return NextResponse.json({ tests: await testsDeLaNota(ds, informeId, psicologoId) });
  }

  const pacienteId = request.nextUrl.searchParams.get("paciente") ?? "";
  if (!/^\d+$/.test(pacienteId) || !(await atiendeAlPaciente(ds, pacienteId, psicologoId))) {
    return NextResponse.json({ error: "Paciente no encontrado." }, { status: 404 });
  }
  return NextResponse.json({ tests: await testsDelPaciente(ds, pacienteId, psicologoId) });
}

async function manejarPOST(request: NextRequest) {
  const session = await getServerSession(authConfig);
  if (!session?.user) return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  const psicologoId = session.user.psicologoId ? String(session.user.psicologoId) : null;
  if (!psicologoId) return NextResponse.json({ error: "Solo un psicólogo puede cargar tests." }, { status: 403 });

  const body = await request.json().catch(() => null);
  const pacienteId = String(body?.pacienteId ?? "");
  const informeId = String(body?.informeId ?? "");
  const validacion = testSchema.safeParse(body);
  if (!validacion.success) {
    return NextResponse.json({ error: validacion.error.issues[0]?.message ?? "Datos inválidos" }, { status: 400 });
  }
  try {
    const ds = await initializeDatabase();
    if (!/^\d+$/.test(pacienteId) || !(await atiendeAlPaciente(ds, pacienteId, psicologoId))) {
      return NextResponse.json({ error: "Paciente no encontrado." }, { status: 404 });
    }
    const fecha = await diaDeLaNota(ds, informeId, psicologoId, pacienteId);
    if (!fecha) return NextResponse.json({ error: "El test se carga en una nota clínica tuya de ese paciente." }, { status: 400 });
    const id = await crearTest(ds, pacienteId, psicologoId, informeId, datosDelTest(validacion.data, fecha));
    return NextResponse.json({ id }, { status: 201 });
  } catch (error) {
    console.error("Error en POST /api/tests:", (error as Error)?.name);
    return NextResponse.json({ error: "No se pudo guardar el test." }, { status: 500 });
  }
}

// RF 1.4 - Auditoría, sin el contenido clínico
export const GET = conAuditoria(manejarGET, { modulo: "Historia clínica", accion: "VER", detalle: "Consulta de tests aplicados" });
export const POST = conAuditoria(manejarPOST, { modulo: "Historia clínica", accion: "CREAR", detalle: "Carga de un test aplicado" });
