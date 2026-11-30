// src/lib/pacientes/cuenta.ts
// Darle acceso a MemoPsy a un paciente que se registró sin cuenta (alta rápida de recepción o del psicólogo).
// Se crea su usuario con perfil Paciente y una contraseña al azar que nadie conoce: el paciente crea la suya
// con el enlace del email de bienvenida (72 h), igual que cuando lo da de alta el administrador.
import { randomBytes } from "node:crypto";
import * as bcrypt from "bcrypt";
import type { EntityManager } from "typeorm";
import { PerfilEntity, UsuarioEntity, UsuarioTienePerfilEntity } from "@/entities";
import type { PersonaEntity } from "@/entities";
import { esEmailValido } from "@/lib/validaciones/password";

export const limpiarEmail = (v: unknown) => (typeof v === "string" ? v.trim().toLowerCase() : "");

// Error de un dato que se muestra debajo del campo Email
export class ErrorEmail extends Error {}

// Revisa el email antes de guardar nada: formato, que no esté en uso y que la persona no tenga ya una cuenta
export async function validarEmailParaCuenta(m: EntityManager, email: string, personaId?: string | number | null) {
  if (!esEmailValido(email)) throw new ErrorEmail("Escribí un email válido.");
  const usuarios = m.getRepository(UsuarioEntity);
  if (await usuarios.findOne({ where: { email } })) throw new ErrorEmail("Ese email ya es de otra cuenta de MemoPsy.");
  if (personaId) {
    const propia = await usuarios.findOne({ where: { persona: { id: String(personaId) } } });
    if (propia) throw new ErrorEmail(`Ya tiene cuenta en MemoPsy (${propia.email}).`);
  }
}

// Crea el usuario del paciente (dentro de la transacción que recibe). El email de bienvenida se manda después,
// fuera de la transacción: si el correo falla, la cuenta queda creada y se puede reenviar desde Usuarios.
export async function crearCuentaPaciente(m: EntityManager, persona: PersonaEntity, email: string): Promise<UsuarioEntity> {
  await validarEmailParaCuenta(m, email, persona.id);
  const perfil = await m.getRepository(PerfilEntity).findOne({ where: { nombre: "Paciente" } });
  if (!perfil) throw new Error("Falta el perfil Paciente");

  const usuarios = m.getRepository(UsuarioEntity);
  const usuario = await usuarios.save(
    usuarios.create({
      email,
      password: await bcrypt.hash(randomBytes(32).toString("hex"), 12),
      activo: true,
      ultimoAcceso: new Date(),
      persona,
    }),
  );
  const relacion = m.getRepository(UsuarioTienePerfilEntity);
  await relacion.save(relacion.create({ usuarioId: usuario.id, perfilId: perfil.id }));
  return usuario;
}
