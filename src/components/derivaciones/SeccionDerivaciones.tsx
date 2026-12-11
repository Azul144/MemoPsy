// src/components/derivaciones/SeccionDerivaciones.tsx
// Apartado «Derivaciones a otros profesionales» de la historia clínica (Ley 461 de Formosa, art. 11 b).
// El psicólogo deriva al paciente (Neurología, Psiquiatría...), descarga la carta en PDF y sigue el estado
// hasta que vuelve la respuesta, que adjunta como foto o PDF (contrarreferencia).
"use client";

import { useEffect, useRef, useState } from "react";
import { Download, FileText, Loader2, Paperclip, Plus, Save, Stethoscope, Trash2, X } from "lucide-react";
import DictadoVoz from "@/components/sistema/DictadoVoz";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { avisoError, avisoExito } from "@/lib/avisos";
import {
  ESPECIALIDADES_DERIVACION,
  ESTADOS_DERIVACION,
  NOMBRE_ESTADO,
  type Derivacion,
  type EstadoDerivacion,
} from "@/lib/derivaciones/constantes";

const estiloCampo = "bg-background text-foreground border-borde-fuerte focus:border-dorado";
const fechaCorta = (iso: string) =>
  new Intl.DateTimeFormat("es-AR", { day: "2-digit", month: "2-digit", year: "numeric", timeZone: "America/Argentina/Buenos_Aires" }).format(new Date(iso));

const COLOR_ESTADO: Record<EstadoDerivacion, string> = {
  pendiente: "border-aviso/50 text-aviso",
  turno: "border-dorado/50 text-dorado",
  respondida: "border-exito/50 text-exito",
  cancelada: "border-borde text-tenue",
};

const NUEVA_VACIA = { especialidad: "", especialidadOtra: "", destino: "", motivo: "", sugerencia: "", urgencia: "normal", visiblePaciente: true, acepta: false };

export default function SeccionDerivaciones({ pacienteId, numero }: { pacienteId: string; numero: number }) {
  const [derivaciones, setDerivaciones] = useState<Derivacion[] | null>(null);
  const [creando, setCreando] = useState(false);

  const cargar = () =>
    fetch(`/api/derivaciones?paciente=${pacienteId}`)
      .then(async (r) => {
        const d = await r.json().catch(() => ({}));
        if (!r.ok) throw new Error(d.error || "No se pudieron cargar las derivaciones.");
        setDerivaciones(d.derivaciones);
      })
      .catch((e: Error) => {
        avisoError(e.message);
        setDerivaciones([]);
      });

  useEffect(() => {
    cargar();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pacienteId]);

  const actualizada = (d: Derivacion) => setDerivaciones((lista) => lista?.map((x) => (x.id === d.id ? d : x)) ?? null);

  return (
    <section id="derivaciones" className="scroll-mt-24 rounded-2xl border border-borde bg-card p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-xl font-semibold text-dorado">
            {numero}. Derivaciones a otros profesionales
          </h2>
          <p className="mt-1 text-sm text-tenue">
            Cuando el problema lo requiere (Ley 461, art. 11 b): Neurología, Psiquiatría, Clínica médica… Generás la carta y
            seguís la respuesta. No se piden estudios: se sugiere una evaluación.
          </p>
        </div>
        {!creando && (
          <Button variant="outline" className="border-dorado text-dorado hover:bg-primary hover:text-primary-foreground" onClick={() => setCreando(true)}>
            <Plus className="mr-2 h-4 w-4" />
            Nueva derivación
          </Button>
        )}
      </div>

      <div className="mt-5 space-y-4">
        {creando && (
          <FormularioNueva
            pacienteId={pacienteId}
            onCancelar={() => setCreando(false)}
            onCreada={() => {
              setCreando(false);
              cargar();
            }}
          />
        )}
        {derivaciones === null ? (
          <p className="flex items-center gap-2 text-sm text-tenue">
            <Loader2 className="h-4 w-4 animate-spin" /> Cargando derivaciones…
          </p>
        ) : derivaciones.length === 0 ? (
          !creando && <p className="text-sm text-tenue">Todavía no derivaste a este paciente.</p>
        ) : (
          derivaciones.map((d) => <TarjetaDerivacion key={d.id} derivacion={d} onActualizada={actualizada} />)
        )}
      </div>
    </section>
  );
}

