// src/app/api/tests/[id]/route.ts
// PUT: el psicólogo que cargó el test lo corrige (la fecha no cambia: es la de la nota). DELETE: lo borra (por ejemplo, si lo cargó en el paciente equivocado).
import { type NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { authConfig } from "@/lib/auth/auth-config";
import { conAuditoria } from "@/lib/auditoria/con-auditoria";
import { initializeDatabase } from "@/lib/database";
import type { DataSource } from "typeorm";
import { actualizarTest, borrarTest, testDelPsicologo, type TestAplicado } from "@/lib/tests/datos";
import { datosDelTest, testSchema } from "@/lib/tests/validacion";

type Contexto = { params: Promise<{ id: string }> };

type Acceso = { error: NextResponse } | { ds: DataSource; psicologoId: string; test: TestAplicado };

async function testDeLaSesion(id: string): Promise<Acceso> {
  const session = await getServerSession(authConfig);
  if (!session?.user) return { error: NextResponse.json({ error: "No autorizado" }, { status: 401 }) };
  const psicologoId = session.user.psicologoId ? String(session.user.psicologoId) : null;
  if (!psicologoId) return { error: NextResponse.json({ error: "Solo el psicólogo tratante cambia los tests." }, { status: 403 }) };
  const ds = await initializeDatabase();
  const test = await testDelPsicologo(ds, id, psicologoId);
  if (!test) return { error: NextResponse.json({ error: "Test no encontrado." }, { status: 404 }) };
  return { ds, psicologoId, test };
}

async function manejarPUT(request: NextRequest, { params }: Contexto) {
  const { id } = await params;
  const acceso = await testDeLaSesion(id);
  if ("error" in acceso) return acceso.error;

  const validacion = testSchema.safeParse(await request.json().catch(() => null));
  if (!validacion.success) {
    return NextResponse.json({ error: validacion.error.issues[0]?.message ?? "Datos inválidos" }, { status: 400 });
  }
  try {
    await actualizarTest(acceso.ds, id, datosDelTest(validacion.data, acceso.test.fecha));
    return NextResponse.json({ test: await testDelPsicologo(acceso.ds, id, acceso.psicologoId) });
  } catch (error) {
    console.error("Error en PUT /api/tests/[id]:", (error as Error)?.name);
    return NextResponse.json({ error: "No se pudieron guardar los cambios." }, { status: 500 });
  }
}

async function manejarDELETE(_request: NextRequest, { params }: Contexto) {
  const { id } = await params;
  const acceso = await testDeLaSesion(id);
  if ("error" in acceso) return acceso.error;
  await borrarTest(acceso.ds, id);
  return NextResponse.json({ ok: true });
}

export const PUT = conAuditoria(manejarPUT, { modulo: "Historia clínica", accion: "EDITAR", detalle: "Corrección de un test aplicado" });
export const DELETE = conAuditoria(manejarDELETE, { modulo: "Historia clínica", accion: "ELIMINAR", detalle: "Test aplicado borrado" });
