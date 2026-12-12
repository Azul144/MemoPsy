"use client"
// Recepción del día: para el Administrador (y el Auditor), lo que hizo cada recepcionista en un día:
// pacientes nuevos que registró y turnos que dio. Solo lectura; sale del registro de auditoría.

import EncabezadoPagina from "@/components/sistema/EncabezadoPagina"
import ResumenDelDia from "@/components/recepcion/ResumenDelDia"
import { PestanasAuditoria, SoloLectura } from "@/components/auditoria/NavegacionAuditoria"

export default function RecepcionDelDiaPage() {
  return (
    <div className="min-h-screen">
      <main className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 sm:py-10">
        <EncabezadoPagina
          titulo="Recepción del día"
          volverA="/auditoria"
          textoVolver="Volver al registro de auditoría"
          descripcion="Los pacientes nuevos que registró cada recepcionista y los turnos que dio, día por día. Avisa si algún paciente nuevo quedó sin turno."
        >
          <SoloLectura />
        </EncabezadoPagina>

        <PestanasAuditoria />

        <ResumenDelDia titulo="Por recepcionista" />
      </main>
    </div>
  )
}
