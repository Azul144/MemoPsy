// src/app/api/usuarios/me/contacto-confianza/route.ts
// RF 4.3 - Contacto de confianza del paciente que inició sesión: lo ve, lo carga o lo cambia y lo borra.
// Solo para pacientes, y solo sobre su propia cuenta.
import { type NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { z } from "zod";
import { authConfig } from "@/lib/auth/auth-config";
import { conAuditoria } from "@/lib/auditoria/con-auditoria";
import { borrarContacto, celularLegible, contactoDelPaciente, guardarContacto, VINCULOS } from "@/lib/crisis/contacto-confianza";
import { VINCULOS_A_ESCRIBIR } from "@/lib/crisis/contenido";
import { AYUDA_CELULAR, normalizarCelular } from "@/lib/telefono";

const datosSchema = z.object({
  nombre: z.string().trim().min(1, "Escribí el nombre de tu contacto de confianza.").max(100),
  vinculo: z.enum(VINCULOS, { message: "Elegí qué vínculo tenés con tu contacto de confianza." }),
  // Si eligió «Otro familiar» u «Otro»: cuál, escrito por el paciente (se guarda eso)
  vinculoOtro: z.string().trim().max(50).optional().default(""),
  telefono: z.string(),
  acepta: z.literal(true, { message: "Confirmá que la persona sabe y aceptó recibir el aviso." }),
}).refine((d) => !VINCULOS_A_ESCRIBIR.includes(d.vinculo) || d.vinculoOtro, { message: "Escribí qué es de vos tu contacto de confianza." });

async function pacienteDeLaSesion() {
  const session = await getServerSession(authConfig);
  if (!session?.user) return { error: NextResponse.json({ error: "No autorizado" }, { status: 401 }) };
  if (!session.user.pacienteId) {
    return { error: NextResponse.json({ error: "El contacto de confianza es solo para pacientes." }, { status: 403 }) };
  }
  return { pacienteId: Number(session.user.pacienteId) };
}

export async function GET() {
  const { pacienteId, error } = await pacienteDeLaSesion();
  if (error) return error;
  const contacto = await contactoDelPaciente(pacienteId);
  return NextResponse.json(
    contacto ? { nombre: contacto.nombre, vinculo: contacto.vinculo, telefono: celularLegible(contacto.telefono) } : null,
  );
}

async function manejarPUT(request: NextRequest) {
  const { pacienteId, error } = await pacienteDeLaSesion();
  if (error) return error;

  const validacion = datosSchema.safeParse(await request.json().catch(() => null));
  if (!validacion.success) {
    return NextResponse.json({ error: validacion.error.issues[0]?.message ?? "Datos inválidos" }, { status: 400 });
  }
  const celular = normalizarCelular(validacion.data.telefono);
  if (!celular) return NextResponse.json({ error: `Revisá el celular de tu contacto. ${AYUDA_CELULAR}` }, { status: 400 });

  try {
    const { vinculo, vinculoOtro } = validacion.data;
    await guardarContacto(pacienteId, {
      nombre: validacion.data.nombre,
      vinculo: VINCULOS_A_ESCRIBIR.includes(vinculo) ? vinculoOtro : vinculo,
      telefono: celular,
    });
    return NextResponse.json({ ok: true, telefono: celularLegible(celular) });
  } catch (e) {
    console.error("Error en PUT /api/usuarios/me/contacto-confianza:", (e as Error)?.name);
    return NextResponse.json({ error: "No se pudo guardar tu contacto de confianza." }, { status: 500 });
  }
}

async function manejarDELETE() {
  const { pacienteId, error } = await pacienteDeLaSesion();
  if (error) return error;
  await borrarContacto(pacienteId);
  return NextResponse.json({ ok: true });
}

// RF 1.4 - Queda en la auditoría, sin los datos de la persona
export const PUT = conAuditoria(manejarPUT, { modulo: "Usuarios", accion: "EDITAR", detalle: "Contacto de confianza cargado o cambiado" });
export const DELETE = conAuditoria(manejarDELETE, { modulo: "Usuarios", accion: "ELIMINAR", detalle: "Contacto de confianza borrado" });
