"use client"
// RF 3.5 - Pagos de las sesiones: lista con filtros, totales del período,
// comprobante de cada pago y descarga de la lista en PDF.
// Recepción ve todo el consultorio; el psicólogo, solo sus turnos (lo filtra el servidor).

import { useCallback, useEffect, useMemo, useState } from "react"
import { format, parseISO } from "date-fns"
import { AlertCircle, Download, FileText, Filter, Loader2, Wallet, XCircle } from "lucide-react"
import EncabezadoPagina from "@/components/sistema/EncabezadoPagina"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { cn } from "@/lib/utils"

interface Fila {
  sesionId: string
  numero: string
  fechaTurno: string
  modalidad: string | null
  paciente: { nombre: string; apellido: string; dni: string | null; obraSocial: string | null } | null
  psicologo: { id: string; nombre: string; apellido: string } | null
  estadoPago: string
  medio: string | null
  monto: number | null
  comprobante: string | null
  registradoPor: string | null
  fechaPago: string | null
}

interface Resumen {
  cantidadPagados: number
  totalCobrado: number
  porMedio: { medio: string; cantidad: number; total: number }[]
  pendientesRealizados: number
}

interface Filtros {
  desde: string
  hasta: string
  estado: "pagados" | "pendientes" | "todos"
  medio: string
  psicologo: string
  paciente: string
}

const TODOS = "__todos__"
const campo = "bg-background text-foreground border-borde-fuerte"
const claseItem = "text-texto-2 cursor-pointer"

function mesEnCurso(): Pick<Filtros, "desde" | "hasta"> {
  const hoy = new Date()
  const primero = new Date(hoy.getFullYear(), hoy.getMonth(), 1)
  const ultimo = new Date(hoy.getFullYear(), hoy.getMonth() + 1, 0)
  return { desde: format(primero, "yyyy-MM-dd"), hasta: format(ultimo, "yyyy-MM-dd") }
}

