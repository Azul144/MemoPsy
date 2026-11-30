"use client"
// Recepción del día: para el Administrador (y el Auditor), lo que hizo cada recepcionista en un día:
// pacientes nuevos que registró y turnos que dio. Solo lectura; sale del registro de auditoría.

import Link from "next/link"
import { ArrowLeft, Eye } from "lucide-react"
import EncabezadoPagina from "@/components/sistema/EncabezadoPagina"
import ResumenDelDia from "@/components/recepcion/ResumenDelDia"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"

export default function RecepcionDelDiaPage() {
  return (
    <div className="min-h-screen">
      <main className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 sm:py-10">
        <EncabezadoPagina
          titulo="Recepción del día"
          descripcion="Los pacientes nuevos que registró cada recepcionista y los turnos que dio, día por día. Avisa si algún paciente nuevo quedó sin turno."
        >
          <Badge variant="outline" className="border-sky-500 px-3 py-1 text-info">
            <Eye className="mr-1.5 h-3.5 w-3.5" /> Solo lectura
          </Badge>
        </EncabezadoPagina>

        <Button asChild variant="link" className="mb-4 h-auto px-0 text-dorado">
          <Link href="/auditoria">
            <ArrowLeft className="mr-1 h-4 w-4" /> Volver al registro de auditoría
          </Link>
        </Button>

        <ResumenDelDia titulo="Por recepcionista" />
      </main>
    </div>
  )
}
