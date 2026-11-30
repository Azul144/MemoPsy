// src/lib/estadisticas/psicologo.ts
// Panel privado del psicólogo en su inicio: sus propios números, sin compararlo con otros colegas.
//  - Motivos de consulta más frecuentes (campo «Motivo principal» de la historia clínica).
//  - Pacientes atendidos, admisiones nuevas, sesiones realizadas/canceladas y modalidad.
//  - Cómo responden sus pacientes a las actividades que deja.
//  - Derivaciones a otros profesionales.
// Privacidad: un motivo con menos de MINIMO_POR_MOTIVO pacientes se suma a «Otros», para que no se pueda
// adivinar de quién se trata; y si hay menos de MINIMO_PARA_GRAFICO pacientes con motivo, no se muestra el gráfico.
import type { DataSource } from "typeorm";
import { MOTIVOS_PRINCIPALES, NOMBRE_MOTIVO_PRINCIPAL, type MotivoPrincipal } from "@/lib/historia-clinica/apartados";
import { NOMBRE_ESTADO, type EstadoDerivacion } from "@/lib/derivaciones/constantes";

export const MINIMO_POR_MOTIVO = 3;
export const MINIMO_PARA_GRAFICO = 5;

export type Periodo = "anio" | "mes";
const DIAS: Record<Periodo, number> = { anio: 365, mes: 30 };

export interface EstadisticasPsicologo {
  periodo: Periodo;
  pacientesAtendidos: number;
  admisiones: number;
  sesiones: { realizadas: number; canceladas: number; asistencia: number | null; presenciales: number; remotas: number };
  motivos: { total: number; sinIndicar: number; visibles: boolean; lista: { motivo: string; cantidad: number; porcentaje: number }[] };
  actividades: { total: number; hechas: number; noPudo: number; sinResponder: number };
  derivaciones: { total: number; porEstado: { estado: string; cantidad: number }[]; porEspecialidad: { especialidad: string; cantidad: number }[] };
}

const n = (v: unknown) => Number(v ?? 0);

