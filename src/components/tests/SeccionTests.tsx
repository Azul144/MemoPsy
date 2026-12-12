// src/components/tests/SeccionTests.tsx
// Tests aplicados al paciente. Se cargan en la nota clínica de la sesión en que se tomaron: el psicólogo elige
// el test de la lista (con el nombre completo y qué evalúa) o «Otro», que escribe o dicta, y pone el resultado
// de cada área (%, puntos, percentil...) y su interpretación. La fecha del test es la de la nota.
// MemoPsy no corrige ni calcula nada. Lo ve solo el psicólogo tratante.
//  - TestsPendientes: en «Registrar nota», los tests que se guardan junto con la nota.
//  - TestsDeNota: en el detalle de la nota, para corregir, borrar o sumar tests.
//  - SeccionTests (por defecto): solo lectura, en la historia clínica (apartado 6) y en la carpeta del paciente.
//    Si el mismo test se tomó antes, muestra el valor anterior de cada área para ver cómo cambió.
"use client";

import Link from "next/link";
import { type Dispatch, type SetStateAction, useEffect, useMemo, useState } from "react";
import { ArrowRight, ClipboardList, FileText, Info, Loader2, Pencil, Plus, Save, Trash2, X } from "lucide-react";
import DictadoVoz from "@/components/sistema/DictadoVoz";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { avisoError, avisoExito } from "@/lib/avisos";
import {
  AYUDA_UNIDAD,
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
const fechaDia = (f: string) => f.slice(0, 10).split("-").reverse().join("/");
const diaDeNota = (f: string) =>
  new Date(f).toLocaleDateString("es-AR", { day: "2-digit", month: "2-digit", year: "numeric", timeZone: "America/Argentina/Buenos_Aires" });
// Unidades distintas de una lista de resultados, en el orden en que aparecen
const unidadesDe = (rs: Pick<ResultadoTest, "unidad">[]) => [...new Set(rs.map((r) => r.unidad))];
const unidadConMayuscula = (u: Unidad) => NOMBRE_UNIDAD[u].charAt(0).toUpperCase() + NOMBRE_UNIDAD[u].slice(1);
const sumarDictado = (actual: string, texto: string) => (actual ? `${actual}${/\s$/.test(actual) ? "" : " "}${texto}` : texto);

// El mismo test: mismo código y, si es «Otro», mismo nombre
const mismoTest = (a: Pick<TestAplicado, "codigo" | "nombre">, b: Pick<TestAplicado, "codigo" | "nombre">) =>
  a.codigo === b.codigo && (a.codigo !== CODIGO_OTRO || a.nombre.trim().toLowerCase() === b.nombre.trim().toLowerCase());

export interface DatosFormularioTest {
  codigo: string;
  nombre: string;
  evalua: string;
  resultados: ResultadoTest[];
  interpretacion: string;
}

const VACIO: DatosFormularioTest = { codigo: "", nombre: "", evalua: "", resultados: [], interpretacion: "" };

const areasDe = (codigo: string): ResultadoTest[] => {
  const t = testDelCatalogo(codigo);
  return (t?.areas ?? []).map((area) => ({ area, valor: "", unidad: t!.unidad }));
};

const formularioDe = (t: TestAplicado): DatosFormularioTest => ({
  codigo: t.codigo,
  nombre: t.codigo === CODIGO_OTRO ? t.nombre : "",
  evalua: t.codigo === CODIGO_OTRO ? t.evalua ?? "" : "",
  resultados: t.resultados.length ? t.resultados : areasDe(t.codigo),
  interpretacion: t.interpretacion ?? "",
});

const completo = (f: DatosFormularioTest) => !!f.codigo && (f.codigo !== CODIGO_OTRO || !!f.nombre.trim());

// Para mostrar un test que todavía no se guardó (en «Registrar nota») con la misma tarjeta
const comoTest = (f: DatosFormularioTest, id: string): TestAplicado => {
  const delCatalogo = f.codigo !== CODIGO_OTRO ? testDelCatalogo(f.codigo) : null;
  return {
    id,
    pacienteId: "",
    codigo: f.codigo,
    nombre: delCatalogo ? nombreCompleto(delCatalogo) : f.nombre.trim() || "Otro test",
    evalua: delCatalogo ? delCatalogo.evalua : f.evalua.trim() || null,
    fecha: "",
    resultados: f.resultados.filter((r) => r.valor.trim()),
    interpretacion: f.interpretacion.trim() || null,
    informeId: null,
    informeTitulo: null,
    fechaCreacion: "",
  };
};

// ---------------------------------------------------------------------------------------------------------
// Historia clínica y carpeta: solo lectura
// ---------------------------------------------------------------------------------------------------------

interface NotaDelPaciente {
  id: string;
  titulo: string;
  fechaCreacion: string;
}

export default function SeccionTests({ pacienteId, numero }: { pacienteId: string; numero?: number }) {
  const [tests, setTests] = useState<TestAplicado[] | null>(null);
  const [notas, setNotas] = useState<NotaDelPaciente[] | null>(null);
  const [notaElegida, setNotaElegida] = useState("");

  useEffect(() => {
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
    // Notas del paciente (de la más nueva a la más vieja), para ir a la de una sesión y cargarle un test
    fetch(`/api/informes?pacienteId=${pacienteId}&limit=100&sortBy=fechaCreacion&sortOrder=DESC`)
      .then((r) => (r.ok ? r.json() : { data: [] }))
      .then((d) => {
        const lista: NotaDelPaciente[] = (d.data ?? []).map((n: NotaDelPaciente) => ({ id: String(n.id), titulo: n.titulo, fechaCreacion: n.fechaCreacion }));
        setNotas(lista);
        setNotaElegida(lista[0]?.id ?? "");
      })
      .catch(() => setNotas([]));
  }, [pacienteId]);

  return (
    <section id="tests" className="scroll-mt-24 rounded-2xl border border-borde bg-card p-6">
      <h2 className="text-xl font-semibold text-dorado">
        {numero ? `${numero}. ` : ""}Tests aplicados
      </h2>
      <p className="mt-1 text-sm text-tenue">
        {tests && tests.length > 0 ? `${tests.length} ${tests.length === 1 ? "test" : "tests"} en total · ` : ""}Solo los ves vos.
      </p>

      {/* Dónde se cargan: el test vive en la nota de la sesión; acá solo se juntan */}
      <div className="mt-4 rounded-xl border border-exito/40 bg-exito/10 p-4 text-sm">
        <p className="flex items-center gap-2 font-medium text-foreground">
          <Info className="h-4 w-4 shrink-0 text-exito" /> ¿Dónde se cargan los tests?
        </p>
        <ol className="mt-2 space-y-1.5 text-suave">
          {[
            "Cada test se guarda en la nota clínica de la sesión en que lo tomaste, en papel o en línea.",
            "Si la sesión ya pasó, abrí su nota y agregalo abajo, en «Tests de esta sesión».",
            "Acá los ves todos juntos, comparados con la vez anterior.",
          ].map((paso, i) => (
            <li key={i} className="flex items-start gap-2">
              <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-dorado text-xs font-semibold text-primary-foreground">{i + 1}</span>
              <span>{paso}</span>
            </li>
          ))}
        </ol>
        {notas === null ? null : notas.length > 0 ? (
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <label htmlFor="tests-nota" className="text-tenue">Agregar un test a la sesión del</label>
            <select
              id="tests-nota"
              value={notaElegida}
              onChange={(e) => setNotaElegida(e.target.value)}
              className={`h-9 max-w-full rounded-md border px-2 text-sm ${estiloCampo}`}
            >
              {notas.map((n) => (
                <option key={n.id} value={n.id}>{diaDeNota(n.fechaCreacion)} · {n.titulo}</option>
              ))}
            </select>
            <Button asChild variant="outline" size="sm" className="rounded-full border-dorado text-dorado hover:bg-primary hover:text-primary-foreground">
              <Link href={`/informes/detalle/${notaElegida}#tests-de-nota`}>
                Ir a esa nota <ArrowRight className="ml-1 h-4 w-4" />
              </Link>
            </Button>
          </div>
        ) : (
          <p className="mt-3 text-tenue">
            Todavía no hay notas de este paciente. El test lo cargás al{" "}
            <Link href="/informes/registrar" className="text-dorado hover:underline">registrar la nota de la sesión</Link>.
          </p>
        )}
      </div>

      <div className="mt-5 space-y-4">
        {tests === null ? (
          <p className="flex items-center gap-2 text-sm text-tenue">
            <Loader2 className="h-4 w-4 animate-spin" /> Cargando tests…
          </p>
        ) : tests.length === 0 ? (
          <p className="text-sm text-tenue">Todavía no cargaste ningún test de este paciente.</p>
        ) : (
          tests.map((t, i) => (
            <TarjetaTest
              key={t.id}
              test={t}
              // La vez anterior que se tomó el mismo test (la lista viene de la más nueva a la más vieja)
              anterior={tests.slice(i + 1).find((x) => mismoTest(x, t)) ?? null}
              conNota
            />
          ))
        )}
      </div>
    </section>
  );
}

// ---------------------------------------------------------------------------------------------------------
// «Registrar nota»: los tests se arman acá y se guardan junto con la nota
// ---------------------------------------------------------------------------------------------------------

export interface TestPendiente extends DatosFormularioTest {
  clave: string;
}

export function TestsPendientes({
  value,
  onChange,
  disabled,
}: {
  value: TestPendiente[];
  onChange: (tests: TestPendiente[]) => void;
  disabled?: boolean;
}) {
  // null = nada abierto; "nuevo" = armando uno; una clave = corrigiendo ese
  const [abierto, setAbierto] = useState<string | null>(null);

  const listo = (f: DatosFormularioTest) => {
    if (abierto === "nuevo") onChange([...value, { ...f, clave: crypto.randomUUID() }]);
    else onChange(value.map((t) => (t.clave === abierto ? { ...f, clave: t.clave } : t)));
    setAbierto(null);
  };

  return (
    <div className="space-y-3">
      {value.map((t) =>
        abierto === t.clave ? (
          <EditorTest key={t.clave} inicial={t} textoListo="Listo" onCancelar={() => setAbierto(null)} onListo={listo} />
        ) : (
          <TarjetaTest
            key={t.clave}
            test={comoTest(t, t.clave)}
            onEditar={disabled ? undefined : () => setAbierto(t.clave)}
            onBorrar={disabled ? undefined : () => onChange(value.filter((x) => x.clave !== t.clave))}
          />
        ),
      )}
      {abierto === "nuevo" ? (
        <EditorTest textoListo="Agregar a la nota" onCancelar={() => setAbierto(null)} onListo={listo} />
      ) : (
        <Button type="button" variant="outline" size="sm" disabled={disabled || abierto !== null} onClick={() => setAbierto("nuevo")}>
          <Plus className="mr-2 h-4 w-4" />
          {value.length ? "Agregar otro test" : "Agregar un test"}
        </Button>
      )}
    </div>
  );
}

// Lo llama «Registrar nota» después de guardar la nota. Devuelve cuántos no se pudieron guardar.
export async function guardarTestsDeLaNota(informeId: string, pacienteId: string, tests: TestPendiente[]): Promise<number> {
  let fallidos = 0;
  for (const t of tests) {
    const r = await fetch("/api/tests", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ codigo: t.codigo, nombre: t.nombre, evalua: t.evalua, resultados: t.resultados, interpretacion: t.interpretacion, pacienteId, informeId }),
    }).catch(() => null);
    if (!r?.ok) fallidos++;
  }
  return fallidos;
}

