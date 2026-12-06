// src/app/api/auth/olvide-password/route.ts
// Paso 1 de la recuperación: la persona escribe su email y, si existe, le mandamos el enlace.
import { NextResponse } from "next/server";
import { initializeDatabase } from "@/lib/database";
import { UsuarioEntity } from "@/entities";
import { PacienteRepository } from "@/repositories/index";
import { enviarEmail } from "@/lib/email/brevo";
import { htmlRestablecerPassword } from "@/lib/email/restablecer-password";
import { generarToken, MINUTOS_VALIDEZ } from "@/lib/auth/recuperacion";
import { esEmailValido, normalizarEmail } from "@/lib/validaciones/password";
import { ipDelPedido, registrarAuditoria } from "@/lib/auditoria/registrar";

// SIEMPRE respondemos lo mismo, exista o no el email (así nadie averigua qué emails están registrados)
const RESPUESTA = {
  message: "Si el email está registrado, te enviamos un enlace para restablecer tu contraseña.",
};

export async function POST(request: Request) {
  const ip = ipDelPedido(request.headers);
  let email = "";
  try {
    const body = await request.json();
    email = typeof body?.email === "string" ? body.email : "";
  } catch {
    return NextResponse.json({ message: "Solicitud inválida." }, { status: 400 });
  }

  if (!esEmailValido(email)) {
    return NextResponse.json({ message: "Ingresá un email válido." }, { status: 400 });
  }

  try {
    const dataSource = await initializeDatabase();
    const repo = dataSource.getRepository(UsuarioEntity);
    const usuario = await repo
      .createQueryBuilder("usuario")
      .leftJoinAndSelect("usuario.persona", "persona")
      .where("LOWER(usuario.email) = :email", { email: normalizarEmail(email) })
      .getOne();

    if (usuario && usuario.activo) {
      // Si ya pidió un enlace hace menos de 2 minutos, no mandamos otro (evita llenarle la casilla)
      const pidioHacePoco =
        usuario.resetExpira &&
        usuario.resetExpira.getTime() - Date.now() > (MINUTOS_VALIDEZ - 2) * 60 * 1000;

      if (!pidioHacePoco) {
        const { token, hash } = generarToken();
        await repo.update(usuario.id, {
          resetTokenHash: hash,
          resetExpira: new Date(Date.now() + MINUTOS_VALIDEZ * 60 * 1000),
        });

        // Si es paciente, la pantalla de la contraseña nueva no le muestra la vuelta a la portada
        // (la misma búsqueda que usa el inicio de sesión para saber si la cuenta es de un paciente)
        const esPaciente = usuario.persona?.id
          ? Boolean(await new PacienteRepository(dataSource).findByPersonaId(usuario.persona.id))
          : false;
        const enlace = `${process.env.NEXTAUTH_URL}/reset-password?token=${token}${esPaciente ? "&paciente=1" : ""}`;
        await enviarEmail({
          para: usuario.email,
          asunto: "Restablecer tu contraseña de MemoPsy",
          html: htmlRestablecerPassword(usuario.persona?.nombre, enlace),
        });
      }
      // RF 1.4 - Queda en la auditoría que la cuenta pidió restablecer la contraseña (nunca el enlace)
      await registrarAuditoria({
        usuarioId: usuario.id,
        email: usuario.email,
        accion: "PEDIR_RESTABLECER",
        modulo: "Autenticación",
        entidadId: usuario.id,
        detalle: pidioHacePoco ? "Pidió restablecer la contraseña (ya tenía un enlace reciente)" : "Pidió restablecer la contraseña: se envió el enlace por email",
        ip,
      });
    }
  } catch {
    // No mostramos el error ni datos personales; la respuesta es la misma
    console.error("Error al procesar una solicitud de recuperación de contraseña");
  }

  return NextResponse.json(RESPUESTA);
}
