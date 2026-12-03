// src/lib/sesiones/pagos.ts
// RF 3.5 - Estado de pago de cada sesión.
// Solo lo ven quienes tienen el permiso "Registrar Pago" (psicólogo para sus sesiones,
// recepción para todas). El resto de los roles no recibe estos datos desde el servidor.
// El permiso "Ver Pagos" (Administrador) solo deja consultar la pantalla «Pagos»: lista,
// totales y comprobantes, sin registrar ni cambiar ningún pago.

import type { SesionEntity } from "@/entities"

export const PERMISO_PAGOS = "Registrar Pago"
export const PERMISO_VER_PAGOS = "Ver Pagos"

export const ESTADOS_PAGO = ["Pendiente", "Pagado"] as const
export type EstadoPago = (typeof ESTADOS_PAGO)[number]

export function puedeVerPagos(usuario: { permisos?: { nombre?: string }[] }): boolean {
  return (usuario.permisos ?? []).some((p) => p?.nombre === PERMISO_PAGOS)
}

// Pantalla «Pagos» (lista, totales, PDF y comprobantes): quien registra pagos o quien solo los consulta
export function puedeConsultarPagos(usuario: { permisos?: { nombre?: string }[] }): boolean {
  return (usuario.permisos ?? []).some((p) => p?.nombre === PERMISO_PAGOS || p?.nombre === PERMISO_VER_PAGOS)
}

// Medios que dejan un número de operación: el comprobante es obligatorio
export function pideComprobante(descripcionMedio?: string | null): boolean {
  const d = (descripcionMedio ?? "").toLowerCase()
  return d.includes("qr") || d.includes("transferencia")
}

// Lo que se envía al navegador sobre el pago de una sesión
export function datosPago(sesion: SesionEntity) {
  return {
    estado: sesion.estadoPago || "Pendiente",
    medio: sesion.medioDePago ? { id: sesion.medioDePago.id, descripcion: sesion.medioDePago.descripcion } : null,
    monto: sesion.monto !== null && sesion.monto !== undefined ? Number(sesion.monto) : null,
    fecha: sesion.fechaPago ? sesion.fechaPago.toISOString() : null,
    comprobante: sesion.comprobantePago ?? null,
    registradoPor: sesion.pagoRegistradoPor ?? null,
  }
}
