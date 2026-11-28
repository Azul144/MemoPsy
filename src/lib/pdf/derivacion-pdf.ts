// src/lib/pdf/derivacion-pdf.ts
// Carta de derivación a otro profesional de la salud, en memoria (no se guarda en el servidor).
// Lleva lo que pide la reglamentación para los certificados del psicólogo: nombre, profesión,
// matrícula y contacto (Decreto 905/95, art. 7; Ley 461 de Formosa, art. 11 a y b).
// Sugiere una evaluación: el psicólogo no pide estudios ni receta (Ley 461, art. 13 c).
import { readFile } from "fs/promises";
import path from "path";
import { PDFDocument, StandardFonts, type PDFFont, type PDFPage } from "pdf-lib";
import {
  A4,
  ANCHO_UTIL,
  DORADO,
  GRIS,
  LINEA,
  MARGEN,
  PIE,
  TEXTO,
  VERDE,
  formatoFecha,
  partirEnLineas,
  soloImprimible,
} from "./informe-pdf";

export interface DatosCartaDerivacion {
  id: string;
  fecha: string;
  especialidad: string;
  destino: string | null;
  motivo: string;
  sugerencia: string | null;
  urgencia: "normal" | "prioritaria";
  paciente: { nombre: string; apellido: string; dni: string | null; nacimiento: string | Date | null; obraSocial: string | null };
  psicologo: { nombre: string; apellido: string; especialidad: string | null; matricula: string | null; email: string | null; telefono: string | null };
}

function edad(nacimiento: string | Date | null): number | null {
  if (!nacimiento) return null;
  const n = new Date(nacimiento);
  const hoy = new Date();
  let anios = hoy.getFullYear() - n.getFullYear();
  if (hoy.getMonth() < n.getMonth() || (hoy.getMonth() === n.getMonth() && hoy.getDate() < n.getDate())) anios--;
  return anios;
}

