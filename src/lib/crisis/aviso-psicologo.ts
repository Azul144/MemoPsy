// src/lib/crisis/aviso-psicologo.ts
// RF 4.3 - Aviso de crisis al psicólogo. El paciente que inició sesión toca «Avisar a mi psicólogo/a»
// (un solo toque, sin elegir qué le pasa). Le llega al profesional por la campanita de MemoPsy, por WhatsApp
// (si tiene celular cargado) y por email (si tiene casilla real), con el día y la hora.
// Si el paciente cargó un contacto de confianza en Mi cuenta, a esa persona también le llega un WhatsApp.
// Nunca se manda el motivo: solo quién avisó, el día y la hora.
import { Like, MoreThan } from "typeorm";
import { initializeDatabase } from "@/lib/database";
import { NotificacionEntity } from "@/entities";
import { enviarEmail } from "@/lib/email/brevo";
import { enviarTextoWhatsapp } from "@/lib/whatsapp";
import { psicologosDelPaciente } from "@/lib/whatsapp/alerta-crisis";
import { celularLegible, contactoDelPaciente } from "./contacto-confianza";

// Si el paciente vuelve a avisar en este lapso, no se repite el aviso
const MINUTOS_SIN_REPETIR = 10;

// contacto: nombre del contacto de confianza al que se le mandó el WhatsApp (null si no tiene o no salió)
export type ResultadoAviso = { avisados: number; repetido: boolean; canales: string[]; contacto: string | null };

function fechaYHora(fecha: Date) {
  const zona = { timeZone: "America/Argentina/Buenos_Aires" } as const;
  return {
    // "jueves 26 de noviembre" (sin la coma que agrega el formato de fecha)
    dia: fecha.toLocaleDateString("es-AR", { ...zona, weekday: "long", day: "numeric", month: "long" }).replace(",", ""),
    hora: fecha.toLocaleTimeString("es-AR", { ...zona, hour: "2-digit", minute: "2-digit", hour12: false }),
  };
}

// "sáb 28/11"
function diaCorto(fecha: Date) {
  const zona = { timeZone: "America/Argentina/Buenos_Aires" } as const;
  const semana = fecha.toLocaleDateString("es-AR", { ...zona, weekday: "short" }).replace(".", "");
  const diaMes = fecha.toLocaleDateString("es-AR", { ...zona, day: "numeric", month: "numeric" });
  return `${semana} ${diaMes}`;
}

