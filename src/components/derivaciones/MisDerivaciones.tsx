// src/components/derivaciones/MisDerivaciones.tsx
// Lo que ve el paciente de sus derivaciones: a qué especialidad lo derivaron, el estado y la carta para
// llevar al turno. No ve el motivo clínico en la pantalla (va en la carta, que es para el otro profesional).
// Si no tiene ninguna, no se muestra nada.
"use client";

import { useEffect, useState } from "react";
import { Download, Stethoscope } from "lucide-react";
import { Button } from "@/components/ui/button";
import { NOMBRE_ESTADO, type EstadoDerivacion } from "@/lib/derivaciones/constantes";

interface DerivacionPaciente {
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

export default function MisDerivaciones() {
  const [derivaciones, setDerivaciones] = useState<DerivacionPaciente[]>([]);

  useEffect(() => {
    fetch("/api/derivaciones")
      .then((r) => (r.ok ? r.json() : { derivaciones: [] }))
      .then((d) => setDerivaciones(d.derivaciones ?? []))
      .catch(() => setDerivaciones([]));
  }, []);

  if (derivaciones.length === 0) return null;

  return (
    <section className="mb-6 rounded-2xl border border-borde p-5" style={{ backgroundColor: "var(--card)" }}>
      <h2 className="flex items-center gap-2 text-lg font-semibold text-dorado">
        <Stethoscope className="h-5 w-5" />
        Derivaciones
      </h2>
      <p className="mt-1 text-sm text-suave">
        Tu psicólogo/a te sugirió consultar con otro profesional. Descargá la carta y llevala al turno.
      </p>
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