// ---------------------------------------------------------------------------------------------------------
// Detalle de la nota: corregir, borrar o sumar tests (cada cambio se guarda en el momento)
// ---------------------------------------------------------------------------------------------------------

export function TestsDeNota({ informeId, pacienteId }: { informeId: string; pacienteId: string | null }) {
  const [tests, setTests] = useState<TestAplicado[] | null>(null);
  const [abierto, setAbierto] = useState<string | null>(null);

  const cargar = () =>
    fetch(`/api/tests?informe=${informeId}`)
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
  }, [informeId]);

  // Si se llegó desde «Ir a esa nota» (historia o carpeta), bajar hasta acá cuando los tests ya cargaron
  const yaCargo = tests !== null;
  useEffect(() => {
    if (yaCargo && window.location.hash === "#tests-de-nota") {
      document.getElementById("tests-de-nota")?.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }, [yaCargo]);

  // Sin tests y con varios pacientes en la nota no hay nada que mostrar
  if (tests !== null && tests.length === 0 && !pacienteId) return null;

  const guardar = async (f: DatosFormularioTest, test?: TestAplicado) => {
    const r = await fetch(test ? `/api/tests/${test.id}` : "/api/tests", {
      method: test ? "PUT" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...f, pacienteId, informeId }),
    }).catch(() => null);
    const d = await r?.json().catch(() => ({}));
    if (!r?.ok) {
      avisoError(d?.error || "No se pudo guardar el test.");
      return false;
    }
    avisoExito(test ? "Cambios guardados." : "Test guardado.");
    setAbierto(null);
    cargar();
    return true;
  };

  const borrar = async (t: TestAplicado) => {
    if (!confirm(`¿Borrar «${t.nombre}»? No se puede deshacer.`)) return;
    const r = await fetch(`/api/tests/${t.id}`, { method: "DELETE" });
    if (!r.ok) {
      avisoError("No se pudo borrar el test.");
      return;
    }
    avisoExito("Test borrado.");
    cargar();
  };

  return (
    <div id="tests-de-nota" className="scroll-mt-24 space-y-3">
      <div>
        <Label className="text-lg font-medium text-texto-2">Tests de esta sesión</Label>
        <p className="text-sm text-tenue">Los que le tomaste en esta sesión, en papel o en línea. Quedan con la fecha de la nota y los ves también en la historia clínica.</p>
      </div>
      {tests === null ? (
        <p className="flex items-center gap-2 text-sm text-tenue">
          <Loader2 className="h-4 w-4 animate-spin" /> Cargando tests…
        </p>
      ) : (
        tests.map((t) =>
          abierto === t.id ? (
            <EditorTest key={t.id} inicial={formularioDe(t)} textoListo="Guardar cambios" onCancelar={() => setAbierto(null)} onListo={(f) => guardar(f, t)} />
          ) : (
            <TarjetaTest key={t.id} test={t} onEditar={() => setAbierto(t.id)} onBorrar={() => borrar(t)} />
          ),
        )
      )}
      {pacienteId &&
        tests !== null &&
        (abierto === "nuevo" ? (
          <EditorTest textoListo="Guardar test" onCancelar={() => setAbierto(null)} onListo={(f) => guardar(f)} />
        ) : (
          <Button type="button" variant="outline" size="sm" disabled={abierto !== null} onClick={() => setAbierto("nuevo")}>
            <Plus className="mr-2 h-4 w-4" />
            {tests.length ? "Agregar otro test" : "Agregar un test"}
          </Button>
        ))}
    </div>
  );
}