export async function avisarCrisisAlPsicologo(pacienteId: number, paciente: string): Promise<ResultadoAviso> {
  const psicologos = await psicologosDelPaciente(pacienteId);
  if (psicologos.length === 0) return { avisados: 0, repetido: false, canales: [], contacto: null };

  const ahora = new Date();
  const { dia, hora } = fechaYHora(ahora);
  // Campanita y email: un dato por renglón
  //   Azul Coronel pidió ayuda.
  //   Sáb 28/11 · 19:55 h
  //   Contacto de confianza: Yanel (Hermano/a) · 3704709686
  //   Comunicate lo antes posible.
  const titulo = "Aviso de crisis";
  const inicio = `${paciente} pidió ayuda`;
  const cuando = diaCorto(ahora);
  const contacto = await contactoDelPaciente(pacienteId);
  // El psicólogo ve a quién más se le avisó, por si necesita comunicarse con esa persona
  const conContacto = [
    `${inicio}.`,
    `${cuando.charAt(0).toUpperCase()}${cuando.slice(1)} · ${hora} h`,
    ...(contacto ? [`Contacto de confianza: ${contacto.nombre} (${contacto.vinculo}) · ${celularLegible(contacto.telefono)}`] : []),
    "Comunicate lo antes posible.",
  ].join("\n");

  const dataSource = await initializeDatabase();
  const repo = dataSource.getRepository(NotificacionEntity);

  // Si toca el botón varias veces seguidas, el psicólogo recibe un solo aviso.
  const desde = new Date(ahora.getTime() - MINUTOS_SIN_REPETIR * 60 * 1000);
  const previo = await repo.findOne({
    where: { usuarioId: psicologos[0].usuarioId, tipo: "CRISIS", fecha: MoreThan(desde), mensaje: Like(`${inicio}%`) },
    order: { fecha: "DESC" },
  });
  if (previo) {
    return { avisados: psicologos.length, repetido: true, canales: [], contacto: null };
  }

  await repo.insert(psicologos.map((p) => ({ usuarioId: p.usuarioId, sesionId: null, tipo: "CRISIS", titulo, mensaje: conContacto.slice(0, 500) })));
  const canales = new Set<string>(["en MemoPsy"]);

  // WhatsApp y email son canales extra: si no están configurados o fallan, queda el aviso interno
  for (const p of psicologos) {
    if (p.telefono) {
      try {
        if (await enviarTextoWhatsapp(p.telefono, whatsappPsicologo(p.nombre, paciente, dia, hora, contacto))) {
          canales.add("por WhatsApp");
        }
      } catch {
        console.error("No se pudo enviar por WhatsApp el aviso de crisis");
      }
    }
    if (/\.test$/i.test(p.email)) continue; // las cuentas de demostración no tienen casilla real
    try {
      await enviarEmail({
        para: p.email,
        asunto: "MemoPsy: aviso de crisis de un paciente",
        html: `
          <div style="font-family: Arial, sans-serif; max-width: 560px; margin: 0 auto; padding: 24px;">
            <h2 style="color: #B42318; margin-top: 0;">${titulo}</h2>
            <p>Hola ${p.nombre}:</p>
            <p>${conContacto.replace(/\n/g, "<br>")}</p>
            <p style="font-size: 13px; color: #555;">Este aviso también figura en la campanita de MemoPsy.</p>
          </div>`,
      });
      canales.add("por email");
    } catch {
      console.error("No se pudo enviar por email el aviso de crisis");
    }
  }

  // Contacto de confianza: solo por WhatsApp (no tiene cuenta en MemoPsy). Si falla, el psicólogo igual recibió el aviso.
  let contactoAvisado: string | null = null;
  if (contacto) {
    const texto = whatsappContacto(contacto.nombre, paciente, dia, hora);
    try {
      if (await enviarTextoWhatsapp(contacto.telefono, texto)) contactoAvisado = contacto.nombre;
    } catch {
      console.error("No se pudo enviar por WhatsApp el aviso de crisis al contacto de confianza");
    }
  }
  return { avisados: psicologos.length, repetido: false, canales: [...canales], contacto: contactoAvisado };
}

// WhatsApp corto, un dato por renglón, con el mismo estilo que el recordatorio de turno.
// En WhatsApp *texto* es negrita y "" deja un renglón en blanco.
function whatsappPsicologo(nombre: string, paciente: string, dia: string, hora: string, contacto: Awaited<ReturnType<typeof contactoDelPaciente>>): string {
  return [
    "🚨 *Aviso de crisis*",
    "",
    `Hola ${nombre} 👋`,
    `*${paciente}* pidió ayuda desde MemoPsy.`,
    "",
    `📅 *Día:* ${dia}`,
    `🕐 *Hora:* ${hora}`,
    ...(contacto ? [`🤝 *Contacto de confianza:* ${contacto.nombre} (${contacto.vinculo}) · ${celularLegible(contacto.telefono)}`] : []),
    "",
    "Comunicate con la persona lo antes posible.",
    "",
    "— MemoPsy",
  ].join("\n");
}

function whatsappContacto(nombre: string, paciente: string, dia: string, hora: string): string {
  return [
    "🚨 *Aviso de MemoPsy*",
    "",
    `Hola ${nombre} 👋`,
    `*${paciente}* te eligió como contacto de confianza y pidió ayuda.`,
    "",
    `📅 *Día:* ${dia}`,
    `🕐 *Hora:* ${hora}`,
    "🩺 Ya le avisamos a su psicólogo/a.",
    "",
    "Si podés, comunicate con la persona.",
    "📞 Si hay peligro: *911* o *0800 999 0091* (salud mental, gratis, 24 h)",
    "",
    "— MemoPsy",
  ].join("\n");
}
