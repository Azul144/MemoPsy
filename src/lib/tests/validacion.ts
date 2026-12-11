// src/lib/tests/validacion.ts
// Lo que llega del formulario de un test aplicado (alta y edición).
import { z } from "zod";
import { CODIGO_OTRO, CODIGOS_CATALOGO, UNIDADES } from "./catalogo";
import type { DatosTest } from "./datos";

const resultadoSchema = z.object({
  area: z.string().trim().max(120),
  valor: z.string().trim().max(20),
  unidad: z.enum(UNIDADES),
});

export const testSchema = z
  .object({
    codigo: z.string().refine((c) => c === CODIGO_OTRO || CODIGOS_CATALOGO.includes(c), "Elegí qué test le tomaste."),
    nombre: z.string().trim().max(200).optional().default(""),
    evalua: z.string().trim().max(1000).optional().default(""),
    fecha: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Indicá la fecha en que tomaste el test."),
    resultados: z.array(resultadoSchema).max(40).default([]),
    interpretacion: z.string().trim().max(8000).optional().default(""),
  })
  .superRefine((d, ctx) => {
    if (d.codigo === CODIGO_OTRO && !d.nombre) {
      ctx.addIssue({ code: "custom", message: "Escribí o dictá el nombre del test." });
    }
    const hoy = new Date().toLocaleDateString("en-CA", { timeZone: "America/Argentina/Buenos_Aires" });
    if (d.fecha > hoy) ctx.addIssue({ code: "custom", message: "La fecha del test no puede ser futura." });
    for (const r of d.resultados) {
      // Las áreas sin valor no se guardan: el psicólogo deja vacías las que no usó
      if (!r.valor) continue;
      if (!r.area) ctx.addIssue({ code: "custom", message: "A un resultado le falta el área o escala." });
      const numero = Number(r.valor.replace(",", "."));
      if (Number.isNaN(numero)) {
        ctx.addIssue({ code: "custom", message: `Revisá el resultado de «${r.area || "un área"}»: tiene que ser un número.` });
      } else if (r.unidad === "%" && (numero < 0 || numero > 100)) {
        ctx.addIssue({ code: "custom", message: `El porcentaje de «${r.area}» tiene que estar entre 0 y 100.` });
      }
    }
  });

export function datosDelTest(d: z.infer<typeof testSchema>): DatosTest {
  return {
    codigo: d.codigo,
    nombre: d.codigo === CODIGO_OTRO ? d.nombre : null,
    evalua: d.codigo === CODIGO_OTRO ? d.evalua || null : null,
    fecha: d.fecha,
    // Sin las áreas que quedaron sin valor; el valor con coma decimal se guarda como lo escribió
    resultados: d.resultados.filter((r) => r.valor),
    interpretacion: d.interpretacion || null,
  };
}
