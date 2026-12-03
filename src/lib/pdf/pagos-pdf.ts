// src/lib/pdf/pagos-pdf.ts
// RF 3.5 - PDF del comprobante de un pago y de la lista de pagos, armados en memoria.
// Es un comprobante interno del consultorio: deja constancia de quién registró el cobro
// y con qué número de operación. No reemplaza la factura.
import { readFile } from "fs/promises"
import path from "path"
import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFImage, type PDFPage } from "pdf-lib"
import { A4, ANCHO_UTIL, DORADO, GRIS, LINEA, MARGEN, PIE, TEXTO, VERDE, formatoFecha, soloImprimible } from "./informe-pdf"
import type { FilaPago, FiltrosPagos, ResumenPagos } from "@/lib/pagos/listado"

const formatoPesos = (n: number) => `$ ${n.toLocaleString("es-AR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`

const ACLARACION = "Comprobante interno de MemoPsy. No válido como factura."

interface Base {
  pdf: PDFDocument
  normal: PDFFont
  negrita: PDFFont
  logo: PDFImage | null
}

async function crearBase(titulo: string): Promise<Base> {
  const pdf = await PDFDocument.create()
  pdf.setTitle(`${titulo} - MemoPsy`)
  pdf.setCreator("MemoPsy")
  pdf.setProducer("MemoPsy")
  const normal = await pdf.embedFont(StandardFonts.Helvetica)
  const negrita = await pdf.embedFont(StandardFonts.HelveticaBold)
  let logo: PDFImage | null = null
  try {
    logo = await pdf.embedPng(await readFile(path.join(process.cwd(), "public", "memopsy-logo.png")))
  } catch {
    logo = null
  }
  return { pdf, normal, negrita, logo }
}

const escribir = (pagina: PDFPage, texto: string, x: number, y: number, tam: number, fuente: PDFFont, color = TEXTO) =>
  pagina.drawText(soloImprimible(texto, fuente), { x, y, size: tam, font: fuente, color })

const alDerecha = (pagina: PDFPage, texto: string, xDerecho: number, y: number, tam: number, fuente: PDFFont, color = TEXTO) => {
  const t = soloImprimible(texto, fuente)
  pagina.drawText(t, { x: xDerecho - fuente.widthOfTextAtSize(t, tam), y, size: tam, font: fuente, color })
}

// Recorta un texto para que entre en un ancho (agrega "…")
function recortar(texto: string, fuente: PDFFont, tam: number, ancho: number): string {
  let t = soloImprimible(texto, fuente)
  if (fuente.widthOfTextAtSize(t, tam) <= ancho) return t
  while (t.length > 1 && fuente.widthOfTextAtSize(`${t}...`, tam) > ancho) t = t.slice(0, -1)
  return `${t}...`
}

// Membrete con logo, subtítulo y fecha; devuelve la altura donde sigue el contenido
function membrete(b: Base, pagina: PDFPage, subtitulo: string, derecha: string, ancho: number, alto: number): number {
  let y = alto - MARGEN
  if (b.logo) {
    const h = 46
    pagina.drawImage(b.logo, { x: MARGEN, y: y - h + 6, width: (b.logo.width / b.logo.height) * h, height: h })
  }
  const x = MARGEN + (b.logo ? 50 : 0)
  escribir(pagina, "MemoPsy", x, y - 14, 20, b.negrita, VERDE)
  escribir(pagina, subtitulo, x, y - 32, 11, b.normal, GRIS)
  alDerecha(pagina, derecha, ancho - MARGEN, y - 14, 10, b.normal, GRIS)
  y -= 50
  pagina.drawRectangle({ x: MARGEN, y, width: ancho - MARGEN * 2, height: 3, color: DORADO })
  return y - 30
}

function pie(b: Base, pagina: PDFPage, texto: string, ancho: number) {
  pagina.drawLine({ start: { x: MARGEN, y: MARGEN + 22 }, end: { x: ancho - MARGEN, y: MARGEN + 22 }, thickness: 0.6, color: LINEA })
  escribir(pagina, texto, MARGEN, MARGEN + 8, 8.5, b.normal, GRIS)
}

const nombre = (p: { nombre: string; apellido: string } | null) => (p ? `${p.nombre} ${p.apellido}` : "-")

