// src/app/(main)/informes/seguimiento/page.tsx
// RF 2.4 / RF 2.5 - Panel del paciente: sus informes de seguimiento.
// Lee lo que trabajó en cada sesión, marca si pudo hacer cada actividad (con un comentario
// para su psicólogo/a) y descarga el informe en PDF. Nunca ve la nota clínica.
"use client"

import { useEffect, useState } from "react"
import { format, parseISO } from "date-fns"
import { es } from "date-fns/locale"
import { CalendarClock, Check, ChevronDown, ClipboardCheck, Download, Loader2, MessageSquare, Stethoscope, X } from "lucide-react"
import EncabezadoPagina from "@/components/sistema/EncabezadoPagina"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { cn } from "@/lib/utils"
import { avisoError, avisoExito } from "@/lib/avisos"
import {
  descargarPdfSeguimiento,
  type ActividadSeguimiento,
  type RespuestaActividad,
  type Seguimiento,
} from "@/components/informes/tipos-seguimiento"
import { GaleriaImagenes } from "@/components/informes/ImagenesNota"
import MisDerivaciones, { type DerivacionPaciente } from "@/components/derivaciones/MisDerivaciones"

const fechaSesion = (iso: string) => format(parseISO(iso), "EEEE d 'de' MMMM", { locale: es })
const fechaHora = (iso: string) => format(parseISO(iso), "EEEE d 'de' MMMM 'a las' HH:mm", { locale: es })

export default function MisSeguimientosPage() {
  const [seguimientos, setSeguimientos] = useState<Seguimiento[]>([])
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState<string | null>(null)
  // El más reciente arranca abierto
  const [abierto, setAbierto] = useState<string | null>(null)
  // Dos carpetas: los seguimientos de las sesiones y las derivaciones a otros profesionales (?ver=derivaciones)
  const [pestana, setPestana] = useState<"seguimientos" | "derivaciones">("seguimientos")
  const [derivaciones, setDerivaciones] = useState<DerivacionPaciente[]>([])

  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("ver") === "derivaciones") setPestana("derivaciones")
    fetch("/api/derivaciones")
      .then((r) => (r.ok ? r.json() : { derivaciones: [] }))
      .then((d) => setDerivaciones(d.derivaciones ?? []))
      .catch(() => setDerivaciones([]))
  }, [])

  useEffect(() => {
    fetch("/api/seguimientos")
      .then(async (res) => {
        const data = await res.json()
        if (!res.ok) throw new Error(data.error)
        setSeguimientos(data.seguimientos ?? [])
        // Desde "Mi tratamiento" se puede pedir uno en particular (?abrir=id): se abre y se muestra
        const pedido = new URLSearchParams(window.location.search).get("abrir")
        const existe = pedido && (data.seguimientos ?? []).some((s: { id: string }) => s.id === pedido)
        setAbierto(existe ? pedido : data.seguimientos?.[0]?.id ?? null)
        if (existe) setTimeout(() => document.getElementById(`seguimiento-${pedido}`)?.scrollIntoView({ behavior: "smooth", block: "start" }), 100)
      })
      .catch((e) => setError(e.message || "No se pudieron cargar tus informes."))
      .finally(() => setCargando(false))
  }, [])

  // Al responder una actividad se actualiza solo esa, sin recargar la pantalla
  const actualizarActividad = (seguimientoId: string, actividad: ActividadSeguimiento) =>
    setSeguimientos((lista) =>
      lista.map((s) =>
        s.id === seguimientoId ? { ...s, actividades: s.actividades.map((a) => (a.id === actividad.id ? actividad : a)) } : s,
      ),
    )

  return (
    <div className="min-h-screen">
      <main className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 sm:py-10">
        <EncabezadoPagina
          titulo="Mi tratamiento"
          descripcion={
            pestana === "seguimientos"
              ? "Tus seguimientos anteriores: lo que trabajaste en cada sesión y lo que te dejó tu psicólogo/a."
              : "Las consultas con otros profesionales que te sugirió tu psicólogo/a, con la carta para llevar al turno."
          }
          volverA="/welcome"
          textoVolver="Volver al inicio"
        />
        <div className="mx-auto w-full max-w-3xl">

        <div role="tablist" aria-label="Carpetas" className="mb-6 flex gap-2 rounded-2xl border border-borde p-1.5" style={{ backgroundColor: "var(--card)" }}>
          {([
            ["seguimientos", "Seguimientos", ClipboardCheck, seguimientos.length],
            ["derivaciones", "Derivaciones", Stethoscope, derivaciones.length],
          ] as const).map(([clave, texto, Icono, cantidad]) => (
            <button
              key={clave}
              type="button"
              role="tab"
              aria-selected={pestana === clave}
              onClick={() => setPestana(clave)}
              className={cn(
                "flex flex-1 items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-medium transition-colors",
                pestana === clave ? "bg-primary text-primary-foreground" : "text-suave hover:text-foreground",
              )}
            >
              <Icono className="h-4 w-4" />
              {texto}
              {cantidad > 0 && <span className="rounded-full bg-black/15 px-2 text-xs">{cantidad}</span>}
            </button>
          ))}
        </div>

        {pestana === "derivaciones" ? (
          <MisDerivaciones derivaciones={derivaciones} />
        ) : cargando ? (
          <div className="flex justify-center py-12">
            <Loader2 className="h-8 w-8 animate-spin text-dorado" />
          </div>
        ) : error ? (
          <p className="rounded-2xl border border-red-400/40 bg-red-500/10 p-6 text-center text-peligro">{error}</p>
        ) : seguimientos.length === 0 ? (
          <div className="rounded-2xl p-8 text-center" style={{ backgroundColor: "var(--card)" }}>
            <ClipboardCheck className="mx-auto mb-4 h-12 w-12 text-dorado" />
            <p className="text-suave">
              Todavía no tenés informes. Cuando tu psicólogo/a te comparta uno después de una sesión, te va a llegar un
              aviso y lo vas a ver acá.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {seguimientos.map((s) => (
              <div key={s.id} id={`seguimiento-${s.id}`} className="scroll-mt-6">
                <TarjetaSeguimiento
                  seguimiento={s}
                  abierto={abierto === s.id}
                  onAlternar={() => setAbierto(abierto === s.id ? null : s.id)}
                  onRespondida={(a) => actualizarActividad(s.id, a)}
                />
              </div>
            ))}
          </div>
        )}
        </div>
      </main>
    </div>
  )
}

