"use client"

import { useState, useEffect, useMemo, type ChangeEvent } from "react"
import { useSession } from "next-auth/react"
import EncabezadoPagina from "@/components/sistema/EncabezadoPagina";
import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import { Loader2, Edit3, UserCheck, UserX, Search, AlertCircle } from "lucide-react"
import { avisoExito, avisoError, confirmar } from "@/lib/avisos";

interface UserActionPermissions {
  canView: boolean
  canEdit: boolean
  canToggleStatus: boolean
  canRegister: boolean
}

// Interfaces para los datos de la API
interface UsuarioCompleto {
  id: string
  email: string
  activo: boolean
  ultimoAcceso: Date
  perfiles: { id: string; nombre: string; descripcion: string }[]
  persona: {
    id: string
    nombre: string
    apellido: string
    dni: string
    fechaNacimiento: Date
  } | null
  psicologo: {
    id: string
    especialidad: string
    numeroLicencia: string
    obrasSociales?: { id: string; nombre: string }[]
  } | null
  paciente: {
    id: string
    obraSocial: {
      id: string
      nombre: string
      activo: boolean
    } | null
  } | null
}

// Qué puede hacer cada rol del sistema (RF 4.1 y RF 4.2). Los perfiles creados a mano muestran su descripción.
const FUNCIONES_POR_PERFIL: Record<string, string> = {
  Administrador: "Gestiona las cuentas de usuario y los perfiles, y ve la auditoría",
  "Psicólogo": "Atiende sus sesiones y escribe los informes clínicos",
  Recepcionista: "Maneja la agenda: turnos, pagos y profesionales",
  Auditor: "Consulta la auditoría, los usuarios, los perfiles y la agenda (solo lectura)",
  Paciente: "Ve sus turnos y el material que le comparte su psicólogo",
}

const COLOR_PERFIL: Record<string, string> = {
  Administrador: "border-aviso text-aviso",
  "Psicólogo": "border-info text-info",
  Recepcionista: "border-naranja text-naranja",
  Auditor: "border-borde-fuerte text-suave",
  Paciente: "border-exito text-exito",
}

// Obras sociales con las que trabaja un psicólogo, en una línea
function nombresObrasSociales(obras?: { nombre: string }[]): string {
  if (!obras || obras.length === 0) return "Sin cargar"
  return obras.map((o) => (o.nombre.trim().toLowerCase() === "particular" ? "Particular" : o.nombre)).join(", ")
}

// Perfiles de una cuenta; si no tiene ninguno cargado, se deducen de sus datos de psicólogo o paciente
function perfilesDe(user: UsuarioCompleto) {
  if (user.perfiles?.length) return user.perfiles
  const deducidos: { id: string; nombre: string; descripcion: string }[] = []
  if (user.psicologo) deducidos.push({ id: "psicologo", nombre: "Psicólogo", descripcion: "" })
  if (user.paciente) deducidos.push({ id: "paciente", nombre: "Paciente", descripcion: "" })
  return deducidos
}

