// src/app/api/pacientes/[id]/acceso/route.ts
// Darle acceso a MemoPsy a un paciente que ya estaba cargado sin cuenta (por ejemplo, por el alta rápida).
// Lo puede hacer la recepción (o el psicólogo): se crea la cuenta de paciente con el email indicado y le llega
// el email de bienvenida para crear su contraseña. Si ya tiene cuenta, no se toca.
import { type NextRequest, NextResponse } from "next/server"
import { initializeDatabase } from "@/lib/database"
import { PacienteEntity } from "@/entities"
import { conAuditoria } from "@/lib/auditoria/con-auditoria"
import { enviarBienvenidaPaciente } from "@/lib/email/bienvenida-paciente"
import { ErrorEmail, crearCuentaPaciente, limpiarEmail } from "@/lib/pacientes/cuenta"

async function manejarPOST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const body = await request.json().catch(() => null)
  const email = limpiarEmail(body?.email)

  const ds = await initializeDatabase()
  const paciente = await ds.getRepository(PacienteEntity).findOne({ where: { id }, relations: ["persona"] })
  if (!paciente?.persona) return NextResponse.json({ error: "No se encontró el paciente." }, { status: 404 })

  let usuario
  try {
    usuario = await ds.transaction((m) => crearCuentaPaciente(m, paciente.persona, email))
  } catch (e) {
    if (e instanceof ErrorEmail) return NextResponse.json({ error: e.message, errores: { email: e.message } }, { status: 400 })
    console.error("Error en POST /api/pacientes/[id]/acceso:", (e as Error)?.name)
    return NextResponse.json({ error: "No se pudo crear la cuenta." }, { status: 500 })
  }

  const bienvenida = await enviarBienvenidaPaciente(Number(usuario.id), usuario.email, paciente.persona.nombre)
  return NextResponse.json(
    { ok: true, email: usuario.email, bienvenida, nombreCompleto: `${paciente.persona.nombre} ${paciente.persona.apellido}` },
    { status: 201 },
  )
}

// RF 1.4 - Queda en la auditoría a quién se le dio acceso (nunca el enlace)
export const POST = conAuditoria(manejarPOST, {
  modulo: "Pacientes",
  accion: "ENVIAR_ACCESO",
  detalle: (d) => (d?.ok ? `Le dio acceso a MemoPsy a ${d.nombreCompleto}` : null),
})