export async function estadisticasDelPsicologo(ds: DataSource, psicologoId: string, periodo: Periodo): Promise<EstadisticasPsicologo> {
  const desde = new Date(Date.now() - DIAS[periodo] * 24 * 60 * 60 * 1000);
  const ahora = new Date();

  // Sesiones ya pasadas del período
  const [ses] = await ds.query(
    `SELECT
        COUNT(DISTINCT CASE WHEN e.nombre <> 'Cancelada' THEN pts.id_paciente END) AS pacientes,
        COUNT(DISTINCT CASE WHEN e.nombre = 'Finalizada' THEN s.id_sesion END) AS realizadas,
        COUNT(DISTINCT CASE WHEN e.nombre = 'Cancelada' THEN s.id_sesion END) AS canceladas,
        COUNT(DISTINCT CASE WHEN e.nombre = 'Finalizada' AND m.nombre = 'Presencial' THEN s.id_sesion END) AS presenciales,
        COUNT(DISTINCT CASE WHEN e.nombre = 'Finalizada' AND m.nombre = 'Remota' THEN s.id_sesion END) AS remotas
       FROM sesion s
       JOIN estado e ON e.id_estado = s.id_estado
       JOIN modalidad m ON m.id_modalidad = s.id_modalidad
       LEFT JOIN paciente_tiene_sesion pts ON pts.id_sesion = s.id_sesion
      WHERE s.id_psicologo = ? AND s.fecha_hora_inicio BETWEEN ? AND ?`,
    [psicologoId, desde, ahora],
  );
  const realizadas = n(ses.realizadas);
  const canceladas = n(ses.canceladas);

  const [adm] = await ds.query(
    "SELECT COUNT(*) AS cantidad FROM historia_clinica WHERE id_psicologo = ? AND fecha_admision BETWEEN ? AND ?",
    [psicologoId, desde, ahora],
  );

  // Motivos: historias en curso durante el período (abiertas, o cerradas dentro de él).
  // Una admisión con fecha futura todavía no cuenta.
  const filasMotivo: { motivo: string | null; cantidad: number }[] = await ds.query(
    `SELECT motivo_principal AS motivo, COUNT(*) AS cantidad
       FROM historia_clinica
      WHERE id_psicologo = ? AND fecha_admision <= ? AND (fecha_cierre IS NULL OR fecha_cierre >= ?)
      GROUP BY motivo_principal`,
    [psicologoId, ahora, desde],
  );
  let sinIndicar = 0;
  let otros = 0;
  const conMotivo: { motivo: string; cantidad: number }[] = [];
  for (const f of filasMotivo) {
    const cantidad = n(f.cantidad);
    if (!f.motivo) {
      sinIndicar += cantidad;
      continue;
    }
    const conocido = (MOTIVOS_PRINCIPALES as readonly string[]).includes(f.motivo);
    if (!conocido || f.motivo === "OTRO" || cantidad < MINIMO_POR_MOTIVO) otros += cantidad;
    else conMotivo.push({ motivo: NOMBRE_MOTIVO_PRINCIPAL[f.motivo as MotivoPrincipal], cantidad });
  }
  const totalMotivos = conMotivo.reduce((a, m) => a + m.cantidad, 0) + otros;
  conMotivo.sort((a, b) => b.cantidad - a.cantidad);
  const lista = [...conMotivo, ...(otros > 0 ? [{ motivo: "Otros", cantidad: otros }] : [])].map((m) => ({
    ...m,
    porcentaje: totalMotivos ? Math.round((m.cantidad / totalMotivos) * 100) : 0,
  }));

  // Actividades que dejó en los seguimientos del período
  const [act] = await ds.query(
    `SELECT COUNT(*) AS total,
            SUM(a.respuesta = 'HECHA') AS hechas,
            SUM(a.respuesta = 'NO_PUDE') AS noPudo,
            SUM(a.respuesta IS NULL) AS sinResponder
       FROM actividad_seguimiento a
       JOIN informe_seguimiento s ON s.id_informe_seguimiento = a.id_informe_seguimiento
       JOIN informe i ON i.id_informe = s.id_informe
      WHERE i.id_psicologo = ? AND i.fecha_creacion >= ?`,
    [psicologoId, desde],
  );

  // Derivaciones del período
  const porEstado: { estado: EstadoDerivacion; cantidad: number }[] = await ds.query(
    "SELECT estado, COUNT(*) AS cantidad FROM derivacion WHERE id_psicologo = ? AND fecha_creacion >= ? GROUP BY estado",
    [psicologoId, desde],
  );
  const porEspecialidad: { especialidad: string; cantidad: number }[] = await ds.query(
    `SELECT especialidad, COUNT(*) AS cantidad FROM derivacion
      WHERE id_psicologo = ? AND fecha_creacion >= ? AND estado <> 'cancelada'
      GROUP BY especialidad ORDER BY cantidad DESC`,
    [psicologoId, desde],
  );

  return {
    periodo,
    pacientesAtendidos: n(ses.pacientes),
    admisiones: n(adm.cantidad),
    sesiones: {
      realizadas,
      canceladas,
      asistencia: realizadas + canceladas > 0 ? Math.round((realizadas / (realizadas + canceladas)) * 100) : null,
      presenciales: n(ses.presenciales),
      remotas: n(ses.remotas),
    },
    motivos: { total: totalMotivos, sinIndicar, visibles: totalMotivos >= MINIMO_PARA_GRAFICO, lista },
    actividades: { total: n(act.total), hechas: n(act.hechas), noPudo: n(act.noPudo), sinResponder: n(act.sinResponder) },
    derivaciones: {
      total: porEstado.reduce((a, e) => a + n(e.cantidad), 0),
      porEstado: porEstado.map((e) => ({ estado: NOMBRE_ESTADO[e.estado] ?? e.estado, cantidad: n(e.cantidad) })),
      porEspecialidad: porEspecialidad.map((e) => ({ especialidad: e.especialidad, cantidad: n(e.cantidad) })),
    },
  };
}
