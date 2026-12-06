// src/lib/email/aviso-crisis.ts
// Emails de crisis al psicólogo (RF 4.3), con la misma plantilla clara que el recordatorio,
// en tono de alerta. Nunca llevan el motivo ni el texto que escribió el paciente.
import { escapar, marcoEmail, parrafo, recuadroDatos, sitioMemoPsy } from "./plantilla";

function botonMemoPsy() {
  const sitio = sitioMemoPsy();
  return sitio ? { texto: "Abrir MemoPsy", enlace: `${sitio}/login` } : undefined;
}

// El paciente tocó «Avisar a mi psicólogo/a» (src/lib/crisis/aviso-psicologo.ts)
export function htmlAvisoCrisis(datos: {
  psicologo: string;
  paciente: string;
  cuando: string; // "Sáb 28/11"
  hora: string; // "19:55"
  contacto?: string | null; // "Yanel (Hermano/a) · 3704 70-9686"
}): string {
  return marcoEmail({
    tono: "alerta",
    resumen: `${datos.paciente} pidió ayuda el ${datos.cuando} a las ${datos.hora} h. Comunicate lo antes posible.`,
    titulo: "Aviso de crisis",
    cuerpo:
      parrafo(`Hola ${escapar(datos.psicologo)}:`) +
      parrafo(`<strong>${escapar(datos.paciente)}</strong> pidió ayuda desde MemoPsy. Comunicate lo antes posible.`) +
      recuadroDatos([
        ["Paciente", datos.paciente],
        ["Día", datos.cuando],
        ["Hora", `${datos.hora} h`],
        ...(datos.contacto ? ([["Contacto de confianza", datos.contacto]] as [string, string][]) : []),
      ]),
    boton: botonMemoPsy(),
    notas: ["Este aviso también figura en la campanita de MemoPsy."],
  });
}

// El paciente escribió al asistente de WhatsApp un mensaje de crisis (src/lib/whatsapp/alerta-crisis.ts)
export function htmlAlertaWhatsapp(datos: { psicologo: string; titulo: string; mensaje: string }): string {
  return marcoEmail({
    tono: "alerta",
    resumen: datos.mensaje,
    titulo: datos.titulo,
    cuerpo: parrafo(`Hola ${escapar(datos.psicologo)}:`) + parrafo(escapar(datos.mensaje)),
    boton: botonMemoPsy(),
    notas: [
      "Por privacidad, el texto del mensaje no se guarda ni se reenvía.",
      "Este aviso también figura en la campanita de MemoPsy.",
    ],
  });
}
