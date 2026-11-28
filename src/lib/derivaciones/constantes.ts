// src/lib/derivaciones/constantes.ts
// Listas y tipos de las derivaciones. Sin nada del servidor (cifrado, base): las usan también las pantallas.

export const ESPECIALIDADES_DERIVACION = [
  "Neurología",
  "Psiquiatría",
  "Clínica médica",
  "Endocrinología",
  "Neuropsicología",
  "Fonoaudiología",
  "Psicopedagogía",
  "Otra",
] as const;

export const ESTADOS_DERIVACION = ["pendiente", "turno", "respondida", "cancelada"] as const;
export type EstadoDerivacion = (typeof ESTADOS_DERIVACION)[number];

export const NOMBRE_ESTADO: Record<EstadoDerivacion, string> = {
  pendiente: "Pendiente",
  turno: "Turno dado",
  respondida: "Respondida",
  cancelada: "Cancelada",
};

export const URGENCIAS = ["normal", "prioritaria"] as const;
export type Urgencia = (typeof URGENCIAS)[number];

// Pasados estos días en "Pendiente", al psicólogo le llega un aviso en la campanita
export const DIAS_AVISO_PENDIENTE = 30;

export interface Derivacion {
  id: string;
  pacienteId: string;
  psicologoId: string;
  especialidad: string;
  destino: string | null;
  motivo: string;
  sugerencia: string | null;
  urgencia: Urgencia;
  consentimiento: string;
  estado: EstadoDerivacion;
  fechaTurno: string | null;
  conclusion: string | null;
  visiblePaciente: boolean;
  fechaCreacion: string;
  adjuntos: { id: string; nombre: string; tipo: string; fecha: string }[];
}