const pesos = (n: number) => `$ ${n.toLocaleString("es-AR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
const nombre = (p: { nombre: string; apellido: string } | null) => (p ? `${p.nombre} ${p.apellido}` : "—")

function aParametros(f: Filtros) {
  const p = new URLSearchParams({ desde: f.desde, hasta: f.hasta, estado: f.estado })
  if (f.medio) p.set("medio", f.medio)
  if (f.psicologo) p.set("psicologo", f.psicologo)
  if (f.paciente.trim()) p.set("paciente", f.paciente.trim())
  return p.toString()
}

export default function PagosPage() {
  const inicial: Filtros = { ...mesEnCurso(), estado: "pagados", medio: "", psicologo: "", paciente: "" }
  const [borrador, setBorrador] = useState<Filtros>(inicial)
  const [filtros, setFiltros] = useState<Filtros>(inicial)
  const [filas, setFilas] = useState<Fila[]>([])
  const [resumen, setResumen] = useState<Resumen | null>(null)
  const [verTodo, setVerTodo] = useState(false)
  const [medios, setMedios] = useState<{ id: string; descripcion: string }[]>([])
  const [psicologos, setPsicologos] = useState<{ id: string; persona: { nombre: string; apellido: string } }[]>([])
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    fetch("/api/medios-de-pago")
      .then((r) => (r.ok ? r.json() : []))
      .then((d) => setMedios(Array.isArray(d) ? d : d.data ?? []))
      .catch(() => setMedios([]))
  }, [])

  // El filtro por profesional solo tiene sentido para recepción
  useEffect(() => {
    if (!verTodo || psicologos.length) return
    fetch("/api/psicologos")
      .then((r) => (r.ok ? r.json() : []))
      .then((d) => setPsicologos(Array.isArray(d) ? d : []))
      .catch(() => setPsicologos([]))
  }, [verTodo, psicologos.length])

  const consulta = useMemo(() => aParametros(filtros), [filtros])

  const cargar = useCallback(async () => {
    setCargando(true)
    setError(null)
    try {
      const res = await fetch(`/api/pagos?${consulta}`)
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || "No se pudieron cargar los pagos")
      setFilas(data.filas)
      setResumen(data.resumen)
      setVerTodo(!!data.verTodo)
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudieron cargar los pagos")
      setFilas([])
      setResumen(null)
    } finally {
      setCargando(false)
    }
  }, [consulta])

  useEffect(() => {
    cargar()
  }, [cargar])

  const aplicar = () => setFiltros(borrador)
  const limpiar = () => {
    setBorrador(inicial)
    setFiltros(inicial)
  }
  const cambiados =
    filtros.estado !== "pagados" || !!filtros.medio || !!filtros.psicologo || !!filtros.paciente ||
    filtros.desde !== inicial.desde || filtros.hasta !== inicial.hasta

  const botonComprobante = (f: Fila, chico = false) =>
    f.estadoPago === "Pagado" ? (
      <Button asChild variant="outline" size="sm" className={cn("border-dorado/60 text-dorado", chico && "h-8")}>
        <a href={`/api/pagos/${f.sesionId}/comprobante`}>
          <FileText className="mr-1 h-4 w-4" /> Comprobante
        </a>
      </Button>
    ) : null

  const etiquetaEstado = (f: Fila) => (
    <Badge variant="outline" className={cn("text-xs", f.estadoPago === "Pagado" ? "border-emerald-500 text-exito" : "border-amber-400 text-aviso")}>
      {f.estadoPago}
    </Badge>
  )

  return (
    <div className="min-h-screen">
      <main className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 sm:py-10">
        <EncabezadoPagina
          titulo="Pagos"
          descripcion={
            verTodo
              ? "Pagos de las sesiones de todo el consultorio, con su comprobante y quién los registró."
              : "Pagos de tus sesiones, con su comprobante y quién los registró."
          }
          volverA="/welcome"
          textoVolver="Volver al inicio"
        >
          <Button asChild style={{ backgroundColor: "var(--primary)", color: "var(--primary-foreground)" }}>
            <a href={`/api/pagos/pdf?${consulta}`}>
              <Download className="mr-2 h-4 w-4" /> Descargar PDF
            </a>
          </Button>
        </EncabezadoPagina>

        {/* Filtros */}
        <div className="mb-6 rounded-2xl border border-foreground/10 bg-background p-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-6">
            <div className="space-y-1.5">
              <Label htmlFor="pag-desde" className="text-suave">Desde</Label>
              <Input id="pag-desde" type="date" value={borrador.desde} onChange={(e) => setBorrador({ ...borrador, desde: e.target.value })} className={campo} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="pag-hasta" className="text-suave">Hasta</Label>
              <Input id="pag-hasta" type="date" value={borrador.hasta} onChange={(e) => setBorrador({ ...borrador, hasta: e.target.value })} className={campo} />
            </div>
            <div className="space-y-1.5">
              <Label className="text-suave">Estado</Label>
              <Select value={borrador.estado} onValueChange={(v) => setBorrador({ ...borrador, estado: v as Filtros["estado"] })}>
                <SelectTrigger className={cn(campo, "w-full")}><SelectValue /></SelectTrigger>
                <SelectContent className="bg-card text-foreground border-borde-fuerte">
                  <SelectItem value="pagados" className={claseItem}>Pagados</SelectItem>
                  <SelectItem value="pendientes" className={claseItem}>Sin pagar</SelectItem>
                  <SelectItem value="todos" className={claseItem}>Todos</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label className="text-suave">Medio de pago</Label>
              <Select
                value={borrador.medio || TODOS}
                onValueChange={(v) => setBorrador({ ...borrador, medio: v === TODOS ? "" : v })}
                disabled={borrador.estado === "pendientes"}
              >
                <SelectTrigger className={cn(campo, "w-full")}><SelectValue /></SelectTrigger>
                <SelectContent className="bg-card text-foreground border-borde-fuerte">
                  <SelectItem value={TODOS} className={claseItem}>Todos</SelectItem>
                  {medios.map((m) => (
                    <SelectItem key={m.id} value={String(m.id)} className={claseItem}>{m.descripcion}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            {verTodo && (
              <div className="space-y-1.5">
                <Label className="text-suave">Profesional</Label>
                <Select value={borrador.psicologo || TODOS} onValueChange={(v) => setBorrador({ ...borrador, psicologo: v === TODOS ? "" : v })}>
                  <SelectTrigger className={cn(campo, "w-full")}><SelectValue /></SelectTrigger>
                  <SelectContent className="bg-card text-foreground border-borde-fuerte">
                    <SelectItem value={TODOS} className={claseItem}>Todos</SelectItem>
                    {psicologos.map((p) => (
                      <SelectItem key={p.id} value={String(p.id)} className={claseItem}>
                        {p.persona.nombre} {p.persona.apellido}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}
            <div className="space-y-1.5">
              <Label htmlFor="pag-paciente" className="text-suave">Paciente</Label>
              <Input
                id="pag-paciente"
                value={borrador.paciente}
                onChange={(e) => setBorrador({ ...borrador, paciente: e.target.value })}
                onKeyDown={(e) => e.key === "Enter" && aplicar()}
                placeholder="Nombre o DNI"
                className={campo}
              />
            </div>
            <div className="flex items-end gap-2 sm:col-span-2 lg:col-span-6">
              <Button onClick={aplicar} style={{ backgroundColor: "var(--primary)", color: "var(--primary-foreground)" }}>
                <Filter className="mr-2 h-4 w-4" /> Filtrar
              </Button>
              {cambiados && (
                <Button variant="outline" onClick={limpiar} className="border-red-500 text-peligro hover:bg-red-500 hover:text-[#ffffff]">
                  <XCircle className="mr-2 h-4 w-4" /> Volver al mes actual
                </Button>
              )}
            </div>
          </div>
        </div>

        {/* Totales del período */}
        {resumen && !cargando && (
          <div className="mb-6 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-xl border border-borde p-4" style={{ backgroundColor: "var(--card)" }}>
              <p className="text-sm text-suave">Total cobrado</p>
              <p className="mt-1 text-2xl font-semibold text-dorado">{pesos(resumen.totalCobrado)}</p>
              <p className="text-xs text-tenue">{resumen.cantidadPagados} pago(s)</p>
            </div>
            <div className="rounded-xl border border-borde p-4 sm:col-span-1 lg:col-span-2" style={{ backgroundColor: "var(--card)" }}>
              <p className="text-sm text-suave">Por medio de pago</p>
              {resumen.porMedio.length === 0 ? (
                <p className="mt-1 text-sm text-tenue">Sin pagos en el período.</p>
              ) : (
                <ul className="mt-1 grid grid-cols-1 gap-x-6 gap-y-1 sm:grid-cols-2">
                  {resumen.porMedio.map((m) => (
                    <li key={m.medio} className="flex justify-between gap-3 text-sm">
                      <span className="text-texto-2">{m.medio} <span className="text-tenue">({m.cantidad})</span></span>
                      <span className="text-foreground">{pesos(m.total)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
            <div className="rounded-xl border border-borde p-4" style={{ backgroundColor: "var(--card)" }}>
              <p className="text-sm text-suave">Turnos ya hechos sin pagar</p>
              <p className={cn("mt-1 text-2xl font-semibold", resumen.pendientesRealizados ? "text-aviso" : "text-exito")}>
                {resumen.pendientesRealizados}
              </p>
              {filtros.estado === "pagados" && resumen.pendientesRealizados > 0 && (
                <button
                  type="button"
                  className="text-xs text-dorado underline-offset-2 hover:underline"
                  onClick={() => {
                    const f = { ...filtros, estado: "pendientes" as const, medio: "" }
                    setBorrador(f)
                    setFiltros(f)
                  }}
                >
                  Ver cuáles
                </button>
              )}
            </div>
          </div>
        )}

        {cargando ? (
          <div className="flex items-center justify-center gap-2 py-12 text-suave">
            <Loader2 className="h-5 w-5 animate-spin text-dorado" /> Cargando pagos...
          </div>
        ) : error ? (
          <div className="rounded-md bg-red-500/10 p-6 text-center text-peligro">
            <AlertCircle className="mx-auto mb-2 h-8 w-8" /> {error}
          </div>
        ) : filas.length === 0 ? (
          <div className="rounded-md bg-background p-8 text-center text-tenue">
            <Wallet className="mx-auto mb-2 h-8 w-8" />
            {filtros.estado === "pendientes" ? "No hay turnos sin pagar en este período." : "No hay pagos registrados con estos filtros."}
          </div>
        ) : (
          <>
            {/* Celular y tablet: una tarjeta por pago */}
            <ul className="space-y-3 lg:hidden">
              {filas.map((f) => (
                <li key={f.sesionId} className="rounded-xl border border-borde p-4 shadow-sm" style={{ backgroundColor: "var(--card)" }}>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    {etiquetaEstado(f)}
                    <span className="text-sm text-tenue">N.º {f.numero}</span>
                  </div>
                  <p className="mt-2 font-medium text-texto-2">{nombre(f.paciente)}</p>
                  <p className="text-sm text-suave">
                    {format(parseISO(f.fechaTurno), "dd/MM/yyyy HH:mm")}
                    {verTodo && f.psicologo && ` · ${nombre(f.psicologo)}`}
                  </p>
                  {f.estadoPago === "Pagado" && (
                    <p className="mt-1 text-sm text-suave">
                      {f.medio}
                      {f.monto != null && ` · ${pesos(f.monto)}`}
                      {f.comprobante && <> · Comprobante <span className="font-mono text-foreground">{f.comprobante}</span></>}
                    </p>
                  )}
                  {f.registradoPor && <p className="text-xs text-tenue">Registrado por {f.registradoPor}</p>}
                  {f.estadoPago === "Pagado" && <div className="mt-3">{botonComprobante(f, true)}</div>}
                </li>
              ))}
            </ul>

            {/* Computadora: tabla */}
            <div className="hidden rounded-xl border border-borde shadow lg:block" style={{ backgroundColor: "var(--card)" }}>
              <Table className="text-sm">
                <TableHeader>
                  <TableRow className="border-b border-borde">
                    <TableHead className="px-3 py-3 font-semibold text-foreground">N.º</TableHead>
                    <TableHead className="px-3 py-3 font-semibold text-foreground">Turno</TableHead>
                    <TableHead className="px-3 py-3 font-semibold text-foreground">Paciente</TableHead>
                    {verTodo && <TableHead className="px-3 py-3 font-semibold text-foreground">Profesional</TableHead>}
                    <TableHead className="px-3 py-3 font-semibold text-foreground">Pago</TableHead>
                    <TableHead className="px-3 py-3 text-right font-semibold text-foreground">Monto</TableHead>
                    <TableHead className="px-3 py-3 font-semibold text-foreground">N.º operación</TableHead>
                    <TableHead className="px-3 py-3 font-semibold text-foreground">Registrado por</TableHead>
                    <TableHead className="px-3 py-3" />
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filas.map((f) => (
                    <TableRow key={f.sesionId} className="border-b border-borde hover:bg-background">
                      <TableCell className="px-3 py-3 font-mono text-tenue">{f.numero}</TableCell>
                      <TableCell className="px-3 py-3 text-suave">
                        <p>{format(parseISO(f.fechaTurno), "dd/MM/yyyy")}</p>
                        <p className="text-xs text-tenue">{format(parseISO(f.fechaTurno), "HH:mm")} · {f.modalidad}</p>
                      </TableCell>
                      <TableCell className="px-3 py-3 whitespace-normal text-texto-2">{nombre(f.paciente)}</TableCell>
                      {verTodo && <TableCell className="px-3 py-3 whitespace-normal text-suave">{nombre(f.psicologo)}</TableCell>}
                      <TableCell className="px-3 py-3">
                        {etiquetaEstado(f)}
                        {f.medio && <p className="mt-1 text-xs text-suave">{f.medio}</p>}
                      </TableCell>
                      <TableCell className="px-3 py-3 text-right text-foreground">
                        {f.monto != null && f.estadoPago === "Pagado" ? pesos(f.monto) : "—"}
                      </TableCell>
                      <TableCell className="px-3 py-3 font-mono text-foreground">{f.comprobante ?? <span className="text-tenue">—</span>}</TableCell>
                      <TableCell className="px-3 py-3 whitespace-normal text-xs text-suave">
                        {f.registradoPor ?? <span className="text-tenue">—</span>}
                        {f.fechaPago && f.registradoPor && <p className="text-tenue">{format(parseISO(f.fechaPago), "dd/MM/yyyy HH:mm")}</p>}
                      </TableCell>
                      <TableCell className="px-3 py-3 text-right">{botonComprobante(f, true)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </>
        )}
      </main>
    </div>
  )
}
