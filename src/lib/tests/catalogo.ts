// src/lib/tests/catalogo.ts
// Tests psicológicos que el psicólogo puede elegir al cargar un test aplicado.
// Cada uno con su nombre completo (la sigla va aparte, entre paréntesis), qué evalúa y las áreas
// o escalas que suele informar. Las áreas son solo una sugerencia: el psicólogo las cambia, las borra o
// agrega otras, y él pone cada resultado. MemoPsy no corrige ni calcula ningún puntaje.
// Sin nada del servidor: lo usan también las pantallas.

export const UNIDADES = ["%", "puntos", "percentil", "puntaje T", "decatipo", "CI"] as const;
export type Unidad = (typeof UNIDADES)[number];

export const NOMBRE_UNIDAD: Record<Unidad, string> = {
  "%": "%",
  puntos: "puntos",
  percentil: "percentil",
  "puntaje T": "puntaje T",
  decatipo: "decatipo",
  CI: "CI",
};

// Qué quiere decir cada unidad, en una línea, para el psicólogo que carga o lee el resultado
export const AYUDA_UNIDAD: Record<Unidad, string> = {
  "%": "qué parte del máximo sacó. Ej.: Ansiedad 70 %.",
  puntos: "el puntaje que sumaste en la hoja (puntaje directo). Ej.: MMSE 27 de 30.",
  percentil: "su lugar frente a gente de su edad. 80 = le fue mejor que al 80 %.",
  "puntaje T": "50 es el promedio; desde 65 suele indicar algo para mirar. Lo usan el SCL-90-R y el MMPI.",
  decatipo: "del 1 al 10, el promedio es 5,5. Lo usa el 16PF.",
  CI: "cociente intelectual: 100 es el promedio. Lo dan el WAIS y el WISC.",
};

export interface TestDelCatalogo {
  codigo: string;
  nombre: string;
  sigla?: string;
  evalua: string;
  areas: string[];
  unidad: Unidad;
}

export interface GrupoDeTests {
  grupo: string;
  tests: TestDelCatalogo[];
}

export const CODIGO_OTRO = "OTRO";

