// src/lib/derivaciones/datos.ts
// Derivación a otro profesional de la salud (Ley 461 de Formosa, art. 11 b; Ley 23.277, art. 7, inc. 2).
// El psicólogo deriva a su paciente (Neurología, Psiquiatría, Clínica médica...), genera la carta en PDF y
// sigue el estado hasta que vuelve la respuesta del otro profesional, que adjunta (contrarreferencia).
// El psicólogo no pide estudios ni receta (Ley 461, art. 13 c): sugiere una evaluación.
// Destino, motivo, sugerencia y conclusión van cifrados en la base, como la historia clínica.
import type { DataSource } from "typeorm";
import { columnaCifrada } from "@/lib/auth/columna-cifrada";

import {
  DIAS_AVISO_PENDIENTE,
  ESTADOS_DERIVACION,
  type Derivacion,
  type EstadoDerivacion,
  type Urgencia,
} from "./constantes";
export * from "./constantes";

const cifrar = (v: string | null) => (v ? (columnaCifrada.to(v) as string) : null);
const leer = (v: string | null) => (v ? (columnaCifrada.from(v) as string) : null);
const iso = (v: Date | string | null) => (v ? new Date(v).toISOString() : null);
const dia = (v: Date | string | null) => {
  if (!v) return null;
  if (v instanceof Date) return v.toLocaleDateString("en-CA", { timeZone: "America/Argentina/Buenos_Aires" });
  return String(v).slice(0, 10);
};

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function aDerivacion(f: any, adjuntos: Derivacion["adjuntos"] = []): Derivacion {
  return {
    id: String(f.id_derivacion),
    pacienteId: String(f.id_paciente),
    psicologoId: String(f.id_psicologo),
    especialidad: f.especialidad,
    destino: leer(f.destino),
    motivo: leer(f.motivo) ?? "",
    sugerencia: leer(f.sugerencia),
    urgencia: f.urgencia === "prioritaria" ? "prioritaria" : "normal",
    consentimiento: iso(f.consentimiento)!,
    estado: (ESTADOS_DERIVACION as readonly string[]).includes(f.estado) ? f.estado : "pendiente",
    fechaTurno: dia(f.fecha_turno),
    conclusion: leer(f.conclusion),
    visiblePaciente: Boolean(f.visible_paciente),
    fechaCreacion: iso(f.fecha_creacion)!,
    adjuntos,
  };
}

async function adjuntosDe(ds: DataSource, ids: string[]) {
  if (ids.length === 0) return new Map<string, Derivacion["adjuntos"]>();
  const filas: { id: number; idDerivacion: number; nombre: string; tipo: string; fecha: Date }[] = await ds.query(
    `SELECT id_derivacion_adjunto AS id, id_derivacion AS idDerivacion, nombre, tipo_mime AS tipo, fecha_creacion AS fecha
       FROM derivacion_adjunto WHERE id_derivacion IN (?) ORDER BY fecha_creacion`,
    [ids.map(Number)],
  );
  const mapa = new Map<string, Derivacion["adjuntos"]>();
  for (const a of filas) {
    const lista = mapa.get(String(a.idDerivacion)) ?? [];
    lista.push({ id: String(a.id), nombre: a.nombre, tipo: a.tipo, fecha: iso(a.fecha)! });
    mapa.set(String(a.idDerivacion), lista);
  }
  return mapa;
}

// Derivaciones que hizo este psicólogo a este paciente, de la más nueva a la más vieja
export async function derivacionesDelPaciente(ds: DataSource, pacienteId: string, psicologoId: string): Promise<Derivacion[]> {
  const filas = await ds.query(
    "SELECT * FROM derivacion WHERE id_paciente = ? AND id_psicologo = ? ORDER BY fecha_creacion DESC",
    [pacienteId, psicologoId],
  );
  const adjuntos = await adjuntosDe(ds, filas.map((f: { id_derivacion: number }) => String(f.id_derivacion)));
  return filas.map((f: { id_derivacion: number }) => aDerivacion(f, adjuntos.get(String(f.id_derivacion))));
}

// Lo que ve el paciente: solo las que el psicólogo dejó visibles y no canceló. Sin motivo ni conclusión.
export async function derivacionesParaElPaciente(ds: DataSource, pacienteId: string) {
  const filas = await ds.query(
    `SELECT d.*, CONCAT(pe.nombre, ' ', pe.apellido) AS psicologo
       FROM derivacion d
       JOIN psicologo ps ON ps.id_psicologo = d.id_psicologo
       JOIN persona pe ON pe.id_persona = ps.id_persona
      WHERE d.id_paciente = ? AND d.visible_paciente = 1 AND d.estado <> 'cancelada'
      ORDER BY d.fecha_creacion DESC`,
    [pacienteId],
  );
  return filas.map((f: { psicologo: string }) => {
    const d = aDerivacion(f);
    return {
      id: d.id,
      especialidad: d.especialidad,
      destino: d.destino,
      urgencia: d.urgencia,
      estado: d.estado,
      fechaTurno: d.fechaTurno,
      fechaCreacion: d.fechaCreacion,
      psicologo: f.psicologo,
    };
  });
}

