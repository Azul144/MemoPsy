"use client"

import { useState, useEffect, type ChangeEvent, type FormEvent } from "react"
import { useSession } from "next-auth/react"
import EncabezadoPagina from "@/components/sistema/EncabezadoPagina";
import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import SelectorPermisos from "@/components/perfiles/SelectorPermisos"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { ShieldPlus, AlertCircle, CheckCircle, Loader2, Shield } from "lucide-react"

interface PerfilFormData {
  nombre: string
  descripcion: string
}

interface PermisoFromAPI {
  id: string
  nombre: string
  descripcion?: string
  modulo: string
}

interface GroupedPermisos {
  [modulo: string]: PermisoFromAPI[]
}

interface FieldErrors {
  nombre?: string
  descripcion?: string
  general?: string
}

export default function RegistrarPerfilPage() {
  const { data: session, status } = useSession()
  const router = useRouter()

  const [formData, setFormData] = useState<PerfilFormData>({
    nombre: "",
    descripcion: "",
  })

  const [groupedPermisos, setGroupedPermisos] = useState<GroupedPermisos>({})
  const [selectedPermisoIds, setSelectedPermisoIds] = useState<Set<string>>(new Set())
  const [isLoadingPermisos, setIsLoadingPermisos] = useState(false)
  const [errorPermisos, setErrorPermisos] = useState<string | null>(null)

  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({})
  const [hasPermissionPage, setHasPermissionPage] = useState<boolean | null>(null)

  useEffect(() => {
    if (status === "loading") return

    if (status === "unauthenticated") {
      router.push("/login")
      return
    }

    let canRegisterPerfil = false
    if (session?.user?.permisos) {
      const userPermissions = session.user.permisos.map((p: any) => p.nombre)
      canRegisterPerfil = userPermissions.includes("Registrar Perfil")

      if (canRegisterPerfil) {
        setHasPermissionPage(true)
        fetchPermisos()
      } else {
        setHasPermissionPage(false)
        setError("No tenés permiso para registrar perfiles.")
      }

    } else if (status === "authenticated" && !session?.user?.permisos) {
      setHasPermissionPage(false)
      setError("No se pudieron verificar los permisos del usuario.")
    }
  }, [session, status, router])

  const fetchPermisos = async () => {
    setIsLoadingPermisos(true)
    setErrorPermisos(null)

    try {
      const response = await fetch("/api/permisos")
      if (!response.ok) {
        throw new Error("Error al cargar los permisos disponibles")
      }

      const permisos: PermisoFromAPI[] = await response.json()

      const grouped = permisos.reduce((acc, permiso) => {
        const modulo = permiso.modulo || "General"
        if (!acc[modulo]) acc[modulo] = []
        acc[modulo].push(permiso)
        return acc
      }, {} as GroupedPermisos)

      setGroupedPermisos(grouped)
    } catch (err: any) {
      setErrorPermisos(err.message || "Error al cargar permisos")
    } finally {
      setIsLoadingPermisos(false)
    }
  }

  const handleChange = (e: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target
    setFormData((prev) => ({ ...prev, [name]: value }))
    if (fieldErrors[name as keyof FieldErrors]) {
      setFieldErrors((prev) => ({ ...prev, [name]: undefined }))
    }
    if (error) setError(null)
    if (success) setSuccess(null)
  }

  const handlePermisosChange = (ids: string[], marcado: boolean) => {
    setSelectedPermisoIds((prev) => {
      const nuevo = new Set(prev)
      for (const permisoId of ids) {
        if (marcado) nuevo.add(permisoId)
        else nuevo.delete(permisoId)
      }
      return nuevo
    })
    if (success) setSuccess(null)
  }


  const validateForm = (): boolean => {
    const newErrors: FieldErrors = {}

    if (!formData.nombre.trim()) {
      newErrors.nombre = "El nombre del perfil es requerido."
    } else if (formData.nombre.trim().length < 3) {
      newErrors.nombre = "El nombre debe tener al menos 3 caracteres."
    }

    if (!formData.descripcion.trim()) {
      newErrors.descripcion = "La descripción del perfil es requerida."
    } else if (formData.descripcion.trim().length < 10) {
      newErrors.descripcion = "La descripción debe tener al menos 10 caracteres."
    }

    setFieldErrors(newErrors)
    return Object.keys(newErrors).length === 0
  }

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    setError(null)
    setSuccess(null)
    setFieldErrors({})

    if (!validateForm()) return

    setIsLoading(true)

    try {
      const perfilDataToSend = {
        nombre: formData.nombre.trim(),
        descripcion: formData.descripcion.trim(),
        permisos: Array.from(selectedPermisoIds),
      }

      const response = await fetch("/api/perfiles", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(perfilDataToSend),
      })

      if (!response.ok) {
        const errorData = await response.json()
        if (errorData.errors) {
          setFieldErrors(errorData.errors)
        }
        throw new Error(errorData.message || "Error al registrar el perfil.")
      }

      await response.json()
      setSuccess(
        `Perfil "${perfilDataToSend.nombre}" registrado exitosamente con ${perfilDataToSend.permisos.length} permisos.`,
      )

      // Reset form after successful creation
      setTimeout(() => {
        router.push("/perfiles/listar")
      }, 2000)
    } catch (err: any) {
      console.error("Error en registro de perfil:", err)
      setError(err.message || "Ocurrió un error desconocido.")

      if (err.message && err.message.includes("ya existe") && !fieldErrors.nombre) {
        setFieldErrors((prev) => ({ ...prev, nombre: "Este nombre de perfil ya existe." }))
      }
    } finally {
      setIsLoading(false)
    }
  }

  const resetForm = () => {
    setFormData({ nombre: "", descripcion: "" })
    setSelectedPermisoIds(new Set())
    setFieldErrors({})
    setError(null)
    setSuccess(null)
  }

  if (status === "loading" || hasPermissionPage === null) {
    return (
      <div className="flex items-center justify-center min-h-screen" style={{ backgroundColor: "var(--background)" }}>
        <div className="text-foreground text-lg">Cargando...</div>
      </div>
    )
  }

  if (hasPermissionPage === false) {
    return (
      <div className="min-h-screen">
        <main className="mx-auto w-full max-w-6xl px-6 py-10 text-center">
          <AlertCircle className="w-16 h-16 mx-auto mb-6 text-peligro" />
          <h1 className="text-3xl font-bold text-peligro mb-4">Acceso Denegado</h1>
          <p className="text-suave mb-6">{error || "No tenés permiso para registrar perfiles."}</p>
          <Button onClick={() => router.push("/perfiles")} style={{ backgroundColor: "var(--primary)", color: "var(--primary-foreground)" }}>
            Volver a Perfiles
          </Button>
        </main>
      </div>
    )
  }

  const alerta = (texto: string, tipo: "exito" | "error") => (
    <Alert className={tipo === "exito" ? "border-green-500/60 bg-green-500/10" : "border-red-500/60 bg-red-500/10"}>
      {tipo === "exito" ? <CheckCircle className="h-4 w-4 text-exito" /> : <AlertCircle className="h-4 w-4 text-peligro" />}
      <AlertDescription className={tipo === "exito" ? "text-exito" : "text-peligro"}>{texto}</AlertDescription>
    </Alert>
  )

  return (
    <div className="min-h-screen">
      <main className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 sm:py-10">
        <EncabezadoPagina
          titulo="Registrar perfil"
          descripcion="Definí el nombre, la descripción y los permisos del perfil."
          volverA="/perfiles"
          textoVolver="Volver a Perfiles"
        />

        <form onSubmit={handleSubmit} className="mx-auto max-w-5xl space-y-6">
          {success && alerta(success, "exito")}
          {error && alerta(error, "error")}

          <section className="rounded-3xl border border-borde bg-card p-5 shadow-lg shadow-black/20 sm:p-7">
            <div className="mb-5 flex items-start gap-3">
              <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary/15 text-primary">
                <Shield className="h-5 w-5" />
              </span>
              <div>
                <h3 className="text-lg font-semibold text-texto-2">Datos del perfil</h3>
                <p className="text-sm text-tenue">Cómo se llama y para qué sirve.</p>
              </div>
            </div>
            <div className="grid grid-cols-1 gap-5 md:grid-cols-[2fr_3fr]">
              <div>
                <Label htmlFor="nombre" className="font-medium text-texto-2">
                  Nombre <span className="text-peligro">*</span>
                </Label>
                <Input
                  id="nombre"
                  name="nombre"
                  value={formData.nombre}
                  onChange={handleChange}
                  required
                  className="mt-2 border-borde-fuerte bg-superficie text-foreground"
                  placeholder="Ej: Secretaría, Coordinación"
                />
                {fieldErrors.nombre && <p className="mt-1 text-sm text-peligro">{fieldErrors.nombre}</p>}
              </div>
              <div>
                <Label htmlFor="descripcion" className="font-medium text-texto-2">
                  Descripción <span className="text-peligro">*</span>
                </Label>
                <Textarea
                  id="descripcion"
                  name="descripcion"
                  value={formData.descripcion}
                  onChange={handleChange}
                  required
                  rows={3}
                  className="mt-2 min-h-0 resize-none border-borde-fuerte bg-superficie text-foreground"
                  placeholder="Qué responsabilidades y alcance tiene este perfil..."
                />
                {fieldErrors.descripcion && <p className="mt-1 text-sm text-peligro">{fieldErrors.descripcion}</p>}
              </div>
            </div>
          </section>

          <section className="rounded-3xl border border-borde bg-card p-5 shadow-lg shadow-black/20 sm:p-7">
            {errorPermisos ? (
              alerta(errorPermisos, "error")
            ) : (
              <SelectorPermisos
                permisosPorModulo={groupedPermisos}
                seleccionados={selectedPermisoIds}
                onCambiar={handlePermisosChange}
                cargando={isLoadingPermisos}
              />
            )}
          </section>

          {fieldErrors.general && alerta(fieldErrors.general, "error")}

          <div className="sticky bottom-4 z-10 flex flex-col-reverse gap-3 rounded-2xl border border-borde bg-card/95 p-3 shadow-lg shadow-black/30 backdrop-blur sm:flex-row sm:items-center sm:justify-between">
            <span className="px-2 text-sm text-tenue">
              {selectedPermisoIds.size} {selectedPermisoIds.size === 1 ? "permiso marcado" : "permisos marcados"}
            </span>
            <div className="flex flex-col-reverse gap-3 sm:flex-row">
              <Button
                type="button"
                variant="outline"
                onClick={() => router.push("/perfiles")}
                className="border-borde-fuerte text-suave hover:bg-superficie"
              >
                Cancelar
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={resetForm}
                disabled={isLoading}
                className="border-borde-fuerte text-suave hover:bg-superficie"
              >
                Limpiar
              </Button>
              <Button
                type="submit"
                disabled={isLoading || isLoadingPermisos}
                style={{ backgroundColor: "var(--primary)", color: "var(--primary-foreground)" }}
                className="flex min-w-[180px] items-center justify-center font-semibold"
              >
                {isLoading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <ShieldPlus className="mr-2 h-4 w-4" />}
                {isLoading ? "Registrando..." : "Registrar perfil"}
              </Button>
            </div>
          </div>
        </form>
      </main>
    </div>
  )
}