export const CATALOGO_TESTS: GrupoDeTests[] = [
  {
    grupo: "Depresión y estado de ánimo",
    tests: [
      { codigo: "BDI-II", nombre: "Inventario de Depresión de Beck", sigla: "BDI-II", evalua: "Intensidad de los síntomas depresivos en las últimas dos semanas.", areas: ["Depresión (total)"], unidad: "puntos" },
      { codigo: "PHQ-9", nombre: "Cuestionario de Salud del Paciente, 9 preguntas", sigla: "PHQ-9", evalua: "Presencia y gravedad de síntomas depresivos.", areas: ["Depresión (total)"], unidad: "puntos" },
      { codigo: "HDRS", nombre: "Escala de Hamilton para la Depresión", sigla: "HDRS", evalua: "Gravedad de la depresión, por entrevista del profesional.", areas: ["Depresión (total)"], unidad: "puntos" },
      { codigo: "BHS", nombre: "Escala de Desesperanza de Beck", sigla: "BHS", evalua: "Expectativas negativas sobre el futuro; ayuda a valorar el riesgo suicida.", areas: ["Desesperanza (total)"], unidad: "puntos" },
      { codigo: "SSI", nombre: "Escala de Ideación Suicida de Beck", sigla: "SSI", evalua: "Intensidad de los pensamientos e intenciones suicidas.", areas: ["Ideación suicida (total)"], unidad: "puntos" },
    ],
  },
  {
    grupo: "Ansiedad y estrés",
    tests: [
      { codigo: "BAI", nombre: "Inventario de Ansiedad de Beck", sigla: "BAI", evalua: "Intensidad de los síntomas físicos y cognitivos de ansiedad.", areas: ["Ansiedad (total)"], unidad: "puntos" },
      { codigo: "STAI", nombre: "Cuestionario de Ansiedad Estado-Rasgo", sigla: "STAI", evalua: "Ansiedad del momento (estado) y forma habitual de reaccionar con ansiedad (rasgo).", areas: ["Ansiedad estado", "Ansiedad rasgo"], unidad: "percentil" },
      { codigo: "GAD-7", nombre: "Escala de Ansiedad Generalizada, 7 preguntas", sigla: "GAD-7", evalua: "Presencia y gravedad de la ansiedad generalizada.", areas: ["Ansiedad (total)"], unidad: "puntos" },
      { codigo: "HARS", nombre: "Escala de Hamilton para la Ansiedad", sigla: "HARS", evalua: "Gravedad de la ansiedad, por entrevista del profesional.", areas: ["Ansiedad psíquica", "Ansiedad somática", "Total"], unidad: "puntos" },
      { codigo: "PSS", nombre: "Escala de Estrés Percibido", sigla: "PSS", evalua: "Cuánto estrés siente la persona en su vida diaria en el último mes.", areas: ["Estrés percibido (total)"], unidad: "puntos" },
      { codigo: "PCL-5", nombre: "Lista de síntomas de estrés postraumático", sigla: "PCL-5", evalua: "Síntomas de estrés postraumático después de un hecho traumático.", areas: ["Reexperimentación", "Evitación", "Pensamientos y ánimo negativos", "Hiperactivación", "Total"], unidad: "puntos" },
      { codigo: "Y-BOCS", nombre: "Escala Yale-Brown de Obsesiones y Compulsiones", sigla: "Y-BOCS", evalua: "Gravedad de las obsesiones y compulsiones.", areas: ["Obsesiones", "Compulsiones", "Total"], unidad: "puntos" },
    ],
  },
  {
    grupo: "Síntomas en general",
    tests: [
      { codigo: "SCL-90-R", nombre: "Listado de 90 síntomas, revisado", sigla: "SCL-90-R", evalua: "Malestar por síntomas psicológicos en nueve áreas.", areas: ["Somatización", "Obsesiones y compulsiones", "Sensibilidad interpersonal", "Depresión", "Ansiedad", "Hostilidad", "Ansiedad fóbica", "Ideación paranoide", "Psicoticismo", "Índice global de severidad"], unidad: "puntaje T" },
    ],
  },
  {
    grupo: "Personalidad",
    tests: [
      { codigo: "MMPI-2", nombre: "Inventario Multifásico de Personalidad de Minnesota", sigla: "MMPI-2", evalua: "Rasgos de personalidad y posibles cuadros clínicos.", areas: ["Hipocondría", "Depresión", "Histeria", "Desviación psicopática", "Masculinidad-femineidad", "Paranoia", "Psicastenia", "Esquizofrenia", "Hipomanía", "Introversión social"], unidad: "puntaje T" },
      { codigo: "MCMI-III", nombre: "Inventario Clínico Multiaxial de Millon", sigla: "MCMI-III", evalua: "Patrones de personalidad y síndromes clínicos.", areas: [], unidad: "puntos" },
      { codigo: "16PF", nombre: "Cuestionario de 16 Factores de Personalidad", sigla: "16PF", evalua: "Dieciséis rasgos de la personalidad normal.", areas: ["Afabilidad", "Razonamiento", "Estabilidad emocional", "Dominancia", "Animación", "Atención a las normas", "Atrevimiento", "Sensibilidad", "Vigilancia", "Abstracción", "Privacidad", "Aprensión", "Apertura al cambio", "Autosuficiencia", "Perfeccionismo", "Tensión"], unidad: "decatipo" },
      { codigo: "NEO-FFI", nombre: "Inventario de los Cinco Grandes Factores de Personalidad", sigla: "NEO-FFI", evalua: "Los cinco grandes rasgos de la personalidad.", areas: ["Neuroticismo", "Extraversión", "Apertura a la experiencia", "Amabilidad", "Responsabilidad"], unidad: "percentil" },
      { codigo: "ROSENBERG", nombre: "Escala de Autoestima de Rosenberg", evalua: "Cómo se valora la persona a sí misma.", areas: ["Autoestima (total)"], unidad: "puntos" },
    ],
  },
  {
    grupo: "Inteligencia y funciones cognitivas",
    tests: [
      { codigo: "WAIS-IV", nombre: "Escala de Inteligencia de Wechsler para Adultos", sigla: "WAIS-IV", evalua: "Capacidad intelectual general en adultos.", areas: ["CI total", "Comprensión verbal", "Razonamiento perceptivo", "Memoria de trabajo", "Velocidad de procesamiento"], unidad: "CI" },
      { codigo: "WISC-V", nombre: "Escala de Inteligencia de Wechsler para Niños", sigla: "WISC-V", evalua: "Capacidad intelectual general en niños y adolescentes (6 a 16 años).", areas: ["CI total", "Comprensión verbal", "Visoespacial", "Razonamiento fluido", "Memoria de trabajo", "Velocidad de procesamiento"], unidad: "CI" },
      { codigo: "RAVEN", nombre: "Test de Matrices Progresivas de Raven", evalua: "Razonamiento lógico e inteligencia general, sin usar palabras.", areas: ["Capacidad intelectual"], unidad: "percentil" },
      { codigo: "MMSE", nombre: "Mini Examen del Estado Mental", sigla: "MMSE", evalua: "Rastreo rápido de deterioro cognitivo (orientación, memoria, atención, lenguaje).", areas: ["Total"], unidad: "puntos" },
      { codigo: "MOCA", nombre: "Evaluación Cognitiva Montreal", sigla: "MoCA", evalua: "Rastreo de deterioro cognitivo leve.", areas: ["Total"], unidad: "puntos" },
      { codigo: "BENDER", nombre: "Test Gestáltico Visomotor de Bender", evalua: "Maduración visomotora y posibles signos de organicidad o emocionales.", areas: [], unidad: "puntos" },
    ],
  },
  {
    grupo: "Consumo y alimentación",
    tests: [
      { codigo: "AUDIT", nombre: "Test de Identificación de Trastornos por Consumo de Alcohol", sigla: "AUDIT", evalua: "Consumo de riesgo, perjudicial o dependencia del alcohol.", areas: ["Total"], unidad: "puntos" },
      { codigo: "EAT-26", nombre: "Test de Actitudes hacia la Alimentación", sigla: "EAT-26", evalua: "Riesgo de trastornos de la conducta alimentaria.", areas: ["Dieta", "Bulimia y preocupación por la comida", "Control oral", "Total"], unidad: "puntos" },
    ],
  },
  {
    grupo: "Técnicas proyectivas",
    tests: [
      { codigo: "HTP", nombre: "Test de la Casa, el Árbol y la Persona", sigla: "HTP", evalua: "Aspectos de la personalidad y del mundo emocional a través del dibujo.", areas: [], unidad: "puntos" },
      { codigo: "LLUVIA", nombre: "Test de la Persona bajo la Lluvia", evalua: "Cómo enfrenta la persona las presiones y el estrés, a través del dibujo.", areas: [], unidad: "puntos" },
      { codigo: "FAMILIA", nombre: "Test del Dibujo de la Familia", evalua: "Cómo vive la persona sus vínculos familiares, a través del dibujo.", areas: [], unidad: "puntos" },
      { codigo: "RORSCHACH", nombre: "Psicodiagnóstico de Rorschach", evalua: "Funcionamiento de la personalidad a partir de las respuestas a láminas con manchas.", areas: [], unidad: "puntos" },
      { codigo: "DESIDERATIVO", nombre: "Cuestionario Desiderativo", evalua: "Identificaciones y defensas, a partir de en qué le gustaría convertirse a la persona.", areas: [], unidad: "puntos" },
    ],
  },
];

