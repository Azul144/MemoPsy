// src/lib/derivaciones/acceso.ts
// Quién puede tocar una derivación: el psicólogo que la hizo (todo) y el paciente derivado
// (solo verla y descargar la carta, si el psicólogo la dejó visible).
import type { DataSource } from "typeorm";
import { buscarDerivacion, type Derivacion } from "./datos";

interface UsuarioSesion {
  psicologoId?: string | number | null;
  pacienteId?: string | number | null;
}

export type AccesoDerivacion = { derivacion: Derivacion; esAutor: boolean; esPaciente: boolean };

// null = no existe o no es de esta persona (se responde igual, para no revelar nada)
export async function accesoADerivacion(ds: DataSource, id: string, usuario: UsuarioSesion): Promise<AccesoDerivacion | null> {
  if (!/^\d+$/.test(id)) return null;
  const derivacion = await buscarDerivacion(ds, id);
  if (!derivacion) return null;
  const esAutor = Boolean(usuario.psicologoId) && String(usuario.psicologoId) === derivacion.psicologoId;
  const esPaciente =
    Boolean(usuario.pacienteId) &&
    String(usuario.pacienteId) === derivacion.pacienteId &&
    derivacion.visiblePaciente &&
    derivacion.estado !== "cancelada";
  if (!esAutor && !esPaciente) return null;
  return { derivacion, esAutor, esPaciente };
}
