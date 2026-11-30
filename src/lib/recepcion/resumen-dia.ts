// src/lib/recepcion/resumen-dia.ts
// «Mi día» de recepción: los pacientes nuevos que registró cada recepcionista y los turnos que dio en un día.
// Sale del registro de auditoría (RF 1.4), que es donde queda quién hizo cada alta, y se completa con
// los datos actuales: si el paciente ya tiene turno y cuenta, y cómo está hoy cada turno (o si se borró).
// La hora de la base es la de Argentina (database.ts fija time_zone), así que las fechas se arman en SQL.
import type { DataSource } from "typeorm";

export interface PacienteNuevoDelDia {
  pacienteId: string;
  nombre: string;
  hora: string; // "16:43"
  conCuenta: boolean;
  // Próximo turno que tiene (de cualquiera): si no tiene, quedó registrado sin turno
  proximoTurno: string | null; // "lun 07/12 18:00"
}

export interface TurnoDadoDelDia {
  sesionId: string;
  hora: string; // cuándo se dio
  pacientes: string | null;
  psicologo: string | null;
  inicio: string | null; // para cuándo es: "lun 07/12 18:00"
  modalidad: string | null;
  estado: string | null; // estado actual; null si el turno ya no existe
  borrado: boolean;
}

export interface ResumenRecepcionista {
  usuarioId: string;
  nombre: string;
  email: string | null;
  pacientes: PacienteNuevoDelDia[];
  turnos: TurnoDadoDelDia[];
}

// "lun 07/12 18:00" (el mismo estilo que la auditoría)
const FORMATO_TURNO = "%d/%m %H:%i";
const DIAS = ["dom", "lun", "mar", "mié", "jue", "vie", "sáb"];
const conDia = (texto: string | null, diaSemana: number | null) =>
  texto ? `${diaSemana != null ? DIAS[diaSemana - 1] + " " : ""}${texto}` : null;