const TODOS = CATALOGO_TESTS.flatMap((g) => g.tests);
export const CODIGOS_CATALOGO = TODOS.map((t) => t.codigo);

export function testDelCatalogo(codigo: string): TestDelCatalogo | null {
  return TODOS.find((t) => t.codigo === codigo) ?? null;
}

// Nombre para mostrar: el completo, con la sigla entre paréntesis si tiene
export function nombreCompleto(t: Pick<TestDelCatalogo, "nombre" | "sigla">): string {
  return t.sigla ? `${t.nombre} (${t.sigla})` : t.nombre;
}

// Un resultado: el área o escala, el valor que pone el psicólogo y en qué está expresado
export interface ResultadoTest {
  area: string;
  valor: string;
  unidad: Unidad;
}

export interface TestAplicado {
  id: string;
  pacienteId: string;
  codigo: string; // del catálogo, u OTRO
  nombre: string; // nombre completo para mostrar (el del catálogo o el que escribió el psicólogo)
  evalua: string | null;
  fecha: string; // AAAA-MM-DD, el día en que se tomó
  resultados: ResultadoTest[];
  interpretacion: string | null;
  // La nota clínica de la sesión en que se cargó (null en los tests cargados antes de vincularlos a la nota)
  informeId: string | null;
  informeTitulo: string | null;
  fechaCreacion: string;
}

// "70" + "%" -> "70 %"; "120" + "CI" -> "CI 120"; "45" + "puntos" -> "45 puntos"
export function valorConUnidad(r: Pick<ResultadoTest, "valor" | "unidad">): string {
  if (r.unidad === "CI") return `CI ${r.valor}`;
  if (r.unidad === "%") return `${r.valor} %`;
  return `${r.valor} ${r.unidad}`;
}
