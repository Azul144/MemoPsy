// src/lib/notificaciones/notificar.ts
// RF 3.2 / RF 3.3 - Avisos dentro de la plataforma sobre los turnos.
//  - Cuando un turno se reprograma o se cancela, se avisa al psicólogo y a los pacientes
//    (menos a quien hizo el cambio, que ya lo sabe).
//  - Los turnos de las próximas 24 horas generan un recordatorio la próxima vez que la
//    persona abre el sistema (no hace falta un proceso programado).
// Igual que la auditoría, nunca corta la operación principal: si falla, se avisa en consola.
// En el texto va solo fecha, hora y con quién es el turno. Nunca contenido clínico.
import type { EntityManager } from "typeorm";
import { initializeDatabase } from "@/lib/database";
import { NotificacionEntity, PacienteTieneSesionEntity, SesionEntity } from "@/entities";
import { DIAS_AVISO_PENDIENTE, derivacionesPendientesParaAvisar } from "@/lib/derivaciones/datos";

// SEGUIMIENTO: el psicólogo compartió un informe de seguimiento (RF 2.4)
// RESPUESTA_ACTIVIDAD: el paciente respondió una actividad del informe
// CONFIRMACION: el paciente confirmó su turno por WhatsApp
// CRISIS: el paciente escribió por WhatsApp un mensaje que puede indicar una crisis
// SESION_REALIZADA: un turno pasó a Finalizada; se avisa a recepción con el estado del pago (RF 3.5)
// PAGO_REGISTRADO: se cargó el pago de una sesión ya realizada; se avisa a recepción (RF 3.5)
export type TipoNotificacion =
  | "REPROGRAMACION" | "CANCELACION" | "RECORDATORIO" | "SEGUIMIENTO" | "RESPUESTA_ACTIVIDAD" | "CONFIRMACION" | "CRISIS"
  | "SESION_REALIZADA" | "PAGO_REGISTRADO" | "DERIVACION";

const ZONA_HORARIA = "America/Argentina/Buenos_Aires";
const HORAS_RECORDATORIO = 24;

