// src/lib/tests/datos.ts
// Tests aplicados al paciente: los carga el psicólogo tratante en la nota clínica de la sesión en que los
// tomó (test, resultados por área e interpretación; la fecha es la de la nota). MemoPsy no corrige ni calcula nada. Nombre, «qué evalúa», resultados e interpretación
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
    informeId: f.id_informe ? String(f.id_informe) : null,
    informeTitulo: f.informe_titulo ?? null,
    fechaCreacion: new Date(f.fecha_creacion).toISOString(),
  };
}

// Tests que este psicólogo le tomó a este paciente, del más nuevo al más viejo
export async function testsDelPaciente(ds: DataSource, pacienteId: string, psicologoId: string): Promise<TestAplicado[]> {
  const filas = await ds.query(
    `SELECT t.*, i.titulo AS informe_titulo FROM test_aplicado t LEFT JOIN informe i ON i.id_informe = t.id_informe
      WHERE t.id_paciente = ? AND t.id_psicologo = ? ORDER BY t.fecha DESC, t.id_test_aplicado DESC`,
    [pacienteId, psicologoId],
  );
  return filas.map(aTest);
}

// Tests cargados en una nota clínica (la nota tiene que ser de este psicólogo)
export async function testsDeLaNota(ds: DataSource, informeId: string, psicologoId: string): Promise<TestAplicado[]> {
  const filas = await ds.query(
    `SELECT t.*, i.titulo AS informe_titulo FROM test_aplicado t JOIN informe i ON i.id_informe = t.id_informe
      WHERE t.id_informe = ? AND i.id_psicologo = ? AND t.id_psicologo = ? ORDER BY t.id_test_aplicado`,
    [informeId, psicologoId, psicologoId],
  );
  return filas.map(aTest);
}

// La nota de este psicólogo, con este paciente asociado: devuelve el día de la nota (AAAA-MM-DD), que es la
// fecha del test. null si no existe, no es suya o el paciente no está en la nota.
export async function diaDeLaNota(ds: DataSource, informeId: string, psicologoId: string, pacienteId: string): Promise<string | null> {
  if (!/^\d+$/.test(informeId)) return null;
  const [fila] = await ds.query(
    `SELECT i.fecha_creacion FROM informe i JOIN paciente_tiene_informe pti ON pti.id_informe = i.id_informe
      WHERE i.id_informe = ? AND i.id_psicologo = ? AND pti.id_paciente = ?`,
    [informeId, psicologoId, pacienteId],
  );
  return fila ? dia(fila.fecha_creacion) : null;
}

// null = no existe o no es de este psicólogo (se responde igual, para no revelar nada)
export async function testDelPsicologo(ds: DataSource, id: string, psicologoId: string): Promise<TestAplicado | null> {
  if (!/^\d+$/.test(id)) return null;
  const [fila] = await ds.query(
    `SELECT t.*, i.titulo AS informe_titulo FROM test_aplicado t LEFT JOIN informe i ON i.id_informe = t.id_informe
      WHERE t.id_test_aplicado = ? AND t.id_psicologo = ?`,
    [id, psicologoId],
  );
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

export async function crearTest(ds: DataSource, pacienteId: string, psicologoId: string, informeId: string, d: DatosTest): Promise<string> {
  const r = await ds.query(
    `INSERT INTO test_aplicado (id_paciente, id_psicologo, id_informe, codigo, nombre, evalua, fecha, resultados, interpretacion)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [pacienteId, psicologoId, informeId, ...valores(d)],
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