function FormularioNueva({ pacienteId, onCancelar, onCreada }: { pacienteId: string; onCancelar: () => void; onCreada: () => void }) {
  const [form, setForm] = useState(NUEVA_VACIA);
  const [guardando, setGuardando] = useState(false);
  const cambiar = <K extends keyof typeof NUEVA_VACIA>(k: K, v: (typeof NUEVA_VACIA)[K]) => setForm((f) => ({ ...f, [k]: v }));

  const guardar = async () => {
    setGuardando(true);
    try {
      const r = await fetch("/api/derivaciones", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...form, pacienteId }),
      });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) {
        avisoError(d.error || "No se pudo guardar la derivación.");
        return;
      }
      avisoExito("Derivación guardada. Ya podés descargar la carta.");
      onCreada();
    } catch {
      avisoError("Error de conexión. Probá de nuevo.");
    } finally {
      setGuardando(false);
    }
  };

  return (
    <div className="space-y-4 rounded-xl border border-dorado/40 bg-background p-5">
      <p className="font-medium text-foreground">Nueva derivación</p>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="der-especialidad" className="text-texto-2">Especialidad</Label>
          <select
            id="der-especialidad"
            value={form.especialidad}
            onChange={(e) => cambiar("especialidad", e.target.value)}
            className={`h-10 w-full rounded-md border px-3 text-sm ${estiloCampo}`}
          >
            <option value="">Elegí una…</option>
            {ESPECIALIDADES_DERIVACION.map((e) => (
              <option key={e} value={e}>{e === "Otra" ? "Otra (la escribís o la dictás)" : e}</option>
            ))}
          </select>
          {form.especialidad === "Otra" && (
            <div className="space-y-2 pt-1">
              <Label htmlFor="der-especialidad-otra" className="text-texto-2">¿Cuál?</Label>
              <Input
                id="der-especialidad-otra"
                value={form.especialidadOtra}
                maxLength={60}
                placeholder="Ej.: Gastroenterología"
                onChange={(e) => cambiar("especialidadOtra", e.target.value)}
                className={estiloCampo}
              />
              <DictadoVoz
                onTexto={(t) => setForm((f) => ({ ...f, especialidadOtra: f.especialidadOtra ? `${f.especialidadOtra} ${t}` : t }))}
                disabled={guardando}
              />
            </div>
          )}
        </div>
        <div className="space-y-2">
          <Label htmlFor="der-destino" className="text-texto-2">Profesional o institución (opcional)</Label>
          <Input
            id="der-destino"
            value={form.destino}
            placeholder="Ej.: Dr. Pérez – Hospital de Alta Complejidad"
            onChange={(e) => cambiar("destino", e.target.value)}
            className={estiloCampo}
          />
        </div>
      </div>
      <div className="space-y-2">
        <Label htmlFor="der-motivo" className="text-texto-2">Motivo de la derivación</Label>
        <Textarea
          id="der-motivo"
          rows={3}
          value={form.motivo}
          placeholder="Qué observaste y por qué lo derivás. Ej.: pérdidas de memoria y episodios de desorientación que no se explican por el cuadro emocional."
          onChange={(e) => cambiar("motivo", e.target.value)}
          className={estiloCampo}
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor="der-sugerencia" className="text-texto-2">Se sugiere evaluar (opcional)</Label>
        <Textarea
          id="der-sugerencia"
          rows={2}
          value={form.sugerencia}
          placeholder="Ej.: descartar causa orgánica / evaluación neurológica."
          onChange={(e) => cambiar("sugerencia", e.target.value)}
          className={estiloCampo}
        />
      </div>
      <div className="flex flex-wrap gap-x-6 gap-y-3 text-sm text-texto-2">
        <label className="flex items-center gap-2">
          <input type="checkbox" checked={form.urgencia === "prioritaria"} onChange={(e) => cambiar("urgencia", e.target.checked ? "prioritaria" : "normal")} className="h-4 w-4 accent-dorado" />
          Atención prioritaria
        </label>
        <label className="flex items-center gap-2">
          <input type="checkbox" checked={form.visiblePaciente} onChange={(e) => cambiar("visiblePaciente", e.target.checked)} className="h-4 w-4 accent-dorado" />
          El paciente la ve y descarga la carta
        </label>
      </div>
      <label className="flex items-start gap-3 rounded-md border border-borde p-3 text-sm text-texto-2">
        <input type="checkbox" checked={form.acepta} onChange={(e) => cambiar("acepta", e.target.checked)} className="mt-0.5 h-4 w-4 accent-dorado" />
        <span>
          <span className="font-medium text-foreground">El paciente está de acuerdo con la derivación</span>
          <span className="block text-tenue">Lo hablaste con él (o con su representante, si es menor) y aceptó.</span>
        </span>
      </label>
      <div className="flex justify-end gap-2">
        <Button variant="outline" onClick={onCancelar} disabled={guardando}>
          <X className="mr-2 h-4 w-4" /> Cancelar
        </Button>
        <Button onClick={guardar} disabled={guardando || !form.especialidad || (form.especialidad === "Otra" && !form.especialidadOtra.trim()) || !form.motivo.trim() || !form.acepta} className="bg-primary text-primary-foreground hover:bg-opacity-80">
          {guardando ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
          Guardar derivación
        </Button>
      </div>
    </div>
  );
}