// "lun 27/10 a las 15:00" en la hora del consultorio
export function fechaTurno(fecha: Date): string {
  const partes = new Intl.DateTimeFormat("es-AR", {
    timeZone: ZONA_HORARIA,
    weekday: "short",
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(fecha);
  const parte = (tipo: string) => partes.find((p) => p.type === tipo)?.value ?? "";
  return `${parte("weekday").replace(".", "")} ${parte("day")}/${parte("month")} a las ${parte("hour")}:${parte("minute")}`;
}

const nombre = (persona?: { nombre?: string; apellido?: string } | null) =>
  persona ? `${persona.nombre ?? ""} ${persona.apellido ?? ""}`.trim() : "";

interface Destinatario {
  usuarioId: number;
  rol: "psicologo" | "paciente";
}

// Usuarios activos del psicólogo y de los pacientes de un turno
async function destinatariosDelTurno(manager: EntityManager, sesionId: string): Promise<Destinatario[]> {
  const filas: { usuarioId: number; rol: Destinatario["rol"] }[] = await manager.query(
    `SELECT u.id_usuario AS usuarioId, 'psicologo' AS rol
       FROM sesion s
       JOIN psicologo ps ON ps.id_psicologo = s.id_psicologo
       JOIN usuario u ON u.id_persona = ps.id_persona
      WHERE s.id_sesion = ? AND u.activo = 1
     UNION
     SELECT u.id_usuario, 'paciente'
       FROM paciente_tiene_sesion pts
       JOIN paciente pa ON pa.id_paciente = pts.id_paciente
       JOIN usuario u ON u.id_persona = pa.id_persona
      WHERE pts.id_sesion = ? AND u.activo = 1`,
    [sesionId, sesionId],
  );
  return filas.map((f) => ({ usuarioId: Number(f.usuarioId), rol: f.rol }));
}

// Con quién es el turno, visto por cada parte: el paciente ve al psicólogo y el psicólogo a los pacientes
async function contraparte(manager: EntityManager, sesion: SesionEntity) {
  const pts = await manager.find(PacienteTieneSesionEntity, {
    where: { sesionId: sesion.id },
    relations: ["paciente", "paciente.persona"],
  });
  const pacientes = pts.map((p) => nombre(p.paciente?.persona)).filter(Boolean).join(", ");
  const psicologo = nombre(sesion.psicologo?.persona);
  return {
    psicologo: pacientes ? ` con ${pacientes}` : "",
    paciente: psicologo ? ` con ${psicologo}` : "",
  };
}

interface CambioDeTurno {
  sesionId: string | number;
  tipo: "REPROGRAMACION" | "CANCELACION";
  // Fecha del turno antes del cambio (para decir "del lunes ... pasó al miércoles ...")
  inicioAnterior: Date;
  // Quien hizo el cambio: no se le avisa a sí mismo
  usuarioQueCambia?: string | number | null;
  // Si lo movió la recepción: a pedido de quién (se aclara en el aviso)
  pedidoPor?: "psicologo" | "paciente" | null;
}

export async function notificarCambioDeTurno(cambio: CambioDeTurno): Promise<void> {
  try {
    const dataSource = await initializeDatabase();
    const manager = dataSource.manager;
    const sesionId = String(cambio.sesionId);
    const sesion = await manager.findOne(SesionEntity, {
      where: { id: sesionId },
      relations: ["psicologo", "psicologo.persona"],
    });
    if (!sesion) return;

    // El recordatorio que ya se mandó quedó viejo: si el turno sigue en pie, se vuelve a generar con el nuevo horario
    await manager.delete(NotificacionEntity, { sesionId: Number(sesionId), tipo: "RECORDATORIO" });
    // Lo mismo con el email y WhatsApp: si el turno sigue en pie, se vuelve a mandar con el horario nuevo
    await manager.query("DELETE FROM recordatorio_enviado WHERE id_sesion = ?", [Number(sesionId)]);

    const conQuien = await contraparte(manager, sesion);
    const quienCambia = cambio.usuarioQueCambia != null ? Number(cambio.usuarioQueCambia) : null;
    const destinatarios = (await destinatariosDelTurno(manager, sesionId)).filter((d) => d.usuarioId !== quienCambia);
    if (destinatarios.length === 0) return;

    const antes = fechaTurno(cambio.inicioAnterior);
    const avisos = destinatarios.map((d) =>
      cambio.tipo === "CANCELACION"
        ? {
            usuarioId: d.usuarioId,
            sesionId: Number(sesionId),
            tipo: cambio.tipo,
            titulo: "Turno cancelado",
            mensaje: `Se canceló el turno${conQuien[d.rol]} del ${antes}.`,
          }
        : {
            usuarioId: d.usuarioId,
            sesionId: Number(sesionId),
            tipo: cambio.tipo,
            titulo: "Turno reprogramado",
            mensaje: `El turno${conQuien[d.rol]} del ${antes} pasó al ${fechaTurno(sesion.fechaHoraInicio)}${
              cambio.pedidoPor === "psicologo" && d.rol === "paciente"
                ? ", a pedido de tu psicólogo/a"
                : cambio.pedidoPor === "paciente" && d.rol === "psicologo"
                  ? ", a pedido del paciente"
                  : ""
            }.`,
          },
    );
    await manager.insert(NotificacionEntity, avisos);
  } catch {
    console.error("No se pudo generar la notificación del turno"); // sin datos personales
  }
}

// "pagado con transferencia ($15.000)" o "pendiente". Sin facturación ni obra social:
// recepción solo se entera de si la sesión se cobró y cómo.
function textoPago(sesion: SesionEntity): string {
  if (sesion.estadoPago !== "Pagado") return "pendiente";
  // "Efectivo" → "efectivo", pero las siglas quedan como están ("QR del psicólogo")
  const desc = sesion.medioDePago?.descripcion ?? "";
  const enMinuscula = /^.[A-ZÁÉÍÓÚÑ]/.test(desc) ? desc : desc.charAt(0).toLowerCase() + desc.slice(1);
  const medio = desc ? ` con ${enMinuscula}` : "";
  const monto =
    sesion.monto !== null && sesion.monto !== undefined
      ? ` (${new Intl.NumberFormat("es-AR", { style: "currency", currency: "ARS", maximumFractionDigits: 0 }).format(Number(sesion.monto))})`
      : "";
  return `pagado${medio}${monto}`;
}

interface AvisoARecepcion {
  sesionId: string | number;
  tipo: "SESION_REALIZADA" | "PAGO_REGISTRADO";
  // Quien hizo el cambio: si es de recepción, no se le avisa a sí misma
  usuarioQueCambia?: string | number | null;
}

// RF 3.5 - Avisa a recepción que una sesión se realizó (con el estado del pago) o que se cargó su pago.
// Recepción son las cuentas activas con el permiso "Registrar Pago" que no son de un psicólogo
// (el psicólogo también lo tiene, pero solo para sus propias sesiones).
export async function notificarRecepcion(aviso: AvisoARecepcion): Promise<void> {
  try {
    const dataSource = await initializeDatabase();
    const manager = dataSource.manager;
    const sesionId = String(aviso.sesionId);
    const sesion = await manager.findOne(SesionEntity, {
      where: { id: sesionId },
      relations: ["psicologo", "psicologo.persona", "medioDePago"],
    });
    if (!sesion) return;

    const filas: { usuarioId: number }[] = await manager.query(
      `SELECT DISTINCT u.id_usuario AS usuarioId
         FROM usuario u
         JOIN usuario_tiene_perfil up ON up.id_usuario = u.id_usuario
         JOIN perfil_tiene_permiso pp ON pp.id_perfil = up.id_perfil
         JOIN permiso pm ON pm.id_permiso = pp.id_permiso
        WHERE pm.nombre = 'Registrar Pago' AND u.activo = 1
          AND NOT EXISTS (SELECT 1 FROM psicologo ps WHERE ps.id_persona = u.id_persona)`,
    );
    const quienCambia = aviso.usuarioQueCambia != null ? Number(aviso.usuarioQueCambia) : null;
    const destinatarios = filas.map((f) => Number(f.usuarioId)).filter((id) => id !== quienCambia);
    if (destinatarios.length === 0) return;

    const pts = await manager.find(PacienteTieneSesionEntity, {
      where: { sesionId: sesion.id },
      relations: ["paciente", "paciente.persona"],
    });
    const pacientes = pts.map((p) => nombre(p.paciente?.persona)).filter(Boolean).join(", ");
    const psicologo = nombre(sesion.psicologo?.persona);
    const turno = `${pacientes || "Turno"}${psicologo ? ` con ${psicologo}` : ""}, ${fechaTurno(sesion.fechaHoraInicio)}`;

    const realizada = aviso.tipo === "SESION_REALIZADA";
    const titulo = realizada ? "Sesión realizada" : "Pago registrado";
    const mensaje = realizada ? `${turno}. Pago: ${textoPago(sesion)}.` : `${turno}: ${textoPago(sesion)}.`;

    await manager.insert(
      NotificacionEntity,
      destinatarios.map((usuarioId) => ({ usuarioId, sesionId: Number(sesionId), tipo: aviso.tipo, titulo, mensaje })),
    );
  } catch {
    console.error("No se pudo avisar a recepción"); // sin datos personales
  }
}

interface UsuarioConRol {
  id: string | number;
  psicologoId?: string | null;
  pacienteId?: string | null;
}

// Pedidos en curso por usuario: la campana y la página piden a la vez, y sin esto los dos
// veían el turno sin avisar y creaban el mismo recordatorio dos veces
const enCurso = new Map<number, Promise<void>>();

// RF 3.3 - Crea los recordatorios de los turnos de las próximas 24 horas que todavía no se avisaron
export async function generarRecordatorios(usuario: UsuarioConRol): Promise<void> {
  if (!usuario.psicologoId && !usuario.pacienteId) return;
  const usuarioId = Number(usuario.id);
  const anterior = enCurso.get(usuarioId);
  if (anterior) return anterior;
  const pedido = crearRecordatorios(usuario)
    .then(() => (usuario.psicologoId ? avisarDerivacionesPendientes(usuarioId, String(usuario.psicologoId)) : undefined))
    .finally(() => enCurso.delete(usuarioId));
  enCurso.set(usuarioId, pedido);
  return pedido;
}

async function crearRecordatorios(usuario: UsuarioConRol): Promise<void> {
  try {
    const dataSource = await initializeDatabase();
    const manager = dataSource.manager;
    const usuarioId = Number(usuario.id);
    const ahora = new Date();
    const hasta = new Date(ahora.getTime() + HORAS_RECORDATORIO * 60 * 60 * 1000);

    const pendientes: { id: number; rol: Destinatario["rol"] }[] = await manager.query(
      `SELECT s.id_sesion AS id, IF(s.id_psicologo = ?, 'psicologo', 'paciente') AS rol
         FROM sesion s
         JOIN estado e ON e.id_estado = s.id_estado
        WHERE s.fecha_hora_inicio BETWEEN ? AND ?
          AND e.nombre NOT IN ('Cancelada', 'Finalizada')
          AND (s.id_psicologo = ?
               OR EXISTS (SELECT 1 FROM paciente_tiene_sesion pts WHERE pts.id_sesion = s.id_sesion AND pts.id_paciente = ?))
          AND NOT EXISTS (SELECT 1 FROM notificacion n
                           WHERE n.id_usuario = ? AND n.id_sesion = s.id_sesion AND n.tipo = 'RECORDATORIO')`,
      [usuario.psicologoId ?? 0, ahora, hasta, usuario.psicologoId ?? 0, usuario.pacienteId ?? 0, usuarioId],
    );
    if (pendientes.length === 0) return;

    const avisos = [];
    for (const p of pendientes) {
      const sesion = await manager.findOne(SesionEntity, {
        where: { id: String(p.id) },
        relations: ["psicologo", "psicologo.persona", "modalidad"],
      });
      if (!sesion) continue;
      const conQuien = await contraparte(manager, sesion);
      // Un dato por renglón (la campanita respeta los saltos de línea):
      //   Tenés turno con Martín Acosta.
      //   Vie 27/11 · 19:00 h
      //   Presencial
      const [dia, hora] = fechaTurno(sesion.fechaHoraInicio).split(" a las ");
      const lineas = [
        `Tenés turno${conQuien[p.rol]}.`,
        `${dia.charAt(0).toUpperCase()}${dia.slice(1)} · ${hora} h`,
        ...(sesion.modalidad?.nombre ? [sesion.modalidad.nombre] : []),
      ];
      avisos.push({
        usuarioId,
        sesionId: Number(p.id),
        tipo: "RECORDATORIO" as TipoNotificacion,
        titulo: "Recordatorio de turno",
        mensaje: lineas.join("\n"),
      });
    }
    if (avisos.length > 0) await manager.insert(NotificacionEntity, avisos);
  } catch {
    console.error("No se pudieron generar los recordatorios de turnos");
  }
}

// Derivaciones a otro profesional que siguen «Pendiente» después de 30 días: un aviso por cada una
async function avisarDerivacionesPendientes(usuarioId: number, psicologoId: string): Promise<void> {
  try {
    const dataSource = await initializeDatabase();
    const pendientes = await derivacionesPendientesParaAvisar(dataSource, psicologoId);
    if (pendientes.length === 0) return;
    await dataSource.manager.insert(
      NotificacionEntity,
      pendientes.map((d) => ({
        usuarioId,
        sesionId: null,
        tipo: "DERIVACION" as TipoNotificacion,
        titulo: "Derivación pendiente",
        mensaje: `La derivación de ${d.paciente} a ${d.especialidad} sigue pendiente.\nHace ${DIAS_AVISO_PENDIENTE} días que no tiene novedades.`,
      })),
    );
  } catch {
    console.error("No se pudieron revisar las derivaciones pendientes");
  }
}

interface AvisoSimple {
  tipo: TipoNotificacion;
  titulo: string;
  mensaje: string;
}

// RF 2.4 - Aviso a los pacientes (sus usuarios activos) de que tienen un informe de seguimiento
export async function notificarPacientes(pacientesIds: (string | number)[], aviso: AvisoSimple): Promise<void> {
  if (pacientesIds.length === 0) return;
  try {
    const dataSource = await initializeDatabase();
    const filas: { usuarioId: number }[] = await dataSource.query(
      `SELECT u.id_usuario AS usuarioId
         FROM paciente pa
         JOIN usuario u ON u.id_persona = pa.id_persona
        WHERE pa.id_paciente IN (?) AND u.activo = 1`,
      [pacientesIds.map(Number)],
    );
    if (filas.length === 0) return;
    await dataSource.manager.insert(
      NotificacionEntity,
      filas.map((f) => ({ usuarioId: Number(f.usuarioId), sesionId: null, ...aviso })),
    );
  } catch {
    console.error("No se pudo avisar a los pacientes");
  }
}

// RF 2.4 - Aviso al psicólogo (su usuario activo), por ejemplo cuando un paciente responde una actividad
export async function notificarPsicologo(psicologoId: string | number, aviso: AvisoSimple): Promise<void> {
  try {
    const dataSource = await initializeDatabase();
    const filas: { usuarioId: number }[] = await dataSource.query(
      `SELECT u.id_usuario AS usuarioId
         FROM psicologo ps
         JOIN usuario u ON u.id_persona = ps.id_persona
        WHERE ps.id_psicologo = ? AND u.activo = 1`,
      [Number(psicologoId)],
    );
    if (filas.length === 0) return;
    await dataSource.manager.insert(
      NotificacionEntity,
      filas.map((f) => ({ usuarioId: Number(f.usuarioId), sesionId: null, ...aviso })),
    );
  } catch {
    console.error("No se pudo avisar al psicólogo");
  }
}
