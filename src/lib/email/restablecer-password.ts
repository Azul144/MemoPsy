// src/lib/email/restablecer-password.ts
// Email de «Olvidé mi contraseña», con la misma plantilla clara que el recordatorio y la bienvenida.
import { MINUTOS_VALIDEZ } from "@/lib/auth/recuperacion";
import { marcoEmail, parrafo } from "./plantilla";

// Contenido del email (exportado para poder verlo en el navegador sin mandarlo)
export function htmlRestablecerPassword(nombre: string | null | undefined, enlace: string): string {
  const primerNombre = (nombre ?? "").trim().split(/\s+/)[0] ?? "";
  return marcoEmail({
    resumen: `Elegí una contraseña nueva para tu cuenta. El enlace vence en ${MINUTOS_VALIDEZ} minutos.`,
    titulo: primerNombre ? `${primerNombre}, elegí tu contraseña nueva` : "Elegí tu contraseña nueva",
    cuerpo:
      parrafo("Recibimos un pedido para restablecer la contraseña de tu cuenta de MemoPsy.") +
      parrafo("Tocá el botón para elegir una nueva:"),
    boton: { texto: "Elegir contraseña nueva", enlace },
    notas: [
      `El enlace vence en ${MINUTOS_VALIDEZ} minutos y sirve una sola vez.`,
      "Si no pediste el cambio, ignorá este mensaje: tu contraseña sigue igual.",
    ],
  });
}
