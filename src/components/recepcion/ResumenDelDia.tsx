// src/components/recepcion/ResumenDelDia.tsx
// «Mi día» de recepción: pacientes nuevos que se registraron y turnos que se dieron en un día.
// La recepcionista ve lo suyo (en Turnos); el administrador, lo de cada recepcionista (en Auditoría).
// Avisa si un paciente nuevo quedó sin turno, que es lo que más fácil se pasa por alto.
"use client";

import { useCallback, useEffect, useState } from "react";
import { AlertTriangle, CalendarCheck, ChevronLeft, ChevronRight, Loader2, UserPlus } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import type { ResumenRecepcionista } from "@/lib/recepcion/resumen-dia";

const ZONA = "America/Argentina/Buenos_Aires";
const hoy = () => new Intl.DateTimeFormat("en-CA", { timeZone: ZONA }).format(new Date());
const moverDia = (fecha: string, dias: number) => {
  const d = new Date(`${fecha}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + dias);
  return d.toISOString().slice(0, 10);
};
const fechaLarga = (fecha: string) =>
  new Intl.DateTimeFormat("es-AR", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" }).format(new Date(`${fecha}T12:00:00Z`));

const COLOR_ESTADO: Record<string, string> = {
  Confirmada: "border-emerald-500/40 bg-emerald-500/15 text-exito",
  Pendiente: "border-amber-500/40 bg-amber-500/15 text-aviso",
  Cancelada: "border-red-500/40 bg-red-500/10 text-peligro",
  Finalizada: "border-sky-500/40 bg-sky-500/15 text-info",
};

function Bloque({ r, mostrarNombre }: { r: ResumenRecepcionista; mostrarNombre: boolean }) {
  const sinTurno = r.pacientes.filter((p) => !p.proximoTurno).length;
  return (
    <section className="rounded-2xl border border-foreground/10 bg-background p-4 sm:p-5">
      {mostrarNombre && (
        <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2 border-b border-borde/60 pb-3">
          <h3 className="text-lg font-semibold text-foreground">{r.nombre}</h3>
          <span className="text-sm text-tenue">
            {r.pacientes.length} paciente{r.pacientes.length === 1 ? "" : "s"} nuevo{r.pacientes.length === 1 ? "" : "s"} · {r.turnos.length} turno
            {r.turnos.length === 1 ? "" : "s"}
          </span>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        <div>
          <h4 className="mb-2 flex items-center gap-2 font-semibold text-dorado">
            <UserPlus className="h-4 w-4" /> Pacientes nuevos ({r.pacientes.length})
          </h4>
          {r.pacientes.length === 0 ? (
            <p className="text-sm text-tenue">No se registraron pacientes nuevos.</p>
          ) : (
            <ul className="space-y-2">
              {r.pacientes.map((p) => (
                <li key={p.pacienteId} className="rounded-xl border border-borde/60 p-3 text-sm">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-medium text-foreground">{p.nombre}</span>
                    <span className="text-xs text-tenue">{p.hora} h</span>
                  </div>
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {p.proximoTurno ? (
                      <Badge variant="outline" className="border-emerald-500/40 bg-emerald-500/10 text-exito">
                        Turno: {p.proximoTurno}
                      </Badge>
                    ) : (
                      <Badge variant="outline" className="border-amber-500/50 bg-amber-500/15 text-aviso">
                        <AlertTriangle className="mr-1 h-3 w-3" /> Sin turno
                      </Badge>
                    )}
                    <Badge variant="outline" className="border-borde-fuerte text-suave">
                      {p.conCuenta ? "Con acceso a MemoPsy" : "Sin cuenta"}
                    </Badge>
                  </div>
                </li>
              ))}
            </ul>
          )}
          {sinTurno > 0 && (
            <p className="mt-2 text-xs text-aviso">
              {sinTurno === 1 ? "Un paciente nuevo quedó" : `${sinTurno} pacientes nuevos quedaron`} sin turno: se le da desde «Nuevo turno».
            </p>
          )}
        </div>

        <div>
          <h4 className="mb-2 flex items-center gap-2 font-semibold text-dorado">
            <CalendarCheck className="h-4 w-4" /> Turnos dados ({r.turnos.length})
          </h4>
          {r.turnos.length === 0 ? (
            <p className="text-sm text-tenue">No se dieron turnos.</p>
          ) : (
            <ul className="space-y-2">
              {r.turnos.map((t) => (
                <li key={t.sesionId} className={cn("rounded-xl border border-borde/60 p-3 text-sm", t.borrado && "opacity-60")}>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-medium text-foreground">{t.borrado ? "Turno borrado después" : (t.pacientes ?? "Sin paciente")}</span>
                    <span className="text-xs text-tenue">dado a las {t.hora} h</span>
                  </div>
                  {!t.borrado && (
                    <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-suave">
                      <span>
                        {t.inicio}
                        {t.psicologo && ` · con ${t.psicologo}`}
                        {t.modalidad && ` · ${t.modalidad}`}
                      </span>
                      {t.estado && (
                        <Badge variant="outline" className={COLOR_ESTADO[t.estado] ?? "border-borde-fuerte text-suave"}>
                          {t.estado}
                        </Badge>
                      )}
                    </div>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </section>
  );
}

export default function ResumenDelDia({ titulo }: { titulo?: string }) {
  const [fecha, setFecha] = useState(hoy);
  const [datos, setDatos] = useState<{ todas: boolean; recepcionistas: ResumenRecepcionista[] } | null>(null);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState("");

  const cargar = useCallback(async (dia: string) => {
    setCargando(true);
    setError("");
    try {
      const r = await fetch(`/api/recepcion/resumen?fecha=${dia}`);
      const j = await r.json().catch(() => null);
      if (!r.ok) throw new Error(j?.error ?? "No se pudo cargar el resumen.");
      setDatos({ todas: j.todas, recepcionistas: j.recepcionistas });
    } catch (e) {
      setError((e as Error).message);
      setDatos(null);
    } finally {
      setCargando(false);
    }
  }, []);

  useEffect(() => {
    cargar(fecha);
  }, [fecha, cargar]);

  const esHoy = fecha === hoy();
  const lista = datos?.recepcionistas ?? [];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-semibold text-foreground">{titulo ?? (datos?.todas ? "Recepción del día" : "Lo que hiciste")}</h2>
          <p className="text-sm text-suave first-letter:uppercase">
            {esHoy ? "Hoy, " : ""}
            {fechaLarga(fecha)}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button type="button" variant="outline" size="icon" aria-label="Día anterior" onClick={() => setFecha((f) => moverDia(f, -1))}>
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <Input
            type="date"
            value={fecha}
            max={hoy()}
            onChange={(e) => e.target.value && setFecha(e.target.value)}
            className="w-40 border-borde-fuerte bg-background text-foreground"
            aria-label="Día"
          />
          <Button type="button" variant="outline" size="icon" aria-label="Día siguiente" disabled={esHoy} onClick={() => setFecha((f) => moverDia(f, 1))}>
            <ChevronRight className="h-4 w-4" />
          </Button>
          {!esHoy && (
            <Button type="button" variant="link" className="text-dorado" onClick={() => setFecha(hoy())}>
              Hoy
            </Button>
          )}
        </div>
      </div>

      {cargando ? (
        <div className="flex items-center gap-2 py-10 text-suave">
          <Loader2 className="h-4 w-4 animate-spin" /> Cargando...
        </div>
      ) : error ? (
        <p className="rounded-xl border border-red-500/40 bg-red-500/10 p-4 text-sm text-peligro">{error}</p>
      ) : lista.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-borde-fuerte p-6 text-center text-suave">
          {datos?.todas ? "Ese día recepción no registró pacientes ni dio turnos." : "Ese día no registraste pacientes ni diste turnos."}
        </p>
      ) : datos?.todas ? (
        lista.map((r) => <Bloque key={r.usuarioId} r={r} mostrarNombre />)
      ) : (
        lista.map((r) => <Bloque key={r.usuarioId} r={r} mostrarNombre={false} />)
      )}
    </div>
  );
}
