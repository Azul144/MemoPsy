// src/components/tests/SeccionTests.tsx
// Tests aplicados al paciente. El psicólogo elige el test de la lista (con el nombre completo y qué evalúa)
// o «Otro», que escribe o dicta; carga la fecha, el resultado de cada área (%, puntos, percentil...) y su
// interpretación. MemoPsy no corrige ni calcula nada. Si el mismo test se tomó antes, muestra el valor anterior
// de cada área para ver cómo cambió. Lo ve solo el psicólogo tratante.
// Se usa en la carpeta del paciente (pestaña «Tests») y en la historia clínica (apartado 6).
"use client";

import { type FormEvent, useEffect, useMemo, useState } from "react";
import { ClipboardList, Loader2, Pencil, Plus, Save, Trash2, X } from "lucide-react";
import DictadoVoz from "@/components/sistema/DictadoVoz";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { avisoError, avisoExito } from "@/lib/avisos";
import {
  CATALOGO_TESTS,
  CODIGO_OTRO,
  NOMBRE_UNIDAD,
  UNIDADES,
  nombreCompleto,
  testDelCatalogo,
  valorConUnidad,
  type ResultadoTest,
  type TestAplicado,
  type Unidad,
} from "@/lib/tests/catalogo";

const estiloCampo = "bg-background text-foreground border-borde-fuerte focus:border-dorado";
const hoy = () => new Date().toLocaleDateString("en-CA", { timeZone: "America/Argentina/Buenos_Aires" });
const fechaDia = (f: string) => f.slice(0, 10).split("-").reverse().join("/");
const sumarDictado = (actual: string, texto: string) => (actual ? `${actual}${/\s$/.test(actual) ? "" : " "}${texto}` : texto);

// El mismo test: mismo código y, si es «Otro», mismo nombre
const mismoTest = (a: TestAplicado, b: TestAplicado) =>
  a.codigo === b.codigo && (a.codigo !== CODIGO_OTRO || a.nombre.trim().toLowerCase() === b.nombre.trim().toLowerCase());

interface Formulario {
  codigo: string;
  nombre: string;
  evalua: string;
  fecha: string;
  resultados: ResultadoTest[];
  interpretacion: string;
}

const VACIO: Formulario = { codigo: "", nombre: "", evalua: "", fecha: "", resultados: [], interpretacion: "" };

const areasDe = (codigo: string): ResultadoTest[] => {
  const t = testDelCatalogo(codigo);
  return (t?.areas ?? []).map((area) => ({ area, valor: "", unidad: t!.unidad }));
};

const formularioDe = (t: TestAplicado): Formulario => ({
  codigo: t.codigo,
  nombre: t.codigo === CODIGO_OTRO ? t.nombre : "",
  evalua: t.codigo === CODIGO_OTRO ? t.evalua ?? "" : "",
  fecha: t.fecha,
  resultados: t.resultados.length ? t.resultados : areasDe(t.codigo),
  interpretacion: t.interpretacion ?? "",
});

