// src/lib/tests/datos.ts
// Tests aplicados al paciente: los carga el psicólogo tratante (test, fecha, resultados por área e
// interpretación). MemoPsy no corrige ni calcula nada. Nombre, «qué evalúa», resultados e interpretación
// van cifrados en la base, como la historia clínica.
import type { DataSource } from "typeorm";
import { columnaCifrada } from "@/lib/auth/columna-cifrada";
import { CODIGO_OTRO, UNIDADES, nombreCompleto, testDelCatalogo, type ResultadoTest, type TestAplicado } from "./catalogo";

export * from "./catalogo";

const cifrar = (v: string | null) => (v ? (columnaCifrada.to(v) as string) : null);
const leer = (v: string | null) => (v ? (columnaCifrada.from(v) as string) : null);
const dia = (v: Date | string) =>
  v instanceof Date ? v.toLocaleDateString("en-CA", { timeZone: "America/Argentina/Buenos_Aires" }) : String(v).slice(0, 10);

function leerResultados(v: string | null): ResultadoTest[] {
  const texto = leer(v);
  if (!texto) return [];
  try {
    const lista = JSON.parse(texto);
    if (!Array.isArray(lista)) return [];
    return lista
      .filter((r) => r && typeof r.area === "string")
      .map((r) => ({
        area: r.area,
        valor: String(r.valor ?? ""),
        unidad: (UNIDADES as readonly string[]).includes(r.unidad) ? r.unidad : "puntos",
      }));
  } catch {
    return [];
  }
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function aTest(f: any): TestAplicado {
  const delCatalogo = f.codigo !== CODIGO_OTRO ? testDelCatalogo(f.codigo) : null;
  return {
    id: String(f.id_test_aplicado),
    pacienteId: String(f.id_paciente),
    codigo: f.codigo,
    nombre: delCatalogo ? nombreCompleto(delCatalogo) : leer(f.nombre) || "Otro test",
    evalua: delCatalogo ? delCatalogo.evalua : leer(f.evalua),
    fecha: dia(f.fecha),
    resultados: leerResultados(f.resultados),
    interpretacion: leer(f.interpretacion),
    fechaCreacion: new Date(f.fecha_creacion).toISOString(),
  };
}

// Tests que este psicólogo le tomó a este paciente, del más nuevo al más viejo
export async function testsDelPaciente(ds: DataSource, pacienteId: string, psicologoId: string): Promise<TestAplicado[]> {
  const filas = await ds.query(
    "SELECT * FROM test_aplicado WHERE id_paciente = ? AND id_psicologo = ? ORDER BY fecha DESC, id_test_aplicado DESC",
    [pacienteId, psicologoId],
  );
  return filas.map(aTest);
}

// null = no existe o no es de este psicólogo (se responde igual, para no revelar nada)
export async function testDelPsicologo(ds: DataSource, id: string, psicologoId: string): Promise<TestAplicado | null> {
  if (!/^\d+$/.test(id)) return null;
  const [fila] = await ds.query("SELECT * FROM test_aplicado WHERE id_test_aplicado = ? AND id_psicologo = ?", [id, psicologoId]);
  return fila ? aTest(fila) : null;
}

export interface DatosTest {
  codigo: string;
  nombre: string | null; // solo para «Otro»
  evalua: string | null; // solo para «Otro»
  fecha: string;
  resultados: ResultadoTest[];
  interpretacion: string | null;
}

const valores = (d: DatosTest) => {
  const esOtro = d.codigo === CODIGO_OTRO;
  return [
    d.codigo,
    cifrar(esOtro ? d.nombre : null),
    cifrar(esOtro ? d.evalua : null),
    d.fecha,
    cifrar(d.resultados.length ? JSON.stringify(d.resultados) : null),
    cifrar(d.interpretacion),
  ];
};

export async function crearTest(ds: DataSource, pacienteId: string, psicologoId: string, d: DatosTest): Promise<string> {
  const r = await ds.query(
    `INSERT INTO test_aplicado (id_paciente, id_psicologo, codigo, nombre, evalua, fecha, resultados, interpretacion)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [pacienteId, psicologoId, ...valores(d)],
  );
  return String(r.insertId);
}

export async function actualizarTest(ds: DataSource, id: string, d: DatosTest): Promise<void> {
  await ds.query(
    `UPDATE test_aplicado SET codigo = ?, nombre = ?, evalua = ?, fecha = ?, resultados = ?, interpretacion = ?
      WHERE id_test_aplicado = ?`,
    [...valores(d), id],
  );
}

export async function borrarTest(ds: DataSource, id: string): Promise<void> {
  await ds.query("DELETE FROM test_aplicado WHERE id_test_aplicado = ?", [id]);
}