// ---------- Comprobante de un pago ----------
export async function generarPdfComprobantePago(pago: FilaPago, generadoPor: string): Promise<Uint8Array> {
  const b = await crearBase(`Comprobante de pago N.º ${pago.numero}`)
  const pagina = b.pdf.addPage([A4.ancho, A4.alto])
  let y = membrete(b, pagina, "Comprobante de pago", `Emitido: ${formatoFecha(new Date())}`, A4.ancho, A4.alto)

  escribir(pagina, `Comprobante de pago N.º ${pago.numero}`, MARGEN, y, 16, b.negrita, VERDE)
  y -= 34

  // Recuadro con el importe
  const altoCaja = 58
  pagina.drawRectangle({ x: MARGEN, y: y - altoCaja + 14, width: ANCHO_UTIL, height: altoCaja, color: rgb(0.96, 0.95, 0.91), borderColor: DORADO, borderWidth: 1 })
  escribir(pagina, "Importe", MARGEN + 14, y - 6, 10, b.normal, GRIS)
  escribir(pagina, pago.monto != null ? formatoPesos(pago.monto) : "Sin importe cargado", MARGEN + 14, y - 28, 18, b.negrita, VERDE)
  alDerecha(pagina, "PAGADO", A4.ancho - MARGEN - 14, y - 18, 14, b.negrita, rgb(0.06, 0.5, 0.35))
  y -= altoCaja + 18

  const seccion = (titulo: string, filas: [string, string][]) => {
    escribir(pagina, titulo, MARGEN, y, 12, b.negrita, VERDE)
    y -= 20
    for (const [rotulo, valor] of filas) {
      escribir(pagina, rotulo, MARGEN, y, 10.5, b.negrita, GRIS)
      escribir(pagina, recortar(valor, b.normal, 10.5, ANCHO_UTIL - 150), MARGEN + 150, y, 10.5, b.normal)
      y -= 17
    }
    y -= 6
    pagina.drawLine({ start: { x: MARGEN, y: y + 6 }, end: { x: A4.ancho - MARGEN, y: y + 6 }, thickness: 0.6, color: LINEA })
    y -= 16
  }

  seccion("Datos del pago", [
    ["Medio de pago", pago.medio ?? "-"],
    ...(pago.comprobante ? ([["N.º de operación", pago.comprobante]] as [string, string][]) : []),
    ["Fecha del registro", pago.fechaPago ? formatoFecha(pago.fechaPago) : "-"],
    ["Registrado por", pago.registradoPor ?? "-"],
  ])
  seccion("Sesión", [
    ["Paciente", nombre(pago.paciente)],
    ...(pago.paciente?.dni ? ([["DNI", pago.paciente.dni]] as [string, string][]) : []),
    ["Obra social", pago.paciente?.obraSocial && pago.paciente.obraSocial.toLowerCase() !== "particular" ? pago.paciente.obraSocial : "Particular"],
    ["Profesional", pago.psicologo ? `Lic. ${nombre(pago.psicologo)}` : "-"],
    ...(pago.psicologo?.matricula ? ([["Matrícula", pago.psicologo.matricula]] as [string, string][]) : []),
    ["Fecha y hora", formatoFecha(pago.fechaTurno)],
    ["Modalidad", pago.modalidad ?? "-"],
  ])

  escribir(pagina, ACLARACION, MARGEN, y, 9.5, b.negrita, GRIS)
  y -= 14
  escribir(pagina, "El número de operación permite verificar el cobro en el resumen del banco o de la billetera virtual.", MARGEN, y, 9, b.normal, GRIS)

  pie(b, pagina, `Generado por ${generadoPor} el ${formatoFecha(new Date())} · MemoPsy`, A4.ancho)
  return b.pdf.save()
}