export default function SeccionTests({ pacienteId, numero }: { pacienteId: string; numero?: number }) {
  const [tests, setTests] = useState<TestAplicado[] | null>(null);
  // null = nada abierto; "nuevo" = cargando uno; un id = editando ese
  const [abierto, setAbierto] = useState<string | null>(null);

  const cargar = () =>
    fetch(`/api/tests?paciente=${pacienteId}`)
      .then(async (r) => {
        const d = await r.json().catch(() => ({}));
        if (!r.ok) throw new Error(d.error || "No se pudieron cargar los tests.");
        setTests(d.tests);
      })
      .catch((e: Error) => {
        avisoError(e.message);
        setTests([]);
      });

  useEffect(() => {
    cargar();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pacienteId]);

  const borrar = async (t: TestAplicado) => {
    if (!confirm(`¿Borrar «${t.nombre}» del ${fechaDia(t.fecha)}? No se puede deshacer.`)) return;
    const r = await fetch(`/api/tests/${t.id}`, { method: "DELETE" });
    if (!r.ok) {
      avisoError("No se pudo borrar el test.");
      return;
    }
    avisoExito("Test borrado.");
    cargar();
  };

  const guardado = () => {
    setAbierto(null);
    cargar();
  };

  return (
    <section id="tests" className="scroll-mt-24 rounded-2xl border border-borde bg-card p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-xl font-semibold text-dorado">
            {numero ? `${numero}. ` : ""}Tests aplicados
          </h2>
          <p className="mt-1 text-sm text-tenue">
            Elegí el test, la fecha y poné el resultado de cada área. MemoPsy no corrige ni calcula: guarda lo que cargás vos. Solo lo ves vos.
          </p>
        </div>
        {abierto !== "nuevo" && (
          <Button variant="outline" className="border-dorado text-dorado hover:bg-primary hover:text-primary-foreground" onClick={() => setAbierto("nuevo")}>
            <Plus className="mr-2 h-4 w-4" />
            Cargar test
          </Button>
        )}
      </div>

      <div className="mt-5 space-y-4">
        {abierto === "nuevo" && <FormularioTest pacienteId={pacienteId} onCancelar={() => setAbierto(null)} onGuardado={guardado} />}
        {tests === null ? (
          <p className="flex items-center gap-2 text-sm text-tenue">
            <Loader2 className="h-4 w-4 animate-spin" /> Cargando tests…
          </p>
        ) : tests.length === 0 ? (
          abierto !== "nuevo" && <p className="text-sm text-tenue">Todavía no cargaste ningún test de este paciente.</p>
        ) : (
          tests.map((t) =>
            abierto === t.id ? (
              <FormularioTest key={t.id} pacienteId={pacienteId} test={t} onCancelar={() => setAbierto(null)} onGuardado={guardado} />
            ) : (
              <TarjetaTest
                key={t.id}
                test={t}
                // La vez anterior que se tomó el mismo test (la lista viene de la más nueva a la más vieja)
                anterior={tests.slice(tests.indexOf(t) + 1).find((x) => mismoTest(x, t)) ?? null}
                onEditar={() => setAbierto(t.id)}
                onBorrar={() => borrar(t)}
              />
            ),
          )
        )}
      </div>
    </section>
  );
}

