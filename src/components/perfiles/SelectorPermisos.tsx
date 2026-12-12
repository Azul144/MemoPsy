"use client"
// src/components/perfiles/SelectorPermisos.tsx
// Permisos de un perfil, agrupados por módulo. Cada permiso es una tarjeta que se marca con un
// toque y queda resaltada; cada módulo cuenta lo marcado y deja marcar o quitar todo de una vez.
// Lo usan las pantallas «Registrar perfil» y «Editar perfil».
import { Checkbox } from "@/components/ui/checkbox"
import { KeyRound, Loader2 } from "lucide-react"

export interface PermisoDisponible {
  id: string
  nombre: string
  descripcion?: string
  modulo: string
}

export type PermisosPorModulo = Record<string, PermisoDisponible[]>

// Primero lo que se consulta, después alta, cambios y bajas; el resto en orden alfabético
const ORDEN_VERBOS = ["Ver", "Registrar", "Editar", "Eliminar"]
const pesoVerbo = (nombre: string) => {
  const i = ORDEN_VERBOS.indexOf(nombre.split(" ")[0])
  return i === -1 ? ORDEN_VERBOS.length : i
}
const ordenar = (lista: PermisoDisponible[]) =>
  [...lista].sort((a, b) => pesoVerbo(a.nombre) - pesoVerbo(b.nombre) || a.nombre.localeCompare(b.nombre, "es"))

export default function SelectorPermisos({
  permisosPorModulo,
  seleccionados,
  onCambiar,
  cargando = false,
}: {
  permisosPorModulo: PermisosPorModulo
  seleccionados: Set<string>
  onCambiar: (ids: string[], marcado: boolean) => void
  cargando?: boolean
}) {
  const modulos = Object.entries(permisosPorModulo).sort(([a], [b]) => a.localeCompare(b, "es"))
  const total = modulos.reduce((t, [, lista]) => t + lista.length, 0)

  return (
    <section className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3 border-b border-borde pb-4">
        <div className="flex items-start gap-3">
          <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary/15 text-primary">
            <KeyRound className="h-5 w-5" />
          </span>
          <div>
            <h3 className="text-lg font-semibold text-texto-2">Permisos</h3>
            <p className="text-sm text-tenue">Marcá lo que puede hacer quien tenga este perfil.</p>
          </div>
        </div>
        {total > 0 && (
          <span className="rounded-full border border-borde bg-superficie px-3 py-1 text-sm text-suave">
            <strong className="font-semibold text-texto-2">{seleccionados.size}</strong> de {total} permisos
          </span>
        )}
      </div>

      {cargando && (
        <div className="flex items-center justify-center gap-2 py-10 text-suave">
          <Loader2 className="h-4 w-4 animate-spin" /> Cargando permisos...
        </div>
      )}

      {!cargando && modulos.length === 0 && (
        <p className="py-10 text-center text-tenue">No hay permisos disponibles para asignar.</p>
      )}

      {modulos.map(([modulo, lista]) => {
        const permisos = ordenar(lista)
        const marcados = permisos.filter((p) => seleccionados.has(p.id)).length
        const todos = marcados === permisos.length
        return (
          <div key={modulo} className="rounded-2xl border border-borde bg-background/60">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-borde px-4 py-3 sm:px-5">
              <div className="flex items-center gap-3">
                <h4 className="text-base font-semibold" style={{ color: "var(--dorado)" }}>
                  {modulo}
                </h4>
                <span
                  className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                    marcados > 0 ? "bg-primary/15 text-primary" : "bg-superficie text-tenue"
                  }`}
                >
                  {marcados}/{permisos.length}
                </span>
              </div>
              <button
                type="button"
                onClick={() => onCambiar(permisos.map((p) => p.id), !todos)}
                className="rounded-lg px-2 py-1 text-sm text-suave transition-colors hover:bg-superficie hover:text-texto-2"
              >
                {todos ? "Quitar todos" : "Marcar todos"}
              </button>
            </div>

            <div className="grid grid-cols-1 gap-2 p-3 sm:grid-cols-2 sm:p-4 lg:grid-cols-3">
              {permisos.map((permiso) => {
                const marcado = seleccionados.has(permiso.id)
                return (
                  <label
                    key={permiso.id}
                    htmlFor={`permiso-${permiso.id}`}
                    className={`group flex cursor-pointer select-none items-start gap-3 rounded-xl border p-3 transition-colors ${
                      marcado ? "border-primary/60 bg-primary/10" : "border-borde hover:border-borde-fuerte hover:bg-superficie"
                    }`}
                  >
                    <Checkbox
                      id={`permiso-${permiso.id}`}
                      checked={marcado}
                      onCheckedChange={(v) => onCambiar([permiso.id], Boolean(v))}
                      className="mt-0.5 border-borde-fuerte"
                    />
                    <span className="min-w-0 flex-1">
                      <span className={`block text-sm font-medium leading-snug ${marcado ? "text-texto-2" : "text-suave"}`}>
                        {permiso.nombre}
                      </span>
                      {permiso.descripcion && (
                        <span className="mt-0.5 block text-xs leading-snug text-tenue">{permiso.descripcion}</span>
                      )}
                    </span>
                  </label>
                )
              })}
            </div>
          </div>
        )
      })}
    </section>
  )
}
