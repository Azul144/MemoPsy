"use client"

import { useState, useEffect, useMemo, type ChangeEvent } from "react"
import { useSession } from "next-auth/react"
import EncabezadoPagina from "@/components/sistema/EncabezadoPagina";
import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { TypographyP } from '@/components/ui/typography';
import { Users, Shield, Edit3, Trash2, Search, AlertCircle, Loader2 } from "lucide-react"
import { avisoExito, avisoError, confirmar } from "@/lib/avisos";

interface PerfilActionPermissions {
  canView: boolean
  canEdit: boolean
  canDelete: boolean
  canRegister: boolean
  canAssign: boolean
}

interface PermisoInfo {
  id: string
  nombre: string
  modulo: string
}

interface PerfilCompleto {
  id: string
  nombre: string
  descripcion: string
  fechaCreacion: Date
  permisos: PermisoInfo[]
  usuariosCount: number
}

export default function ListarPerfilesPage() {
  const { data: session, status } = useSession()
  const router = useRouter()

  const [perfiles, setPerfiles] = useState<PerfilCompleto[]>([])
  const [searchTerm, setSearchTerm] = useState("")
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const [perfilActionPermissions, setPerfilActionPermissions] = useState<PerfilActionPermissions>({
    canView: false,
    canEdit: false,
    canDelete: false,
    canRegister: false,
    canAssign: false,
  })

  useEffect(() => {
    if (status === "loading") return

    if (status === "unauthenticated") {
      router.push("/login")
      return
    }

    let canViewPerfiles = false
    if (session?.user?.permisos) {
      const userPermissions = session.user.permisos.map((p: any) => p.nombre)

      canViewPerfiles = userPermissions.includes("Ver Perfiles")
      setPerfilActionPermissions({
        canView: canViewPerfiles,
        canEdit: userPermissions.includes("Editar Perfil"),
        canDelete: userPermissions.includes("Eliminar Perfil"),
        canRegister: userPermissions.includes("Registrar Perfil"),
        canAssign: userPermissions.includes("Asignar Perfil"),
      })

      if (!canViewPerfiles) {
        setError("No tenés permiso para ver la lista de perfiles.")
        setIsLoading(false)
      }
    } else if (status === "authenticated" && !session?.user?.permisos) {
      setError("No se pudieron verificar los permisos del usuario.")
      setIsLoading(false)
    }

    if (canViewPerfiles) {
      fetchPerfiles()
    }
  }, [session, status, router])

  const fetchPerfiles = async () => {
    setIsLoading(true)
    setError(null)

    try {
      const response = await fetch("/api/perfiles")
      if (!response.ok) {
        let errorMessage = `Error ${response.status}: Fallo al obtener la lista de perfiles`
        try {
          const errorData = await response.json()
          errorMessage = errorData.message || errorMessage
        } catch {
          /* La respuesta no era JSON */
        }
        throw new Error(errorMessage)
      }

      const perfilesData: PerfilCompleto[] = await response.json()
      setPerfiles(perfilesData)
    } catch (err: any) {
      console.error("Error al cargar perfiles:", err)
      setError(err.message || "Ocurrió un error al cargar los perfiles.")
      setPerfiles([])
    } finally {
      setIsLoading(false)
    }
  }

  const filteredPerfiles = useMemo(() => {
    if (!searchTerm) return perfiles
    const searchTermLower = searchTerm.toLowerCase()
    return perfiles.filter(
      (perfil) =>
        perfil.nombre.toLowerCase().includes(searchTermLower) ||
        perfil.descripcion.toLowerCase().includes(searchTermLower) ||
        perfil.permisos.some(
          (permiso) =>
            permiso.nombre.toLowerCase().includes(searchTermLower) ||
            permiso.modulo.toLowerCase().includes(searchTermLower),
        ),
    )
  }, [perfiles, searchTerm])

  const handleEdit = (perfilId: string) => {
    router.push(`/perfiles/editar/${perfilId}`)
  }

  const handleDelete = async (perfilId: string, perfilNombre: string) => {
    if (
      !await confirmar(`¿Seguro que querés eliminar el perfil "${perfilNombre}"? No se puede deshacer.`)
    )
      return

    try {
      const response = await fetch(`/api/perfiles/${perfilId}`, {
        method: "DELETE",
      })

      if (!response.ok) {
        const errorData = await response.json()
        throw new Error(errorData.message || "Error al eliminar el perfil")
      }

      setPerfiles((prevPerfiles) => prevPerfiles.filter((p) => p.id !== perfilId))
      avisoExito(`Perfil "${perfilNombre}" eliminado correctamente.`)
    } catch (err: any) {
      avisoError(err.message || "No se pudo eliminar el perfil.")
    }
  }


  const modulosDe = (perfil: PerfilCompleto) =>
    Object.entries(
      perfil.permisos.reduce(
        (acc, permiso) => {
          acc[permiso.modulo] = (acc[permiso.modulo] ?? 0) + 1
          return acc
        },
        {} as Record<string, number>,
      ),
    ).sort(([x], [y]) => x.localeCompare(y, "es"))

  const tarjetaPerfil = (perfil: PerfilCompleto) => {
    const modulos = modulosDe(perfil)
    const usuarios = perfil.usuariosCount
    return (
      <li
        key={perfil.id}
        className="flex flex-col rounded-3xl border border-borde bg-card p-5 shadow-lg shadow-black/20 transition-colors hover:border-borde-fuerte"
      >
        <div className="flex items-start gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/15 text-primary">
            <Shield className="h-5 w-5" />
          </span>
          <div className="min-w-0 flex-1">
            <h3 className="text-lg font-semibold leading-tight text-foreground">{perfil.nombre}</h3>
            {perfil.descripcion && <p className="mt-1 text-sm leading-snug text-suave">{perfil.descripcion}</p>}
          </div>
        </div>

        <div className="mt-4 flex-1">
          <p className="mb-2 text-xs font-medium uppercase tracking-wide text-tenue">
            {perfil.permisos.length} {perfil.permisos.length === 1 ? "permiso" : "permisos"}
          </p>
          {modulos.length === 0 ? (
            <span className="text-sm text-tenue">Sin permisos asignados</span>
          ) : (
            <div className="flex flex-wrap gap-1.5">
              {modulos.map(([modulo, cantidad]) => (
                <span
                  key={modulo}
                  className="inline-flex items-center gap-1.5 rounded-full border border-borde bg-superficie px-2.5 py-1 text-xs text-suave"
                >
                  {modulo}
                  <span className="font-semibold" style={{ color: "var(--dorado)" }}>{cantidad}</span>
                </span>
              ))}
            </div>
          )}
        </div>

        <div className="mt-5 flex items-center justify-between gap-3 border-t border-borde pt-4">
          <span className="flex items-center gap-1.5 text-sm text-tenue" title={`Creado el ${new Date(perfil.fechaCreacion).toLocaleDateString("es-AR")}`}>
            <Users className="h-4 w-4" />
            {usuarios} {usuarios === 1 ? "usuario" : "usuarios"}
          </span>
          <div className="flex items-center gap-1">
            {perfilActionPermissions.canEdit && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => handleEdit(perfil.id)}
                className="border-borde-fuerte text-suave hover:bg-superficie hover:text-foreground"
              >
                <Edit3 className="mr-1.5 h-4 w-4" /> Editar
              </Button>
            )}
            {perfilActionPermissions.canDelete && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => handleDelete(perfil.id, perfil.nombre)}
                className="h-9 w-9 p-0 text-tenue hover:bg-red-500/15 hover:text-peligro"
                title={`Eliminar ${perfil.nombre}`}
              >
                <span className="sr-only">Eliminar {perfil.nombre}</span>
                <Trash2 className="h-4 w-4" />
              </Button>
            )}
          </div>
        </div>
      </li>
    )
  }

  if (status === "loading" && isLoading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen p-4" style={{ backgroundColor: "var(--background)" }}>
                  <Loader2 className="h-16 w-16 animate-spin text-dorado mb-4" />
                  <TypographyP className="text-foreground">Cargando...</TypographyP>
      </div>
    )
  }

  if (!perfilActionPermissions.canView && !isLoading) {
    return (
      <div className="min-h-screen">
        <main className="mx-auto w-full max-w-6xl px-6 py-10 text-center">
          <AlertCircle className="w-16 h-16 mx-auto mb-6 text-peligro" />
          <h1 className="text-3xl font-bold text-peligro mb-4">Acceso Denegado</h1>
          <p className="text-suave mb-6">{error || "No tenés permiso para ver esta página."}</p>
          <Button onClick={() => router.push("/perfiles")} style={{ backgroundColor: "var(--primary)", color: "var(--primary-foreground)" }}>
            Volver a Perfiles
          </Button>
        </main>
      </div>
    )
  }

  return (
    <div className="min-h-screen">
      <main className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 sm:py-10">
        <EncabezadoPagina titulo="Perfiles" descripcion="Perfiles del sistema y los permisos de cada uno." volverA="/perfiles" textoVolver="Volver a Perfiles" />

        <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative w-full sm:max-w-md">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-tenue" />
            <Input
              type="text"
              placeholder="Buscar por nombre, descripción o permiso..."
              value={searchTerm}
              onChange={(e: ChangeEvent<HTMLInputElement>) => setSearchTerm(e.target.value)}
              className="border-borde-fuerte bg-superficie pl-9 text-foreground"
            />
          </div>
          {!isLoading && !error && (
            <span className="text-sm text-tenue">
              {filteredPerfiles.length === perfiles.length
                ? `${perfiles.length} ${perfiles.length === 1 ? "perfil" : "perfiles"}`
                : `${filteredPerfiles.length} de ${perfiles.length} perfiles`}
            </span>
          )}
        </div>

        {isLoading && perfilActionPermissions.canView ? (
          <div className="flex items-center justify-center gap-2 py-16 text-suave">
            <Loader2 className="h-5 w-5 animate-spin" /> Cargando perfiles...
          </div>
        ) : error ? (
          <div className="rounded-2xl border border-red-500/40 bg-red-500/10 p-6 text-center text-peligro">
            <AlertCircle className="mx-auto mb-2 h-8 w-8" /> {error}
          </div>
        ) : !filteredPerfiles.length ? (
          <div className="rounded-2xl border border-borde bg-card p-10 text-center text-tenue">
            {searchTerm ? "Ningún perfil coincide con la búsqueda." : "No hay perfiles registrados en el sistema."}
          </div>
        ) : (
          <ul className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">{filteredPerfiles.map(tarjetaPerfil)}</ul>
        )}
      </main>
    </div>
  )
}