function FormularioTest({
  pacienteId,
  test,
  onCancelar,
  onGuardado,
}: {
  pacienteId: string;
  test?: TestAplicado;
  onCancelar: () => void;
  onGuardado: () => void;
}) {
  const [form, setForm] = useState<Formulario>(() => (test ? formularioDe(test) : { ...VACIO, fecha: hoy() }));
  const [guardando, setGuardando] = useState(false);
  const cambiar = <K extends keyof Formulario>(k: K, v: Formulario[K]) => setForm((f) => ({ ...f, [k]: v }));
  const delCatalogo = testDelCatalogo(form.codigo);
  const esOtro = form.codigo === CODIGO_OTRO;

  // Al elegir otro test se proponen sus áreas, salvo que ya se hayan cargado valores
  const elegirTest = (codigo: string) =>
    setForm((f) => ({
      ...f,
      codigo,
      resultados: f.resultados.some((r) => r.valor.trim()) ? f.resultados : codigo === CODIGO_OTRO ? [{ area: "", valor: "", unidad: "%" }] : areasDe(codigo),
    }));

  const cambiarResultado = (i: number, cambio: Partial<ResultadoTest>) =>
    setForm((f) => ({ ...f, resultados: f.resultados.map((r, j) => (j === i ? { ...r, ...cambio } : r)) }));
  const agregarArea = () =>
    setForm((f) => ({ ...f, resultados: [...f.resultados, { area: "", valor: "", unidad: f.resultados.at(-1)?.unidad ?? delCatalogo?.unidad ?? "%" }] }));
  const quitarArea = (i: number) => setForm((f) => ({ ...f, resultados: f.resultados.filter((_, j) => j !== i) }));

  const guardar = async (e: FormEvent) => {
    e.preventDefault();
    setGuardando(true);
    try {
      const r = await fetch(test ? `/api/tests/${test.id}` : "/api/tests", {
        method: test ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...form, pacienteId }),
      });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) {
        avisoError(d.error || "No se pudo guardar el test.");
        return;
      }
      avisoExito(test ? "Cambios guardados." : "Test guardado.");
      onGuardado();
    } catch {
      avisoError("Error de conexión. Probá de nuevo.");
    } finally {
      setGuardando(false);
    }
  };

  return (
    <form onSubmit={guardar} className="space-y-5 rounded-xl border border-dorado/40 bg-background p-5">
      <p className="font-medium text-foreground">{test ? "Corregir test" : "Cargar test"}</p>

      <div className="grid gap-4 sm:grid-cols-[1fr_12rem]">
        <div className="space-y-2">
          <Label htmlFor="test-codigo" className="text-texto-2">¿Qué test le tomaste?</Label>
          <select
            id="test-codigo"
            value={form.codigo}
            required
            onChange={(e) => elegirTest(e.target.value)}
            className={`h-10 w-full rounded-md border px-3 text-sm ${estiloCampo}`}
          >
            <option value="" disabled>Elegí un test…</option>
            {CATALOGO_TESTS.map((g) => (
              <optgroup key={g.grupo} label={g.grupo}>
                {g.tests.map((t) => (
                  <option key={t.codigo} value={t.codigo}>{nombreCompleto(t)}</option>
                ))}
              </optgroup>
            ))}
            <optgroup label="¿No está en la lista?">
              <option value={CODIGO_OTRO}>Otro test (lo escribís o lo dictás)</option>
            </optgroup>
          </select>
          {delCatalogo && (
            <p className="text-sm text-suave">
              <span className="text-tenue">Qué evalúa: </span>
              {delCatalogo.evalua}
            </p>
          )}
        </div>
        <div className="space-y-2">
          <Label htmlFor="test-fecha" className="text-texto-2">Fecha en que lo tomaste</Label>
          <Input id="test-fecha" type="date" required max={hoy()} value={form.fecha} onChange={(e) => cambiar("fecha", e.target.value)} className={estiloCampo} />
        </div>
      </div>

      {esOtro && (
        <div className="space-y-4 rounded-md border border-borde p-4">
          <div className="space-y-2">
            <Label htmlFor="test-nombre" className="text-texto-2">Nombre del test</Label>
            <Input
              id="test-nombre"
              value={form.nombre}
              maxLength={200}
              required
              placeholder="Ej.: Cuestionario de Esquemas de Young"
              onChange={(e) => cambiar("nombre", e.target.value)}
              className={estiloCampo}
            />
            <DictadoVoz onTexto={(t) => setForm((f) => ({ ...f, nombre: sumarDictado(f.nombre, t) }))} disabled={guardando} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="test-evalua" className="text-texto-2">Qué evalúa (opcional)</Label>
            <Textarea
              id="test-evalua"
              rows={2}
              value={form.evalua}
              placeholder="Ej.: esquemas tempranos desadaptativos."
              onChange={(e) => cambiar("evalua", e.target.value)}
              className={estiloCampo}
            />
            <DictadoVoz onTexto={(t) => setForm((f) => ({ ...f, evalua: sumarDictado(f.evalua, t) }))} disabled={guardando} />
          </div>
        </div>
      )}

      {form.codigo && (
        <div className="space-y-3">
          <div>
            <p className="text-sm font-medium text-texto-2">Resultados</p>
            <p className="text-sm text-tenue">
              {delCatalogo && delCatalogo.areas.length === 0
                ? "Este test no trae áreas fijas: agregá las que quieras informar, o dejalo vacío y escribí la interpretación."
                : "Poné el valor de cada área y en qué está (%, puntos, percentil…). Las que dejes vacías no se guardan."}
            </p>
          </div>
          {form.resultados.length > 0 && (
            <ul className="space-y-2">
              {form.resultados.map((r, i) => (
                <li key={i} className="grid grid-cols-[1fr_5.5rem_7.5rem_auto] items-center gap-2">
                  <Input
                    aria-label="Área o escala"
                    value={r.area}
                    maxLength={120}
                    placeholder="Área o escala"
                    onChange={(e) => cambiarResultado(i, { area: e.target.value })}
                    className={estiloCampo}
                  />
                  <Input
                    aria-label={`Valor de ${r.area || "el área"}`}
                    value={r.valor}
                    inputMode="decimal"
                    maxLength={20}
                    placeholder="Valor"
                    onChange={(e) => cambiarResultado(i, { valor: e.target.value })}
                    className={`${estiloCampo} text-right`}
                  />
                  <select
                    aria-label={`Unidad de ${r.area || "el área"}`}
                    value={r.unidad}
                    onChange={(e) => cambiarResultado(i, { unidad: e.target.value as Unidad })}
                    className={`h-10 w-full rounded-md border px-2 text-sm ${estiloCampo}`}
                  >
                    {UNIDADES.map((u) => (
                      <option key={u} value={u}>{NOMBRE_UNIDAD[u]}</option>
                    ))}
                  </select>
                  <button type="button" onClick={() => quitarArea(i)} className="p-1 text-tenue hover:text-peligro" aria-label={`Quitar ${r.area || "esta área"}`}>
                    <X className="h-4 w-4" />
                  </button>
                </li>
              ))}
            </ul>
          )}
          <Button type="button" variant="outline" size="sm" onClick={agregarArea}>
            <Plus className="mr-2 h-4 w-4" />
            Agregar área
          </Button>
        </div>
      )}

      {form.codigo && (
        <div className="space-y-2">
          <Label htmlFor="test-interpretacion" className="text-texto-2">Interpretación (opcional)</Label>
          <Textarea
            id="test-interpretacion"
            rows={3}
            value={form.interpretacion}
            placeholder="Qué muestran los resultados y qué tenés en cuenta para el tratamiento."
            onChange={(e) => cambiar("interpretacion", e.target.value)}
            className={estiloCampo}
          />
          <DictadoVoz onTexto={(t) => setForm((f) => ({ ...f, interpretacion: sumarDictado(f.interpretacion, t) }))} disabled={guardando} />
        </div>
      )}

      <div className="flex justify-end gap-2">
        <Button type="button" variant="outline" onClick={onCancelar} disabled={guardando}>
          <X className="mr-2 h-4 w-4" /> Cancelar
        </Button>
        <Button type="submit" disabled={guardando || !form.codigo || (esOtro && !form.nombre.trim())} className="bg-primary text-primary-foreground hover:bg-opacity-80">
          {guardando ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
          {test ? "Guardar cambios" : "Guardar test"}
        </Button>
      </div>
    </form>
  );
}