export default function ListarUsuariosPage() {
  const { data: session, status } = useSession()
  const router = useRouter()

  const [usuarios, setUsuarios] = useState<UsuarioCompleto[]>([])
  const [searchTerm, setSearchTerm] = useState("")
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const [userActionPermissions, setUserActionPermissions] = useState<UserActionPermissions>({
    canView: false,
    canEdit: false,
    canToggleStatus: false,
    canRegister: false,
  })

  useEffect(() => {
    if (status === "loading") return

    if (status === "unauthenticated") {
      router.push("/login")
      return
    }

    let canViewUsers = false
    if (session?.user?.permisos) {
      const userPermissions = session.user.permisos.map((p: any) => p.nombre)

      canViewUsers = userPermissions.includes("Ver Usuarios")
      setUserActionPermissions({
        canView: canViewUsers,
        canEdit: userPermissions.includes("Editar Usuario"),
        canToggleStatus: userPermissions.includes("Eliminar Usuario"), // Maps to toggle status
        canRegister: userPermissions.includes("Registrar Usuario"),
      })

      // Filter main modules for sidebar

      if (!canViewUsers) {
        setError("No tenés permiso para ver la lista de usuarios.")
        setIsLoading(false)
      }
    } else if (status === "authenticated" && !session?.user?.permisos) {
      setError("No se pudieron verificar los permisos del usuario.")
      setIsLoading(false)
    }

    if (canViewUsers) {
      fetchUsuarios()
    }
  }, [session, status, router])

  const fetchUsuarios = async () => {
    setIsLoading(true)
    setError(null)

    try {
      const response = await fetch("/api/usuarios")
      if (!response.ok) {
        let errorMessage = `Error ${response.status}: Fallo al obtener la lista de usuarios`
        try {
          const errorData = await response.json()
          errorMessage = errorData.message || errorMessage
        } catch {
          /* La respuesta no era JSON */
        }
        throw new Error(errorMessage)
      }

      const usuariosData: UsuarioCompleto[] = await response.json()
      setUsuarios(usuariosData)
    } catch (err: any) {
      console.error("Error al cargar usuarios:", err)
      setError(err.message || "Ocurrió un error al cargar los usuarios.")
      setUsuarios([])
    } finally {
      setIsLoading(false)
    }
  }

  const filteredUsers = useMemo(() => {
    if (!searchTerm) return usuarios
    const searchTermLower = searchTerm.toLowerCase()
    return usuarios.filter(
      (user) =>
        user.persona?.nombre.toLowerCase().includes(searchTermLower) ||
        user.persona?.apellido.toLowerCase().includes(searchTermLower) ||
        user.email.toLowerCase().includes(searchTermLower) ||
        (user.perfiles ?? []).some((p) => p.nombre.toLowerCase().includes(searchTermLower)) ||
        user.persona?.dni.includes(searchTermLower) ||
        (user.psicologo?.especialidad && user.psicologo.especialidad.toLowerCase().includes(searchTermLower)) ||
        (user.psicologo?.numeroLicencia && user.psicologo.numeroLicencia.toLowerCase().includes(searchTermLower)) ||
        (user.psicologo?.obrasSociales ?? []).some((o) => o.nombre.toLowerCase().includes(searchTermLower)) ||
        (user.paciente?.obraSocial?.nombre && user.paciente.obraSocial.nombre.toLowerCase().includes(searchTermLower)),
    )
  }, [usuarios, searchTerm])

  const [filtroPerfil, setFiltroPerfil] = useState("")

  const conteoPerfiles = useMemo(() => {
    const cuenta = new Map<string, number>()
    for (const u of usuarios) for (const p of perfilesDe(u)) cuenta.set(p.nombre, (cuenta.get(p.nombre) ?? 0) + 1)
    return [...cuenta.entries()].sort(([a], [b]) => a.localeCompare(b, "es"))
  }, [usuarios])

  const visibles = useMemo(
    () => (filtroPerfil ? filteredUsers.filter((u) => perfilesDe(u).some((p) => p.nombre === filtroPerfil)) : filteredUsers),
    [filteredUsers, filtroPerfil],
  )

  const handleEdit = (userId: string) => {
    router.push(`/usuarios/editar/${userId}`)
  }

  const handleToggleStatus = async (userId: string, currentStatus: boolean) => {
    if (!await confirmar(`¿Seguro que querés ${currentStatus ? "desactivar" : "activar"} este usuario?`)) return

    try {
      const response = await fetch(`/api/usuarios/${userId}/estado`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ activo: !currentStatus }),
      })

      if (!response.ok) {
        const errorData = await response.json()
        throw new Error(errorData.message || "Error al cambiar el estado del usuario")
      }

      // Update local state to reflect change immediately
      setUsuarios((prevUsers) => prevUsers.map((u) => (u.id === userId ? { ...u, activo: !currentStatus } : u)))

      avisoExito(`Usuario ${!currentStatus ? "activado" : "desactivado"} correctamente.`)
    } catch (err: any) {
      avisoError(err.message || "No se pudo cambiar el estado del usuario.")
    }
  }

  const nombreDe = (user: UsuarioCompleto) =>
    user.persona ? `${user.persona.nombre} ${user.persona.apellido}` : "Sin datos personales"

  const funcionDe = (perfil: { nombre: string; descripcion: string }) =>
    FUNCIONES_POR_PERFIL[perfil.nombre] ?? perfil.descripcion

  const iniciales = (user: UsuarioCompleto) =>
    user.persona ? `${user.persona.nombre[0] ?? ""}${user.persona.apellido[0] ?? ""}`.toUpperCase() : user.email[0].toUpperCase()

  const tarjetaUsuario = (user: UsuarioCompleto) => {
    const perfiles = perfilesDe(user)
    const funciones = [...new Set(perfiles.map(funcionDe).filter(Boolean))]
    const datos: [string, string][] = [["DNI", user.persona?.dni || "—"]]
    if (user.psicologo) {
      datos.push(["Especialidad", user.psicologo.especialidad || "—"])
      datos.push(["Matrícula", user.psicologo.numeroLicencia || "—"])
      datos.push(["Trabaja con", nombresObrasSociales(user.psicologo.obrasSociales)])
    }
    if (user.paciente) datos.push(["Obra social", user.paciente.obraSocial?.nombre || "Sin obra social"])

    return (
      <li
        key={user.id}
        className={`flex flex-col rounded-3xl border border-borde bg-card p-5 shadow-lg shadow-black/20 transition-colors hover:border-borde-fuerte ${
          user.activo ? "" : "opacity-70"
        }`}
      >
        <div className="flex items-start gap-3">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-primary/15 text-sm font-semibold text-primary">
            {iniciales(user)}
          </span>
          <div className="min-w-0 flex-1">
            <h3 className="truncate text-base font-semibold leading-tight text-foreground">{nombreDe(user)}</h3>
            <p className="truncate text-sm text-suave" title={user.email}>{user.email}</p>
          </div>
          <span
            className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ${
              user.activo ? "bg-green-500/15 text-exito" : "bg-red-500/15 text-peligro"
            }`}
          >
            <span className={`h-1.5 w-1.5 rounded-full ${user.activo ? "bg-green-400" : "bg-red-400"}`} />
            {user.activo ? "Activo" : "Inactivo"}
          </span>
        </div>

        <div className="mt-4 flex flex-wrap gap-1.5">
          {perfiles.length === 0 ? (
            <Badge variant="outline" className="border-peligro text-peligro">Sin perfil</Badge>
          ) : (
            perfiles.map((perfil) => (
              <Badge
                key={perfil.id}
                variant="outline"
                title={funcionDe(perfil)}
                className={`rounded-full ${COLOR_PERFIL[perfil.nombre] ?? "border-borde-fuerte text-suave"}`}
              >
                {perfil.nombre}
              </Badge>
            ))
          )}
        </div>
        {funciones.length > 0 && <p className="mt-2 text-sm leading-snug text-tenue">{funciones.join(". ")}</p>}

        <dl className="mt-4 space-y-1.5 rounded-2xl border border-borde bg-background/60 p-3 text-sm">
          {datos.map(([etiqueta, valor]) => (
            <div key={etiqueta} className="flex gap-3">
              <dt className="w-24 shrink-0 text-tenue">{etiqueta}</dt>
              <dd className="min-w-0 text-texto-2">{valor}</dd>
            </div>
          ))}
        </dl>
        <div className="min-h-4 flex-1" />

        {(userActionPermissions.canEdit || userActionPermissions.canToggleStatus) && (
          <div className="mt-auto flex items-center justify-end gap-2 border-t border-borde pt-4">
            {userActionPermissions.canToggleStatus && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => handleToggleStatus(user.id, user.activo)}
                className={user.activo ? "text-tenue hover:bg-red-500/15 hover:text-peligro" : "text-tenue hover:bg-green-500/15 hover:text-exito"}
              >
                {user.activo ? <UserX className="mr-1.5 h-4 w-4" /> : <UserCheck className="mr-1.5 h-4 w-4" />}
                {user.activo ? "Desactivar" : "Activar"}
              </Button>
            )}
            {userActionPermissions.canEdit && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => handleEdit(user.id)}
                className="border-borde-fuerte text-suave hover:bg-superficie hover:text-foreground"
              >
                <Edit3 className="mr-1.5 h-4 w-4" /> Editar
              </Button>
            )}
          </div>
        )}
      </li>
    )
  }

  // Loading state for initial permission check
  if (status === "loading" && isLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen" style={{ backgroundColor: "var(--background)" }}>
        <div className="text-foreground text-lg">Cargando...</div>
      </div>
    )
  }

  // Access Denied or Error during permission check
  if (!userActionPermissions.canView && !isLoading) {
    return (
      <div className="min-h-screen">
        <main className="mx-auto w-full max-w-6xl px-6 py-10 text-center">
          <AlertCircle className="w-16 h-16 mx-auto mb-6 text-peligro" />
          <h1 className="text-3xl font-bold text-peligro mb-4">Acceso Denegado</h1>
          <p className="text-suave mb-6">{error || "No tenés permiso para ver esta página."}</p>
          <Button onClick={() => router.push("/welcome")} style={{ backgroundColor: "var(--primary)", color: "var(--primary-foreground)" }}>
            Volver al Inicio
          </Button>
        </main>
      </div>
    )
  }

  return (
    <div className="min-h-screen">
      <main className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 sm:py-10">
        <EncabezadoPagina
          titulo="Usuarios"
          descripcion="Las cuentas del sistema, con su perfil y su estado."
          volverA="/usuarios"
          textoVolver="Volver a Usuarios"
        />

        <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative w-full sm:max-w-md">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-tenue" />
            <Input
              type="text"
              placeholder="Buscar por nombre, email, DNI, especialidad u obra social..."
              value={searchTerm}
              onChange={(e: ChangeEvent<HTMLInputElement>) => setSearchTerm(e.target.value)}
              className="border-borde-fuerte bg-superficie pl-9 text-foreground"
            />
          </div>
          {!isLoading && !error && (
            <span className="text-sm text-tenue">
              {visibles.length === usuarios.length
                ? `${usuarios.length} ${usuarios.length === 1 ? "usuario" : "usuarios"}`
                : `${visibles.length} de ${usuarios.length} usuarios`}
            </span>
          )}
        </div>

        {!isLoading && !error && usuarios.length > 0 && (
          <div className="mb-6 flex flex-wrap gap-2" role="group" aria-label="Filtrar por perfil">
            {[["", "Todos", usuarios.length] as const, ...conteoPerfiles.map(([n, c]) => [n, n, c] as const)].map(([valor, texto, cantidad]) => {
              const activo = filtroPerfil === valor
              return (
                <button
                  key={texto}
                  type="button"
                  onClick={() => setFiltroPerfil(valor)}
                  aria-pressed={activo}
                  className={`inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-sm transition-colors ${
                    activo
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-borde bg-card text-suave hover:border-borde-fuerte hover:text-foreground"
                  }`}
                >
                  {texto}
                  <span className={`text-xs ${activo ? "opacity-80" : "text-tenue"}`}>{cantidad}</span>
                </button>
              )
            })}
          </div>
        )}

        {isLoading && userActionPermissions.canView ? (
          <div className="flex items-center justify-center gap-2 py-16 text-suave">
            <Loader2 className="h-5 w-5 animate-spin" /> Cargando usuarios...
          </div>
        ) : error ? (
          <div className="rounded-2xl border border-red-500/40 bg-red-500/10 p-6 text-center text-peligro">
            <AlertCircle className="mx-auto mb-2 h-8 w-8" /> {error}
          </div>
        ) : !visibles.length ? (
          <div className="rounded-2xl border border-borde bg-card p-10 text-center text-tenue">
            {usuarios.length ? "Ningún usuario coincide con la búsqueda." : "No hay usuarios registrados."}
          </div>
        ) : (
          <ul className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">{visibles.map(tarjetaUsuario)}</ul>
        )}
      </main>
    </div>
  )
}
