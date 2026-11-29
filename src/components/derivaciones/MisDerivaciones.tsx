// src/components/derivaciones/MisDerivaciones.tsx
// Pestaña «Derivaciones» de Mis seguimientos: a qué especialidad derivaron al paciente, el estado y la carta
// para llevar al turno. No ve el motivo clínico en la pantalla (va en la carta, que es para el otro profesional).
"use client";

import { Download, Stethoscope } from "lucide-react";
import { Button } from "@/components/ui/button";
import { NOMBRE_ESTADO, type EstadoDerivacion } from "@/lib/derivaciones/constantes";

export interface DerivacionPaciente {
  id: string;
  especialidad: string;
  destino: string | null;
  urgencia: "normal" | "prioritaria";
  estado: EstadoDerivacion;
  fechaTurno: string | null;
  fechaCreacion: string;
  psicologo: string;
}

const fecha = (iso: string) =>
  new Intl.DateTimeFormat("es-AR", { day: "2-digit", month: "2-digit", year: "numeric", timeZone: "America/Argentina/Buenos_Aires" }).format(new Date(iso));

export default function MisDerivaciones({ derivaciones }: { derivaciones: DerivacionPaciente[] }) {
  if (derivaciones.length === 0) {
    return (
      <div className="rounded-2xl p-8 text-center" style={{ backgroundColor: "var(--card)" }}>
        <Stethoscope className="mx-auto mb-4 h-12 w-12 text-dorado" />
        <p className="text-suave">
          No tenés derivaciones. Si tu psicólogo/a te sugiere consultar con otro profesional, te va a llegar un aviso y la
          carta va a estar acá.
        </p>
      </div>
    );
  }

  return (
    <section className="rounded-2xl border border-borde p-5" style={{ backgroundColor: "var(--card)" }}>
      <p className="text-sm text-suave">Tu psicólogo/a te sugirió consultar con otro profesional. Descargá la carta y llevala al turno.</p>
      <ul className="mt-4 space-y-3">
        {derivaciones.map((d) => (
          <li key={d.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-borde bg-background p-4">
            <div>
              <p className="font-medium text-foreground">
                {d.especialidad}
                {d.destino ? <span className="font-normal text-suave"> · {d.destino}</span> : null}
              </p>
              <p className="text-sm text-tenue">
                {NOMBRE_ESTADO[d.estado]}
                {d.fechaTurno ? ` · turno el ${d.fechaTurno.split("-").reverse().join("/")}` : ""}
                {d.urgencia === "prioritaria" ? " · Prioritaria" : ""} · {d.psicologo}, {fecha(d.fechaCreacion)}
              </p>
            </div>
            <Button asChild size="sm" variant="outline" className="border-dorado text-dorado hover:bg-primary hover:text-primary-foreground">
              <a href={`/api/derivaciones/${d.id}/pdf`}>
                <Download className="mr-2 h-4 w-4" />
                Descargar carta
              </a>
            </Button>
          </li>
        ))}
      </ul>
    </section>
  );
}
