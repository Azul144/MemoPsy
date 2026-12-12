"use client"
// src/components/auditoria/NavegacionAuditoria.tsx
// Piezas comunes de las pantallas de auditoría (solo lectura):
//  - SoloLectura: etiqueta suave para el encabezado, avisa que ahí no se cambia nada.
//  - PestanasAuditoria: pestañas para pasar entre el registro completo y la recepción del día.
import Link from "next/link"
import { usePathname } from "next/navigation"
import { CalendarCheck, Lock, ScrollText } from "lucide-react"

export function SoloLectura() {
  return (
    <span
      className="inline-flex items-center gap-2 rounded-full border border-crema/15 bg-crema/10 px-3.5 py-1.5 text-sm text-crema/80 backdrop-blur-sm"
      title="En esta pantalla solo se consulta: no se puede modificar ni borrar nada."
    >
      <Lock className="h-3.5 w-3.5" />
      Solo lectura
    </span>
  )
}

const PESTANAS = [
  { href: "/auditoria", texto: "Registro completo", Icono: ScrollText },
  { href: "/auditoria/recepcion", texto: "Recepción del día", Icono: CalendarCheck },
]

export function PestanasAuditoria() {
  const ruta = usePathname()
  return (
    <nav aria-label="Secciones de auditoría" className="mb-6 flex">
      <div className="inline-flex w-full gap-1 rounded-2xl border border-borde bg-card p-1 sm:w-auto">
        {PESTANAS.map(({ href, texto, Icono }) => {
          const activa = ruta === href
          return (
            <Link
              key={href}
              href={href}
              aria-current={activa ? "page" : undefined}
              className={`flex flex-1 items-center justify-center gap-2 rounded-xl px-4 py-2 text-sm font-medium transition-colors sm:flex-none ${
                activa ? "bg-primary text-primary-foreground shadow-sm" : "text-suave hover:bg-superficie hover:text-foreground"
              }`}
            >
              <Icono className="h-4 w-4" />
              {texto}
            </Link>
          )
        })}
      </div>
    </nav>
  )
}