// ---------- Lista de pagos ----------
export async function generarPdfListaPagos(d: {
  filtros: FiltrosPagos
  filas: FilaPago[]
  resumen: ResumenPagos
  generadoPor: string
}): Promise<Uint8Array> {
  const b = await crearBase("Pagos de las sesiones")
  // Apaisada: entran todas las columnas
  const ancho = A4.alto
  const alto = A4.ancho
  const util = ancho - MARGEN * 2
  const periodo = `Del ${formatoFecha(d.filtros.desde + "T12:00:00", false)} al ${formatoFecha(d.filtros.hasta + "T12:00:00", false)}`
  const titulo = d.filtros.estado === "pendientes" ? "Turnos sin pagar" : d.filtros.estado === "todos" ? "Pagos y pendientes" : "Pagos registrados"

  let pagina = b.pdf.addPage([ancho, alto])
  let y = membrete(b, pagina, titulo, periodo, ancho, alto)

  // Resumen
  const r = d.resumen
  escribir(pagina, `${r.cantidadPagados} pagos · Total cobrado ${formatoPesos(r.totalCobrado)}`, MARGEN, y, 13, b.negrita, VERDE)
  y -= 18
  const porMedio = r.porMedio.map((m) => `${m.medio}: ${formatoPesos(m.total)} (${m.cantidad})`).join("   ·   ")
  if (porMedio) {
    escribir(pagina, recortar(porMedio, b.normal, 10, util), MARGEN, y, 10, b.normal, GRIS)
    y -= 15
  }
  if (r.pendientesRealizados > 0) {
    escribir(pagina, `Turnos ya realizados sin pagar: ${r.pendientesRealizados}`, MARGEN, y, 10, b.normal, rgb(0.7, 0.45, 0.05))
    y -= 15
  }
  y -= 10

  // Columnas: [título, ancho relativo, alineación]
  const columnas: [string, number, "izq" | "der"][] = [
    ["N.º", 0.07, "izq"],
    ["Turno", 0.12, "izq"],
    ["Paciente", 0.15, "izq"],
    ["Profesional", 0.14, "izq"],
    ["Medio", 0.1, "izq"],
    ["Monto", 0.1, "der"],
    ["N.º operación", 0.12, "izq"],
    ["Registrado por", 0.2, "izq"],
  ]
  const xs: number[] = []
  columnas.reduce((x, [, w]) => (xs.push(x), x + w * util), MARGEN)
  const anchoCol = (i: number) => columnas[i][1] * util - 6

  const encabezado = () => {
    pagina.drawRectangle({ x: MARGEN, y: y - 5, width: util, height: 18, color: VERDE })
    columnas.forEach(([t, , al], i) =>
      al === "der"
        ? alDerecha(pagina, t, xs[i] + anchoCol(i), y, 9, b.negrita, rgb(1, 1, 1))
        : escribir(pagina, t, xs[i] + 2, y, 9, b.negrita, rgb(1, 1, 1)),
    )
    y -= 20
  }
  encabezado()

  if (d.filas.length === 0) {
    escribir(pagina, "No hay pagos con estos filtros.", MARGEN + 2, y, 10, b.normal, GRIS)
  }
  d.filas.forEach((f, n) => {
    if (y < MARGEN + PIE - 20) {
      pie(b, pagina, `${titulo} · ${periodo} · Generado por ${d.generadoPor}`, ancho)
      pagina = b.pdf.addPage([ancho, alto])
      y = alto - MARGEN
      encabezado()
    }
    if (n % 2 === 1) pagina.drawRectangle({ x: MARGEN, y: y - 4, width: util, height: 16, color: rgb(0.96, 0.96, 0.95) })
    const valores = [
      f.numero,
      formatoFecha(f.fechaTurno),
      nombre(f.paciente),
      f.psicologo ? nombre(f.psicologo) : "-",
      f.estadoPago === "Pagado" ? (f.medio ?? "-") : "Pendiente",
      f.monto != null && f.estadoPago === "Pagado" ? formatoPesos(f.monto) : "-",
      f.comprobante ?? "-",
      f.registradoPor ?? "-",
    ]
    valores.forEach((v, i) =>
      columnas[i][2] === "der"
        ? alDerecha(pagina, v, xs[i] + anchoCol(i), y, 8.5, b.normal)
        : escribir(pagina, recortar(v, b.normal, 8.5, anchoCol(i)), xs[i] + 2, y, 8.5, b.normal),
    )
    y -= 16
  })

  pie(b, pagina, `${titulo} · ${periodo} · Generado por ${d.generadoPor} el ${formatoFecha(new Date())} · ${ACLARACION}`, ancho)
  return b.pdf.save()
}