function TarjetaSeguimiento({
  seguimiento: s,
  abierto,
  onAlternar,
  onRespondida,
}: {
  seguimiento: Seguimiento
  abierto: boolean
  onAlternar: () => void
  onRespondida: (actividad: ActividadSeguimiento) => void
}) {
  const [descargando, setDescargando] = useState(false)
  const pendientes = s.actividades.filter((a) => !a.respuesta).length

  const descargar = async () => {
    setDescargando(true)
    const error = await descargarPdfSeguimiento(s.id)
    if (error) avisoError(error)
    setDescargando(false)
  }

  return (
    <section className="overflow-hidden rounded-2xl border border-borde" style={{ backgroundColor: "var(--card)" }}>
      <button
        type="button"
        onClick={onAlternar}
        aria-expanded={abierto}
        className="flex w-full items-center justify-between gap-4 p-5 text-left transition-colors hover:bg-foreground/5"
      >
        <div className="min-w-0">
          <p className="font-semibold text-foreground">Sesión del {fechaSesion(s.fechaSesion)}</p>
          {/* Lo que le dejó el psicólogo, de un vistazo sin abrir el seguimiento */}
          <p className="mt-0.5 text-sm text-texto-2">
            Te dejó:{" "}
            {[
              s.actividades.length > 0 && `${s.actividades.length} ${s.actividades.length === 1 ? "actividad" : "actividades"}`,
              s.pautas && "pautas",
              s.avances && "tus avances",
            ].filter(Boolean).join(", ") || "lo trabajado en la sesión"}
          </p>
          <p className="mt-0.5 text-sm text-tenue">
            {s.psicologo ?? "Tu psicólogo/a"}
            {pendientes > 0 && (
              <span className="ml-2 rounded-full bg-primary/15 px-2 py-0.5 text-xs font-semibold text-dorado">
                {pendientes} {pendientes === 1 ? "actividad sin responder" : "actividades sin responder"}
              </span>
            )}
          </p>
        </div>
        <ChevronDown className={cn("h-5 w-5 shrink-0 text-tenue transition-transform", abierto && "rotate-180")} />
      </button>

      {abierto && (
        <div className="space-y-6 border-t border-borde p-5">
          <Bloque titulo="Lo que trabajamos en la sesión" texto={s.resumen} />

          {/* Lo que le dejó el psicólogo: actividades y pautas, juntas y con su propio título */}
          {(s.actividades.length > 0 || s.pautas) && (
            <div className="space-y-5 border-t border-borde pt-5">
              <h3 className="text-sm font-semibold uppercase tracking-wide text-dorado">Lo que te dejó tu psicólogo/a</h3>

              {s.actividades.length > 0 && (
                <div>
                  <h4 className="mb-1 font-semibold text-foreground">Actividades hasta la próxima sesión</h4>
                  <p className="mb-3 text-sm text-tenue">Contale a tu psicólogo/a si pudiste hacerlas. Lo va a ver antes de la próxima sesión.</p>
                  <ol className="space-y-3">
                    {s.actividades.map((a, i) => (
                      <ActividadParaResponder key={a.id} numero={i + 1} actividad={a} onRespondida={onRespondida} />
                    ))}
                  </ol>
                </div>
              )}

              {s.pautas && <Bloque titulo="Pautas y recomendaciones" texto={s.pautas} />}
            </div>
          )}
          {s.avances && <Bloque titulo="Avances y logros" texto={s.avances} destacado />}

          <GaleriaImagenes informeId={s.informeId} titulo="Imágenes que compartió tu psicólogo/a" />

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-borde pt-4">
            <p className="flex items-center gap-2 text-sm text-suave">
              <CalendarClock className="h-4 w-4 text-dorado" />
              Próxima sesión: {s.proximaSesion ? fechaHora(s.proximaSesion) : "a coordinar"}
            </p>
            <Button
              variant="outline"
              onClick={descargar}
              disabled={descargando}
              className="border-dorado text-dorado hover:bg-primary/10"
            >
              {descargando ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Download className="mr-2 h-4 w-4" />}
              Descargar PDF
            </Button>
          </div>
        </div>
      )}
    </section>
  )
}

