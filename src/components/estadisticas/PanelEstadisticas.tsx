// src/components/estadisticas/PanelEstadisticas.tsx
// «Tu consultorio en números»: panel privado del psicólogo en su inicio, debajo de los módulos.
// Solo sus propios datos, sin rankings ni comparaciones con otros colegas.
// Barras de un solo tono (es magnitud, no categorías), con el valor escrito al lado y detalle al pasar el mouse.
"use client";

import { useEffect, useState } from "react";
import { BarChart3, CalendarCheck, ClipboardCheck, Loader2, Stethoscope, UserPlus, Users } from "lucide-react";
import { cn } from "@/lib/utils";
import type { EstadisticasPsicologo, Periodo } from "@/lib/estadisticas/psicologo";

const MINIMO_PARA_GRAFICO = 5;

function Indicador({ icono: Icono, valor, rotulo, detalle = [] }: { icono: typeof Users; valor: string | number; rotulo: string; detalle?: string[] }) {
  return (
    <div className="rounded-2xl border border-foreground/10 bg-background/60 p-4">
      <Icono className="h-4 w-4 text-dorado" aria-hidden="true" />
      <p className="mt-2 text-3xl font-semibold tabular-nums text-foreground">{valor}</p>
      <p className="text-sm text-crema/70">{rotulo}</p>
      {detalle.map((linea) => (
        <p key={linea} className="mt-0.5 text-xs text-tenue">{linea}</p>
      ))}
    </div>
  );
}

// Barra horizontal: el largo es la proporción; el número va escrito afuera, en color de texto
function Barra({ rotulo, porcentaje, detalle }: { rotulo: string; porcentaje: number; detalle: string }) {
  const [encima, setEncima] = useState(false);
  return (
    <li
      className="relative"
      onMouseEnter={() => setEncima(true)}
      onMouseLeave={() => setEncima(false)}
      onFocus={() => setEncima(true)}
      onBlur={() => setEncima(false)}
      tabIndex={0}
      aria-label={`${rotulo}: ${detalle}`}
    >
      <div className="flex items-baseline justify-between gap-3 text-sm">
        <span className="text-crema/85">{rotulo}</span>
        <span className="tabular-nums text-crema/70">{porcentaje} %</span>
      </div>
      <div className="mt-1.5 h-2 rounded-full bg-foreground/10">
        <div className="h-2 rounded-full bg-dorado transition-[width] duration-500" style={{ width: `${Math.max(porcentaje, 2)}%` }} />
      </div>
      {encima && (
        <span role="tooltip" className="absolute right-0 -top-8 z-10 whitespace-nowrap rounded-md border border-foreground/15 bg-card px-2 py-1 text-xs text-foreground shadow-lg">
          {detalle}
        </span>
      )}
    </li>
  );
}