export async function generarPdfDerivacion(d: DatosCartaDerivacion): Promise<Uint8Array> {
  const pdf = await PDFDocument.create();
  const normal = await pdf.embedFont(StandardFonts.Helvetica);
  const negrita = await pdf.embedFont(StandardFonts.HelveticaBold);
  const profesional = `Lic. ${d.psicologo.nombre} ${d.psicologo.apellido}`;
  pdf.setTitle(`Derivación a ${d.especialidad} - MemoPsy`);
  pdf.setAuthor(profesional);
  pdf.setCreator("MemoPsy");
  pdf.setProducer("MemoPsy");

  let logo: Awaited<ReturnType<PDFDocument["embedPng"]>> | null = null;
  try {
    logo = await pdf.embedPng(await readFile(path.join(process.cwd(), "public", "memopsy-logo.png")));
  } catch {
    logo = null;
  }

  let pagina: PDFPage = pdf.addPage([A4.ancho, A4.alto]);
  let y = A4.alto - MARGEN;
  const escribir = (texto: string, x: number, alto: number, tam: number, fuente: PDFFont, color = TEXTO) =>
    pagina.drawText(soloImprimible(texto, fuente), { x, y: alto, size: tam, font: fuente, color });
  const asegurarEspacio = (alto: number) => {
    if (y - alto < MARGEN + PIE) {
      pagina = pdf.addPage([A4.ancho, A4.alto]);
      y = A4.alto - MARGEN;
    }
  };
  const parrafo = (texto: string, tam = 11, fuente = normal) => {
    for (const linea of partirEnLineas(soloImprimible(texto, fuente), fuente, tam, ANCHO_UTIL)) {
      asegurarEspacio(16);
      if (linea) escribir(linea, MARGEN, y, tam, fuente);
      y -= 16;
    }
  };
  const subtitulo = (texto: string) => {
    y -= 8;
    asegurarEspacio(40);
    escribir(texto, MARGEN, y, 12, negrita, VERDE);
    y -= 20;
  };

  // ---- Membrete ----
  if (logo) {
    const alto = 46;
    pagina.drawImage(logo, { x: MARGEN, y: y - alto + 6, width: (logo.width / logo.height) * alto, height: alto });
  }
  const xMembrete = MARGEN + (logo ? 50 : 0);
  escribir("MemoPsy", xMembrete, y - 14, 20, negrita, VERDE);
  escribir("Derivación a otro profesional de la salud", xMembrete, y - 32, 11, normal, GRIS);
  const fecha = `Formosa, ${formatoFecha(d.fecha, false)}`;
  escribir(fecha, A4.ancho - MARGEN - normal.widthOfTextAtSize(fecha, 10), y - 14, 10, normal, GRIS);
  y -= 50;
  pagina.drawRectangle({ x: MARGEN, y, width: ANCHO_UTIL, height: 3, color: DORADO });
  y -= 30;

  // ---- Título y destinatario ----
  escribir(`Derivación a ${d.especialidad}`, MARGEN, y, 15, negrita, VERDE);
  y -= 26;

  // ---- Ficha: destinatario, prioridad y paciente ----
  const anios = edad(d.paciente.nacimiento);
  const ficha: [string, string][] = [
    ["Destinatario", d.destino || `Servicio de ${d.especialidad}`],
    ...(d.urgencia === "prioritaria" ? ([["Prioridad", "Atención prioritaria"]] as [string, string][]) : []),
    ["Paciente", `${d.paciente.nombre} ${d.paciente.apellido}`],
    ["DNI", d.paciente.dni || "-"],
    ["Edad", anios !== null ? `${anios} años` : "-"],
    ["Obra social", d.paciente.obraSocial || "Particular"],
  ];
  for (const [rotulo, valor] of ficha) {
    const lineas = partirEnLineas(soloImprimible(valor, normal), normal, 10.5, ANCHO_UTIL - 92);
    escribir(rotulo, MARGEN, y, 10.5, negrita, GRIS);
    lineas.forEach((l, i) => escribir(l, MARGEN + 92, y - i * 15, 10.5, normal));
    y -= lineas.length * 15;
  }
  y -= 8;
  pagina.drawLine({ start: { x: MARGEN, y }, end: { x: A4.ancho - MARGEN, y }, thickness: 0.8, color: LINEA });
  y -= 22;

  // ---- Cuerpo ----
  parrafo(
    `Por medio de la presente derivo a ${d.paciente.nombre} ${d.paciente.apellido}, en tratamiento psicológico conmigo, ` +
      `para su evaluación en ${d.especialidad}.`,
  );
  subtitulo("Motivo de la derivación");
  parrafo(d.motivo);
  if (d.sugerencia) {
    subtitulo("Se sugiere evaluar");
    parrafo(d.sugerencia);
  }
  y -= 10;
  parrafo("Quedo a disposición para la interconsulta. Agradeceré su devolución para continuar el abordaje en conjunto.");

  // ---- Firma ----
  y -= 50;
  asegurarEspacio(90);
  const anchoFirma = 220;
  const xFirma = A4.ancho - MARGEN - anchoFirma;
  pagina.drawLine({ start: { x: xFirma, y }, end: { x: A4.ancho - MARGEN, y }, thickness: 0.8, color: TEXTO });
  y -= 14;
  const lineasFirma = [
    [profesional, negrita],
    ["Licenciado/a en Psicología", normal],
    ...(d.psicologo.matricula ? [[`Matrícula N.º ${d.psicologo.matricula}`, normal]] : []),
    ...(d.psicologo.telefono ? [[`Tel. ${d.psicologo.telefono}`, normal]] : []),
    ...(d.psicologo.email && !/\.test$/i.test(d.psicologo.email) ? [[d.psicologo.email, normal]] : []),
  ] as [string, PDFFont][];
  for (const [texto, fuente] of lineasFirma) {
    const t = soloImprimible(texto, fuente);
    escribir(t, xFirma + (anchoFirma - fuente.widthOfTextAtSize(t, 10)) / 2, y, 10, fuente);
    y -= 13;
  }

  // ---- Pie ----
  const paginas = pdf.getPages();
  const aviso = "Derivación según Ley 461 de Formosa (art. 11 b) y Ley 23.277 (art. 7). Datos de salud protegidos por la Ley 25.326.";
  const generado = `Derivación N.º ${d.id} generada con MemoPsy el ${formatoFecha(new Date())}`;
  paginas.forEach((p, i) => {
    p.drawLine({ start: { x: MARGEN, y: MARGEN + 26 }, end: { x: A4.ancho - MARGEN, y: MARGEN + 26 }, thickness: 0.6, color: LINEA });
    p.drawText(soloImprimible(aviso, normal), { x: MARGEN, y: MARGEN + 12, size: 7.5, font: normal, color: GRIS });
    p.drawText(soloImprimible(generado, normal), { x: MARGEN, y: MARGEN, size: 8, font: normal, color: GRIS });
    const numero = `Página ${i + 1} de ${paginas.length}`;
    p.drawText(numero, { x: A4.ancho - MARGEN - normal.widthOfTextAtSize(numero, 8), y: MARGEN, size: 8, font: normal, color: GRIS });
  });

  return pdf.save();
}