function TarjetaDerivacion({ derivacion: d, onActualizada }: { derivacion: Derivacion; onActualizada: (d: Derivacion) => void }) {
  const [estado, setEstado] = useState<EstadoDerivacion>(d.estado);
  const [fechaTurno, setFechaTurno] = useState(d.fechaTurno ?? "");
  const [conclusion, setConclusion] = useState(d.conclusion ?? "");
  const [guardando, setGuardando] = useState(false);
  const [subiendo, setSubiendo] = useState(false);
  const archivo = useRef<HTMLInputElement>(null);
  const cambios = estado !== d.estado || fechaTurno !== (d.fechaTurno ?? "") || conclusion !== (d.conclusion ?? "");

  const guardar = async () => {
    setGuardando(true);
    try {
      const r = await fetch(`/api/derivaciones/${d.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ estado, fechaTurno: fechaTurno || null, conclusion: conclusion || null }),
      });
      const res = await r.json().catch(() => ({}));
      if (!r.ok) {
        avisoError(res.error || "No se pudieron guardar los cambios.");
        return;
      }
      onActualizada(res.derivacion);
      avisoExito("Derivación actualizada.");
    } catch {
      avisoError("Error de conexión. Probá de nuevo.");
    } finally {
      setGuardando(false);
    }
  };

  const subir = async (file: File) => {
    setSubiendo(true);
    try {
      const datos = new FormData();
      datos.append("archivo", file);
      const r = await fetch(`/api/derivaciones/${d.id}/adjuntos`, { method: "POST", body: datos });
      const res = await r.json().catch(() => ({}));
      if (!r.ok) {
        avisoError(res.error || "No se pudo adjuntar el archivo.");
        return;
      }
      onActualizada({ ...d, adjuntos: [...d.adjuntos, res.adjunto] });
    } catch {
      avisoError("Error de conexión. Probá de nuevo.");
    } finally {
      setSubiendo(false);
      if (archivo.current) archivo.current.value = "";
    }
  };

  const borrarAdjunto = async (adjuntoId: string) => {
    if (!confirm("¿Borrar este archivo? No se puede deshacer.")) return;
    const r = await fetch(`/api/derivaciones/${d.id}/adjuntos/${adjuntoId}`, { method: "DELETE" });
    if (!r.ok) {
      avisoError("No se pudo borrar el archivo.");
      return;
    }
    onActualizada({ ...d, adjuntos: d.adjuntos.filter((a) => a.id !== adjuntoId) });
  };

  return (
    <article className="rounded-xl border border-borde bg-background p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <Stethoscope className="mt-0.5 h-5 w-5 shrink-0 text-dorado" />
          <div>
            <p className="font-medium text-foreground">
              {d.especialidad}
              {d.destino ? <span className="font-normal text-suave"> · {d.destino}</span> : null}
            </p>
            <p className="text-sm text-tenue">
              {fechaCorta(d.fechaCreacion)}
              {d.urgencia === "prioritaria" && " · Prioritaria"}
              {!d.visiblePaciente && " · Solo la ves vos"}
            </p>
          </div>
        </div>
        <span className={`rounded-full border px-3 py-0.5 text-xs font-medium ${COLOR_ESTADO[d.estado]}`}>{NOMBRE_ESTADO[d.estado]}</span>
      </div>

      <dl className="mt-4 space-y-2 text-sm">
        <div>
          <dt className="text-xs uppercase tracking-wide text-tenue">Motivo</dt>
          <dd className="whitespace-pre-wrap text-suave">{d.motivo}</dd>
        </div>
        {d.sugerencia && (
          <div>
            <dt className="text-xs uppercase tracking-wide text-tenue">Se sugiere evaluar</dt>
            <dd className="whitespace-pre-wrap text-suave">{d.sugerencia}</dd>
          </div>
        )}
      </dl>

      <Button asChild variant="outline" size="sm" className="mt-4 border-dorado text-dorado hover:bg-primary hover:text-primary-foreground">
        <a href={`/api/derivaciones/${d.id}/pdf`}>
          <Download className="mr-2 h-4 w-4" />
          Descargar carta
        </a>
      </Button>

      <div className="mt-5 grid gap-4 border-t border-borde pt-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor={`estado-${d.id}`} className="text-texto-2">Estado</Label>
          <select
            id={`estado-${d.id}`}
            value={estado}
            onChange={(e) => setEstado(e.target.value as EstadoDerivacion)}
            className={`h-10 w-full rounded-md border px-3 text-sm ${estiloCampo}`}
          >
            {ESTADOS_DERIVACION.map((e) => (
              <option key={e} value={e}>{NOMBRE_ESTADO[e]}</option>
            ))}
          </select>
        </div>
        <div className="space-y-2">
          <Label htmlFor={`turno-${d.id}`} className="text-texto-2">Fecha del turno (si la sabés)</Label>
          <Input id={`turno-${d.id}`} type="date" value={fechaTurno} onChange={(e) => setFechaTurno(e.target.value)} className={estiloCampo} />
        </div>
      </div>
      <div className="mt-4 space-y-2">
        <Label htmlFor={`conclusion-${d.id}`} className="text-texto-2">Respuesta del profesional</Label>
        <Textarea
          id={`conclusion-${d.id}`}
          rows={3}
          value={conclusion}
          placeholder="Qué concluyó el otro profesional y cómo sigue el tratamiento."
          onChange={(e) => setConclusion(e.target.value)}
          className={estiloCampo}
        />
      </div>

      <div className="mt-4 space-y-2">
        <p className="text-xs uppercase tracking-wide text-tenue">Informes y estudios adjuntos</p>
        {d.adjuntos.length === 0 ? (
          <p className="text-sm text-tenue">Sin archivos. Podés adjuntar la respuesta o los resultados (foto o PDF, hasta 10 MB).</p>
        ) : (
          <ul className="space-y-1">
            {d.adjuntos.map((a) => (
              <li key={a.id} className="flex items-center justify-between gap-2 rounded-md border border-borde px-3 py-2 text-sm">
                <a href={`/api/derivaciones/${d.id}/adjuntos/${a.id}`} target="_blank" rel="noopener noreferrer" className="flex min-w-0 items-center gap-2 text-dorado hover:underline">
                  <FileText className="h-4 w-4 shrink-0" />
                  <span className="truncate">{a.nombre}</span>
                </a>
                <button type="button" onClick={() => borrarAdjunto(a.id)} className="text-tenue hover:text-peligro" aria-label={`Borrar ${a.nombre}`}>
                  <Trash2 className="h-4 w-4" />
                </button>
              </li>
            ))}
          </ul>
        )}
        <input
          ref={archivo}
          type="file"
          accept="image/jpeg,image/png,application/pdf"
          className="hidden"
          onChange={(e) => e.target.files?.[0] && subir(e.target.files[0])}
        />
      </div>

      <div className="mt-4 flex flex-wrap justify-end gap-2">
        <Button variant="outline" size="sm" onClick={() => archivo.current?.click()} disabled={subiendo}>
          {subiendo ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Paperclip className="mr-2 h-4 w-4" />}
          Adjuntar archivo
        </Button>
        <Button size="sm" onClick={guardar} disabled={!cambios || guardando} className="bg-primary text-primary-foreground hover:bg-opacity-80">
          {guardando ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
          Guardar seguimiento
        </Button>
      </div>
    </article>
  );
}