// ---------------------------------------------------------------------------------------------------------
// Editor de un test (sin fecha: es la de la nota)
// ---------------------------------------------------------------------------------------------------------

function EditorTest({
  inicial,
  textoListo,
  onCancelar,
  onListo,
}: {
  inicial?: DatosFormularioTest;
  textoListo: string;
  onCancelar: () => void;
  // Puede ser async (guarda en el servidor) o no (lo suma a la nota sin guardar todavía)
  onListo: (f: DatosFormularioTest) => unknown;
}) {
  const [form, setForm] = useState<DatosFormularioTest>(() => inicial ?? VACIO);
  const [guardando, setGuardando] = useState(false);

  // No es un <form>: en «Registrar nota» va dentro del formulario de la nota
  const confirmar = async () => {
    setGuardando(true);
    try {
      await onListo(form);
    } finally {
      setGuardando(false);
    }
  };

  return (
    <div
      className="space-y-5 rounded-xl border border-dorado/40 bg-background p-5"
      // Enter en un campo no manda la nota entera (en «Registrar nota» esto va dentro de su formulario)
      onKeyDown={(e) => {
        if (e.key === "Enter" && e.target instanceof HTMLInputElement) e.preventDefault();
      }}
    >
      <CamposTest form={form} setForm={setForm} deshabilitado={guardando} />
      <div className="flex justify-end gap-2">
        <Button type="button" variant="ghost" onClick={onCancelar} disabled={guardando}>
          Cancelar
        </Button>
        <Button type="button" onClick={() => confirmar()} disabled={guardando || !completo(form)} variant="outline" className="border-dorado text-dorado hover:bg-primary hover:text-primary-foreground">
          {guardando ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
          {textoListo}
        </Button>
      </div>
    </div>
  );
}

function CamposTest({
  form,
  setForm,
  deshabilitado,
}: {
  form: DatosFormularioTest;
  setForm: Dispatch<SetStateAction<DatosFormularioTest>>;
  deshabilitado: boolean;
}) {
  const cambiar = <K extends keyof DatosFormularioTest>(k: K, v: DatosFormularioTest[K]) => setForm((f) => ({ ...f, [k]: v }));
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

  return (
    <>
      <div className="space-y-2">
        <Label htmlFor="test-codigo" className="text-texto-2">¿Qué test le tomaste?</Label>
        <select
          id="test-codigo"
          value={form.codigo}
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
            {delCatalogo.evalua} <span className="text-tenue">Se informa en </span>
            <span className="text-dorado">{NOMBRE_UNIDAD[delCatalogo.unidad]}</span>.
          </p>
        )}
      </div>

      {esOtro && (
        <div className="space-y-4 rounded-md border border-borde p-4">
          <div className="space-y-2">
            <Label htmlFor="test-nombre" className="text-texto-2">Nombre del test</Label>
            <Input
              id="test-nombre"
              value={form.nombre}
              maxLength={200}
              placeholder="Ej.: Cuestionario de Esquemas de Young"
              onChange={(e) => cambiar("nombre", e.target.value)}
              className={estiloCampo}
            />
            <DictadoVoz onTexto={(t) => setForm((f) => ({ ...f, nombre: sumarDictado(f.nombre, t) }))} disabled={deshabilitado} />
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
            <DictadoVoz onTexto={(t) => setForm((f) => ({ ...f, evalua: sumarDictado(f.evalua, t) }))} disabled={deshabilitado} />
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
          {/* Qué quiere decir cada unidad elegida (cambia al elegir otra) */}
          {form.resultados.length > 0 && (
            <div className="space-y-1 border-l-[3px] border-dorado bg-card px-3 py-2 text-sm text-suave">
              {unidadesDe(form.resultados).map((u) => (
                <p key={u}>
                  <span className="font-medium text-foreground">{unidadConMayuscula(u)}</span>: {AYUDA_UNIDAD[u]}
                </p>
              ))}
            </div>
          )}
          <Button type="button" variant="ghost" size="sm" onClick={agregarArea} className="text-suave">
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
          <DictadoVoz onTexto={(t) => setForm((f) => ({ ...f, interpretacion: sumarDictado(f.interpretacion, t) }))} disabled={deshabilitado} />
        </div>
      )}
    </>
  );
}