export default function PanelEstadisticas() {
  const [periodo, setPeriodo] = useState<Periodo>("anio");
  const [datos, setDatos] = useState<EstadisticasPsicologo | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    setDatos(null);
    setError(false);
    fetch(`/api/estadisticas?periodo=${periodo}`)
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then(setDatos)
      .catch(() => setError(true));
  }, [periodo]);

  const pendientes = datos?.derivaciones.porEstado.find((e) => e.estado === "Pendiente")?.cantidad ?? 0;
  const act = datos?.actividades;
  const pct = (v: number) => (act && act.total ? Math.round((v / act.total) * 100) : 0);

  return (
    <section aria-labelledby="titulo-estadisticas" className="entrar mt-4 rounded-3xl border border-foreground/10 bg-card p-6" style={{ animationDelay: "0.55s" }}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-primary/15">
            <BarChart3 className="h-5 w-5 text-dorado" aria-hidden="true" />
          </span>
          <div>
            <h2 id="titulo-estadisticas" className="text-xl font-semibold">Tu consultorio en números</h2>
            <p className="text-sm text-crema/60">Solo lo ves vos.</p>
          </div>
        </div>
        <div role="group" aria-label="Período" className="flex rounded-full border border-foreground/15 p-1 text-sm">
          {([
            ["anio", "Último año"],
            ["mes", "Último mes"],
          ] as const).map(([clave, texto]) => (
            <button
              key={clave}
              type="button"
              aria-pressed={periodo === clave}
              onClick={() => setPeriodo(clave)}
              className={cn("rounded-full px-3 py-1 transition-colors", periodo === clave ? "bg-primary text-primary-foreground" : "text-crema/70 hover:text-foreground")}
            >
              {texto}
            </button>
          ))}
        </div>
      </div>

      {error ? (
        <p className="mt-6 text-sm text-crema/60">No se pudieron cargar tus estadísticas. Probá recargar la página.</p>
      ) : !datos ? (
        <p className="mt-6 flex items-center gap-2 text-sm text-crema/60">
          <Loader2 className="h-4 w-4 animate-spin" /> Calculando…
        </p>
      ) : (
        <>
          <div className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Indicador icono={Users} valor={datos.pacientesAtendidos} rotulo="Pacientes atendidos" />
            <Indicador icono={UserPlus} valor={datos.admisiones} rotulo="Admisiones nuevas" />
            <Indicador
              icono={CalendarCheck}
              valor={datos.sesiones.realizadas}
              rotulo="Sesiones realizadas"
              detalle={
                datos.sesiones.asistencia !== null
                  ? [`${datos.sesiones.asistencia} % de asistencia`, `${datos.sesiones.presenciales} presenciales · ${datos.sesiones.remotas} remotas`]
                  : undefined
              }
            />
            <Indicador
              icono={Stethoscope}
              valor={datos.derivaciones.total}
              rotulo="Derivaciones"
              detalle={datos.derivaciones.total ? [`${pendientes} pendiente${pendientes === 1 ? "" : "s"}`] : undefined}
            />
          </div>

          <div className="mt-6 grid gap-6 md:grid-cols-2">
            <div>
              <h3 className="font-semibold">Motivos de consulta más frecuentes</h3>
              {datos.motivos.visibles ? (
                <>
                  <ul className="mt-4 space-y-4">
                    {datos.motivos.lista.map((m) => (
                      <Barra
                        key={m.motivo}
                        rotulo={m.motivo}
                        porcentaje={m.porcentaje}
                        detalle={`${m.cantidad} paciente${m.cantidad === 1 ? "" : "s"} de ${datos.motivos.total}`}
                      />
                    ))}
                  </ul>
                  <table className="sr-only">
                    <caption>Motivos de consulta más frecuentes</caption>
                    <thead>
                      <tr><th>Motivo</th><th>Pacientes</th><th>Porcentaje</th></tr>
                    </thead>
                    <tbody>
                      {datos.motivos.lista.map((m) => (
                        <tr key={m.motivo}><td>{m.motivo}</td><td>{m.cantidad}</td><td>{m.porcentaje} %</td></tr>
                      ))}
                    </tbody>
                  </table>
                  <p className="mt-3 text-xs text-tenue">
                    Sobre {datos.motivos.total} historias clínicas. Los motivos con menos de 3 pacientes se suman a «Otros».
                    {datos.motivos.sinIndicar > 0 && ` ${datos.motivos.sinIndicar} sin motivo indicado.`}
                  </p>
                </>
              ) : (
                <p className="mt-3 text-sm text-crema/60">
                  Cuando tengas al menos {MINIMO_PARA_GRAFICO} historias clínicas con el motivo principal cargado, acá vas a ver cuáles
                  se repiten más.
                  {datos.motivos.sinIndicar > 0 && ` Tenés ${datos.motivos.sinIndicar} sin motivo indicado.`}
                </p>
              )}
            </div>

            <div>
              <h3 className="flex items-center gap-2 font-semibold">
                <ClipboardCheck className="h-4 w-4 text-dorado" aria-hidden="true" />
                Actividades que dejaste
              </h3>
              {act && act.total > 0 ? (
                <>
                  <ul className="mt-4 space-y-4">
                    <Barra rotulo="Las hicieron" porcentaje={pct(act.hechas)} detalle={`${act.hechas} de ${act.total} actividades`} />
                    <Barra rotulo="No pudieron" porcentaje={pct(act.noPudo)} detalle={`${act.noPudo} de ${act.total} actividades`} />
                    <Barra rotulo="Sin responder" porcentaje={pct(act.sinResponder)} detalle={`${act.sinResponder} de ${act.total} actividades`} />
                  </ul>
                  <p className="mt-3 text-xs text-tenue">{act.total} actividades en tus seguimientos del período.</p>
                </>
              ) : (
                <p className="mt-3 text-sm text-crema/60">Todavía no dejaste actividades en este período.</p>
              )}
              {datos.derivaciones.porEspecialidad.length > 0 && (
                <p className="mt-5 text-sm text-crema/70">
                  <span className="font-semibold text-foreground">Derivaste a: </span>
                  {datos.derivaciones.porEspecialidad.map((e) => `${e.especialidad} (${e.cantidad})`).join(" · ")}
                </p>
              )}
            </div>
          </div>
        </>
      )}
    </section>
  );
}