function TarjetaTest({
  test: t,
  anterior,
  onEditar,
  onBorrar,
}: {
  test: TestAplicado;
  anterior: TestAplicado | null;
  onEditar: () => void;
  onBorrar: () => void;
}) {
  // Valor de cada área la vez anterior, para comparar
  const antes = useMemo(() => {
    const mapa = new Map<string, ResultadoTest>();
    for (const r of anterior?.resultados ?? []) mapa.set(r.area.trim().toLowerCase(), r);
    return mapa;
  }, [anterior]);

  return (
    <article className="rounded-xl border border-borde bg-background p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <ClipboardList className="mt-0.5 h-5 w-5 shrink-0 text-dorado" />
          <div>
            <p className="font-medium text-foreground">{t.nombre}</p>
            <p className="text-sm text-tenue">Tomado el {fechaDia(t.fecha)}</p>
            {t.evalua && <p className="mt-1 text-sm text-suave">{t.evalua}</p>}
          </div>
        </div>
        <div className="flex gap-1">
          <Button variant="ghost" size="sm" onClick={onEditar} className="text-suave">
            <Pencil className="mr-1 h-4 w-4" /> Corregir
          </Button>
          <Button variant="ghost" size="sm" onClick={onBorrar} className="text-tenue hover:text-peligro" aria-label={`Borrar ${t.nombre}`}>
            <Trash2 className="h-4 w-4" />
          </Button>
        </div>
      </div>

      {t.resultados.length > 0 && (
        <ul className="mt-4 space-y-2.5">
          {t.resultados.map((r, i) => {
            const previo = antes.get(r.area.trim().toLowerCase());
            const porcentaje = r.unidad === "%" ? Math.min(100, Math.max(0, Number(r.valor.replace(",", ".")) || 0)) : null;
            return (
              <li key={i} className="text-sm">
                <div className="flex flex-wrap items-baseline justify-between gap-x-3">
                  <span className="text-texto-2">{r.area}</span>
                  <span className="font-medium tabular-nums text-foreground">
                    {valorConUnidad(r)}
                    {previo && anterior && (
                      <span className="ml-2 font-normal text-tenue">
                        (antes {valorConUnidad(previo)}, {fechaDia(anterior.fecha)})
                      </span>
                    )}
                  </span>
                </div>
                {porcentaje !== null && (
                  <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-borde/60" aria-hidden>
                    <div className="h-full rounded-full bg-dorado" style={{ width: `${porcentaje}%` }} />
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}

      {t.interpretacion && (
        <div className="mt-4">
          <p className="text-xs uppercase tracking-wide text-tenue">Interpretación</p>
          <p className="whitespace-pre-wrap text-sm text-suave">{t.interpretacion}</p>
        </div>
      )}
    </article>
  );
}