// ---------------------------------------------------------------------------------------------------------
// Tarjeta de un test
// ---------------------------------------------------------------------------------------------------------

function TarjetaTest({
  test: t,
  anterior = null,
  conNota = false,
  onEditar,
  onBorrar,
}: {
  test: TestAplicado;
  anterior?: TestAplicado | null;
  // En la historia y la carpeta: fecha y enlace a la nota en que se cargó
  conNota?: boolean;
  onEditar?: () => void;
  onBorrar?: () => void;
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
            {conNota && (
              <p className="text-sm text-tenue">
                Tomado el {fechaDia(t.fecha)}
                {t.informeId && (
                  <>
                    {" · "}
                    <Link href={`/informes/detalle/${t.informeId}`} className="inline-flex items-center gap-1 text-dorado hover:underline">
                      <FileText className="h-3.5 w-3.5" />
                      {t.informeTitulo || "Ver la nota"}
                    </Link>
                  </>
                )}
              </p>
            )}
            {t.evalua && <p className="mt-1 text-sm text-suave">{t.evalua}</p>}
          </div>
        </div>
        {(onEditar || onBorrar) && (
          <div className="flex gap-1">
            {onEditar && (
              <Button type="button" variant="ghost" size="sm" onClick={onEditar} className="text-suave">
                <Pencil className="mr-1 h-4 w-4" /> Corregir
              </Button>
            )}
            {onBorrar && (
              <Button type="button" variant="ghost" size="sm" onClick={onBorrar} className="text-tenue hover:text-peligro" aria-label={`Quitar ${t.nombre}`}>
                <Trash2 className="h-4 w-4" />
              </Button>
            )}
          </div>
        )}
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

      {conNota && t.resultados.length > 0 && (
        <div className="mt-3 space-y-0.5 text-xs text-tenue">
          {unidadesDe(t.resultados).map((u) => (
            <p key={u}>
              {unidadConMayuscula(u)}: {AYUDA_UNIDAD[u]}
            </p>
          ))}
        </div>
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