export async function buscarDerivacion(ds: DataSource, id: string): Promise<Derivacion | null> {
  const [fila] = await ds.query("SELECT * FROM derivacion WHERE id_derivacion = ?", [id]);
  if (!fila) return null;
  const adjuntos = await adjuntosDe(ds, [id]);
  return aDerivacion(fila, adjuntos.get(id));
}

export interface DatosNuevaDerivacion {
  especialidad: string;
  destino: string | null;
  motivo: string;
  sugerencia: string | null;
  urgencia: Urgencia;
  visiblePaciente: boolean;
}

export async function crearDerivacion(ds: DataSource, pacienteId: string, psicologoId: string, d: DatosNuevaDerivacion): Promise<string> {
  const r = await ds.query(
    `INSERT INTO derivacion (id_paciente, id_psicologo, especialidad, destino, motivo, sugerencia, urgencia, consentimiento, visible_paciente)
     VALUES (?, ?, ?, ?, ?, ?, ?, NOW(), ?)`,
    [pacienteId, psicologoId, d.especialidad, cifrar(d.destino), cifrar(d.motivo), cifrar(d.sugerencia), d.urgencia, d.visiblePaciente ? 1 : 0],
  );
  return String(r.insertId);
}

export interface CambiosDerivacion {
  estado?: EstadoDerivacion;
  fechaTurno?: string | null;
  conclusion?: string | null;
  visiblePaciente?: boolean;
}

export async function actualizarDerivacion(ds: DataSource, id: string, c: CambiosDerivacion): Promise<void> {
  const cambios: [string, unknown][] = [];
  if (c.estado !== undefined) cambios.push(["estado", c.estado]);
  if (c.fechaTurno !== undefined) cambios.push(["fecha_turno", c.fechaTurno || null]);
  if (c.conclusion !== undefined) cambios.push(["conclusion", cifrar(c.conclusion || null)]);
  if (c.visiblePaciente !== undefined) cambios.push(["visible_paciente", c.visiblePaciente ? 1 : 0]);
  if (cambios.length === 0) return;
  const campos = cambios.map(([campo]) => `${campo} = ?`);
  const valores = cambios.map(([, valor]) => valor);
  await ds.query(`UPDATE derivacion SET ${campos.join(", ")} WHERE id_derivacion = ?`, [...valores, id]);
}

// Datos para la carta: paciente y profesional que deriva
export async function datosParaCarta(ds: DataSource, d: Derivacion) {
  const [paciente] = await ds.query(
    `SELECT pe.nombre, pe.apellido, pe.dni, pe.fecha_nacimiento AS nacimiento, os.nombre AS obraSocial
       FROM paciente pa JOIN persona pe ON pe.id_persona = pa.id_persona
       LEFT JOIN obra_social os ON os.id_obra_social = pa.id_obra_social
      WHERE pa.id_paciente = ?`,
    [d.pacienteId],
  );
  const [psicologo] = await ds.query(
    `SELECT pe.nombre, pe.apellido, pe.telefono, ps.especialidad, ps.numero_licencia AS matricula, u.email
       FROM psicologo ps JOIN persona pe ON pe.id_persona = ps.id_persona
       LEFT JOIN usuario u ON u.id_persona = ps.id_persona
      WHERE ps.id_psicologo = ? LIMIT 1`,
    [d.psicologoId],
  );
  return { paciente, psicologo };
}

// Aviso al psicólogo: derivaciones que siguen "Pendiente" después de 30 días (una sola vez cada una)
export async function derivacionesPendientesParaAvisar(ds: DataSource, psicologoId: string) {
  const filas: { id: number; especialidad: string; paciente: string }[] = await ds.query(
    `SELECT d.id_derivacion AS id, d.especialidad, CONCAT(pe.nombre, ' ', pe.apellido) AS paciente
       FROM derivacion d
       JOIN paciente pa ON pa.id_paciente = d.id_paciente
       JOIN persona pe ON pe.id_persona = pa.id_persona
      WHERE d.id_psicologo = ? AND d.estado = 'pendiente' AND d.aviso_pendiente = 0
        AND d.fecha_creacion < NOW() - INTERVAL ? DAY`,
    [psicologoId, DIAS_AVISO_PENDIENTE],
  );
  if (filas.length > 0) {
    await ds.query("UPDATE derivacion SET aviso_pendiente = 1 WHERE id_derivacion IN (?)", [filas.map((f) => f.id)]);
  }
  return filas;
}