function ActividadParaResponder({
  numero,
  actividad,
  onRespondida,
}: {
  numero: number
  actividad: ActividadSeguimiento
  onRespondida: (actividad: ActividadSeguimiento) => void
}) {
  const [respuesta, setRespuesta] = useState<RespuestaActividad | null>(actividad.respuesta)
  const [comentario, setComentario] = useState(actividad.comentario ?? "")
  const [guardando, setGuardando] = useState(false)

  const sinCambios = respuesta === actividad.respuesta && comentario.trim() === (actividad.comentario ?? "")

  const enviar = async () => {
    if (!respuesta) return
    try {
      setGuardando(true)
      const res = await fetch(`/api/actividades-seguimiento/${actividad.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ respuesta, comentario }),
      })
      const data = await res.json()
      if (!res.ok) {
        avisoError(data.error || "No se pudo guardar tu respuesta.")
        return
      }
      onRespondida({ ...actividad, respuesta: data.respuesta, comentario: data.comentario, fechaRespuesta: data.fechaRespuesta })
      avisoExito("¡Listo! Tu psicólogo/a ya puede verlo.")
    } catch {
      avisoError("No se pudo guardar tu respuesta. Verificá tu conexión.")
    } finally {
      setGuardando(false)
    }
  }

  const opcion = (valor: RespuestaActividad, texto: string, Icono: typeof Check, activa: string) => (
    <button
      type="button"
      onClick={() => setRespuesta(valor)}
      aria-pressed={respuesta === valor}
      className={cn(
        "flex h-9 items-center gap-1.5 rounded-full border px-4 text-sm transition-colors",
        respuesta === valor ? activa : "border-borde-fuerte text-suave hover:border-dorado/70",
      )}
    >
      <Icono className="h-4 w-4" />
      {texto}
    </button>
  )

  return (
    <li className="rounded-xl border border-borde bg-background p-4">
      <p className="text-texto-2">
        <span className="mr-2 font-semibold text-dorado">{numero}.</span>
        {actividad.descripcion}
      </p>
      <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="¿Pudiste hacerla?">
        {opcion("HECHA", "La hice", Check, "border-emerald-500 bg-emerald-500/15 font-semibold text-exito")}
        {opcion("NO_PUDE", "No pude", X, "border-orange-400 bg-orange-400/15 font-semibold text-naranja")}
      </div>
      {respuesta && (
        <div className="mt-3 space-y-2">
          <label htmlFor={`comentario-${actividad.id}`} className="flex items-center gap-2 text-sm text-suave">
            <MessageSquare className="h-4 w-4 text-dorado" />
            Comentario para tu psicólogo/a (opcional)
          </label>
          <Textarea
            id={`comentario-${actividad.id}`}
            rows={2}
            maxLength={500}
            value={comentario}
            onChange={(e) => setComentario(e.target.value)}
            placeholder={respuesta === "HECHA" ? "Ej: Me ayudó mucho antes de dormir." : "Ej: No encontré el momento durante la semana."}
            className="border-borde-fuerte bg-card text-foreground focus:border-dorado"
          />
          <div className="flex items-center justify-end gap-3">
            {actividad.fechaRespuesta && sinCambios && (
              <span className="text-sm text-tenue">Enviado el {format(parseISO(actividad.fechaRespuesta), "d/MM HH:mm")}</span>
            )}
            <Button
              onClick={enviar}
              disabled={guardando || sinCambios}
              size="sm"
              style={{ backgroundColor: "var(--primary)", color: "var(--primary-foreground)" }}
            >
              {guardando && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {actividad.respuesta ? "Actualizar respuesta" : "Enviar respuesta"}
            </Button>
          </div>
        </div>
      )}
    </li>
  )
}

function Bloque({ titulo, texto, destacado = false }: { titulo: string; texto: string; destacado?: boolean }) {
  return (
    <div>
      <h3 className="mb-2 font-semibold text-foreground">{titulo}</h3>
      <p
        className={cn(
          "whitespace-pre-wrap rounded-lg border p-3",
          destacado ? "border-dorado/40 bg-primary/10 text-texto-2" : "border-borde bg-background text-suave",
        )}
      >
        {texto}
      </p>
    </div>
  )
}
