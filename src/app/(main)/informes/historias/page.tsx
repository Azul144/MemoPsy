// src/app/(main)/informes/historias/page.tsx
// Historias clínicas: los pacientes del psicólogo y el estado de su historia.
"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { AlertCircle, BookOpen, Download, FileSignature, Loader2, Search } from "lucide-react";
import EncabezadoPagina from "@/components/sistema/EncabezadoPagina";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

interface PacienteDeHistoria {
  pacienteId: string;
  nombre: string;
  apellido: string;
  dni: string;
  obraSocial: string | null;
  historiaId: string | null;
  fechaActualizacion: string | null;
  cerrada: boolean;
}

const fechaCorta = (iso: string) =>
  new Intl.DateTimeFormat("es-AR", { day: "2-digit", month: "2-digit", year: "numeric", timeZone: "America/Argentina/Buenos_Aires" }).format(new Date(iso));

type Estado = "todas" | "curso" | "cerrada" | "sin";
const estadoDe = (p: PacienteDeHistoria): Exclude<Estado, "todas"> => (!p.historiaId ? "sin" : p.cerrada ? "cerrada" : "curso");
const PESTANAS: { valor: Estado; texto: string }[] = [
  { valor: "todas", texto: "Todas" },
  { valor: "curso", texto: "En curso" },
  { valor: "cerrada", texto: "Cerradas" },
  { valor: "sin", texto: "Sin abrir" },
];
const iniciales = (p: PacienteDeHistoria) => `${p.nombre.charAt(0)}${p.apellido.charAt(0)}`.toUpperCase();

function EstadoHistoria({ p }: { p: PacienteDeHistoria }) {
  if (!p.historiaId) return <Badge className="bg-superficie/40 text-suave hover:bg-superficie/40">Sin abrir</Badge>;
  if (p.cerrada) return <Badge className="bg-sky-500/20 text-info hover:bg-sky-500/20">Cerrada</Badge>;
  return <Badge className="bg-emerald-500/20 text-exito hover:bg-emerald-500/20">En curso</Badge>;
}

export default function HistoriasClinicasPage() {
  const [pacientes, setPacientes] = useState<PacienteDeHistoria[] | null>(null);
  const [error, setError] = useState("");
  const [filtro, setFiltro] = useState("");
  const [estado, setEstado] = useState<Estado>("todas");

  useEffect(() => {
    fetch("/api/historias-clinicas")
      .then(async (r) => {
        const datos = await r.json().catch(() => null);
        if (!r.ok) throw new Error(datos?.message || datos?.error || "No se pudo cargar la lista.");
        setPacientes(datos);
      })
      .catch((e: Error) => setError(e.message));
  }, []);

  const filtrados = useMemo(() => {
    const t = filtro.trim().toLowerCase();
    return (pacientes ?? []).filter(
      (p) => (estado === "todas" || estadoDe(p) === estado) && (!t || `${p.nombre} ${p.apellido} ${p.dni}`.toLowerCase().includes(t)),
    );
  }, [pacientes, filtro, estado]);

  const cuantos = (e: Estado) => (pacientes ?? []).filter((p) => e === "todas" || estadoDe(p) === e).length;

  return (
    <div className="min-h-screen">
      <main className="mx-auto w-full max-w-6xl px-6 py-10">
        <EncabezadoPagina
          titulo="Historias clínicas"
          descripcion="La historia clínica de cada paciente: admisión, evolución con tus notas en orden de fecha y cierre. Se descarga en PDF foliado."
          volverA="/informes"
          textoVolver="Volver a Informes"
        />

        {error && (
          <div className="mb-6 flex items-center gap-2 rounded-md border border-red-400/40 bg-red-500/10 p-3 text-peligro">
            <AlertCircle className="h-5 w-5 shrink-0" />
            {error}
          </div>
        )}

        {pacientes === null && !error && (
          <div className="flex items-center justify-center gap-3 py-16 text-suave">
            <Loader2 className="h-6 w-6 animate-spin text-dorado" />
            Cargando pacientes...
          </div>
        )}

        {pacientes && (
          <section className="rounded-2xl border border-borde bg-card p-6">
            <div className="mb-5">
              <h2 className="text-lg font-semibold text-dorado">Tus pacientes</h2>
              <p className="text-sm text-tenue">Abrí la historia de cada uno o descargala en PDF.</p>
            </div>

            {/* Buscador y estado, en el mismo recuadro que los filtros de las notas */}
            <div className="mb-5 flex flex-col gap-3 rounded-xl border border-borde bg-background/40 p-4 md:flex-row md:items-center md:justify-between">
              <div className="relative w-full md:max-w-sm">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-tenue" />
                <Input
                  aria-label="Buscar paciente"
                  value={filtro}
                  onChange={(e) => setFiltro(e.target.value)}
                  placeholder="Nombre o DNI"
                  className="border-borde-fuerte bg-background pl-9 text-foreground"
                />
              </div>
              <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filtrar por estado">
                {PESTANAS.map((t) => (
                  <button
                    key={t.valor}
                    type="button"
                    onClick={() => setEstado(t.valor)}
                    aria-pressed={estado === t.valor}
                    className={`rounded-full px-3 py-1.5 text-sm transition-colors ${
                      estado === t.valor ? "bg-primary text-primary-foreground" : "text-suave hover:bg-superficie hover:text-foreground"
                    }`}
                  >
                    {t.texto} <span className="ml-0.5 opacity-70">{cuantos(t.valor)}</span>
                  </button>
                ))}
              </div>
            </div>

            {filtrados.length === 0 ? (
              <p className="py-8 text-center text-sm text-tenue">
                {pacientes.length === 0
                  ? "Todavía no tenés pacientes con turnos o notas. Su historia se puede abrir cuando tengan al menos uno."
                  : "Ningún paciente coincide con el filtro."}
              </p>
            ) : (
              <ul className="space-y-2">
                {filtrados.map((p) => (
                  <li
                    key={p.pacienteId}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-borde bg-background/40 px-4 py-3 transition-colors hover:border-borde-fuerte"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-dorado/15 text-sm font-semibold text-dorado" aria-hidden>
                        {iniciales(p)}
                      </span>
                      <div className="min-w-0">
                        <p className="font-medium text-foreground">
                          {p.apellido}, {p.nombre}
                        </p>
                        <p className="text-sm text-tenue">
                          DNI {p.dni}
                          {p.obraSocial ? ` · ${p.obraSocial}` : ""}
                          {p.fechaActualizacion ? ` · actualizada el ${fechaCorta(p.fechaActualizacion)}` : ""}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <EstadoHistoria p={p} />
                      {p.historiaId && (
                        <Button asChild size="sm" variant="outline" className="border-borde-fuerte text-texto-2 hover:bg-superficie hover:text-foreground">
                          <a href={`/api/historias-clinicas/${p.pacienteId}/pdf`} title="Descargar en PDF" aria-label={`Descargar la historia de ${p.nombre} ${p.apellido} en PDF`}>
                            <Download className="h-4 w-4" />
                          </a>
                        </Button>
                      )}
                      <Button asChild size="sm" className="bg-primary text-primary-foreground hover:bg-opacity-80">
                        <Link href={`/informes/historias/${p.pacienteId}`}>
                          {p.historiaId ? <BookOpen className="mr-2 h-4 w-4" /> : <FileSignature className="mr-2 h-4 w-4" />}
                          {p.historiaId ? "Abrir" : "Completar"}
                        </Link>
                      </Button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        )}
      </main>
    </div>
  );
}