// soloUsuarioId: la recepcionista ve lo suyo. Sin él (administrador), todas las personas con perfil Recepcionista.
export async function resumenDelDia(ds: DataSource, fecha: string, soloUsuarioId?: string): Promise<ResumenRecepcionista[]> {
  const eventos: any[] = await ds.query(
    `SELECT a.id_usuario AS usuarioId, a.email, a.modulo, a.id_entidad AS entidadId, DATE_FORMAT(a.fecha, '%H:%i') AS hora,
            CONCAT(pe.nombre, ' ', pe.apellido) AS nombre
       FROM auditoria a
       LEFT JOIN usuario u ON u.id_usuario = a.id_usuario
       LEFT JOIN persona pe ON pe.id_persona = u.id_persona
      WHERE a.accion = 'CREAR' AND a.modulo IN ('Pacientes', 'Sesiones')
        AND a.fecha >= ? AND a.fecha < DATE_ADD(?, INTERVAL 1 DAY)
        AND a.id_usuario IS NOT NULL
        ${soloUsuarioId ? "AND a.id_usuario = ?" : `AND a.id_usuario IN (
             SELECT up.id_usuario FROM usuario_tiene_perfil up JOIN perfil p ON p.id_perfil = up.id_perfil WHERE p.nombre = 'Recepcionista')`}
      ORDER BY a.fecha`,
    soloUsuarioId ? [fecha, fecha, soloUsuarioId] : [fecha, fecha],
  );

  const idsPacientes = eventos.filter((e) => e.modulo === "Pacientes" && e.entidadId).map((e) => e.entidadId);
  const idsTurnos = eventos.filter((e) => e.modulo === "Sesiones" && e.entidadId).map((e) => e.entidadId);

  const pacientes = new Map<string, any>();
  if (idsPacientes.length) {
    const filas: any[] = await ds.query(
      `SELECT pa.id_paciente AS id, CONCAT(pe.nombre, ' ', pe.apellido) AS nombre,
              EXISTS (SELECT 1 FROM usuario u WHERE u.id_persona = pa.id_persona) AS conCuenta,
              (SELECT DATE_FORMAT(MIN(s.fecha_hora_inicio), '${FORMATO_TURNO}') FROM paciente_tiene_sesion pts
                 JOIN sesion s ON s.id_sesion = pts.id_sesion LEFT JOIN estado e ON e.id_estado = s.id_estado
                WHERE pts.id_paciente = pa.id_paciente AND s.fecha_hora_inicio >= NOW() AND COALESCE(e.nombre, '') <> 'Cancelada') AS proximo,
              (SELECT DAYOFWEEK(MIN(s.fecha_hora_inicio)) FROM paciente_tiene_sesion pts
                 JOIN sesion s ON s.id_sesion = pts.id_sesion LEFT JOIN estado e ON e.id_estado = s.id_estado
                WHERE pts.id_paciente = pa.id_paciente AND s.fecha_hora_inicio >= NOW() AND COALESCE(e.nombre, '') <> 'Cancelada') AS proximoDia
         FROM paciente pa JOIN persona pe ON pe.id_persona = pa.id_persona
        WHERE pa.id_paciente IN (?)`,
      [idsPacientes],
    );
    for (const f of filas) pacientes.set(String(f.id), f);
  }

  const turnos = new Map<string, any>();
  if (idsTurnos.length) {
    const filas: any[] = await ds.query(
      `SELECT s.id_sesion AS id, DATE_FORMAT(s.fecha_hora_inicio, '${FORMATO_TURNO}') AS inicio, DAYOFWEEK(s.fecha_hora_inicio) AS dia,
              m.nombre AS modalidad, e.nombre AS estado, CONCAT(pp.nombre, ' ', pp.apellido) AS psicologo,
              (SELECT GROUP_CONCAT(CONCAT(pe.nombre, ' ', pe.apellido) SEPARATOR ', ')
                 FROM paciente_tiene_sesion pts JOIN paciente pa ON pa.id_paciente = pts.id_paciente
                 JOIN persona pe ON pe.id_persona = pa.id_persona WHERE pts.id_sesion = s.id_sesion) AS pacientes
         FROM sesion s
         LEFT JOIN modalidad m ON m.id_modalidad = s.id_modalidad
         LEFT JOIN estado e ON e.id_estado = s.id_estado
         LEFT JOIN psicologo ps ON ps.id_psicologo = s.id_psicologo
         LEFT JOIN persona pp ON pp.id_persona = ps.id_persona
        WHERE s.id_sesion IN (?)`,
      [idsTurnos],
    );
    for (const f of filas) turnos.set(String(f.id), f);
  }

  const porUsuario = new Map<string, ResumenRecepcionista>();
  for (const e of eventos) {
    const usuarioId = String(e.usuarioId);
    let r = porUsuario.get(usuarioId);
    if (!r) {
      r = { usuarioId, nombre: e.nombre ?? e.email ?? "Recepción", email: e.email ?? null, pacientes: [], turnos: [] };
      porUsuario.set(usuarioId, r);
    }
    if (!e.entidadId) continue;
    if (e.modulo === "Pacientes") {
      const p = pacientes.get(String(e.entidadId));
      if (!p) continue; // el paciente se dio de baja después
      r.pacientes.push({
        pacienteId: String(p.id),
        nombre: p.nombre,
        hora: e.hora,
        conCuenta: Boolean(Number(p.conCuenta)),
        proximoTurno: conDia(p.proximo, p.proximoDia != null ? Number(p.proximoDia) : null),
      });
    } else {
      const t = turnos.get(String(e.entidadId));
      r.turnos.push({
        sesionId: String(e.entidadId),
        hora: e.hora,
        pacientes: t?.pacientes ?? null,
        psicologo: t?.psicologo ?? null,
        inicio: t ? conDia(t.inicio, t.dia != null ? Number(t.dia) : null) : null,
        modalidad: t?.modalidad ?? null,
        estado: t?.estado ?? null,
        borrado: !t,
      });
    }
  }
  return [...porUsuario.values()].sort((a, b) => a.nombre.localeCompare(b.nombre));
}
