// app/welcome/page.tsx
'use client';

import { useState, useEffect } from 'react';
import { MODULOS_DISPONIBLES, modulosParaUsuario, type ModuloConfig } from "@/config/modulos";
import { useSession } from 'next-auth/react';
import { cerrarSesion } from "@/lib/auth/cerrar-sesion";
import { useRouter } from 'next/navigation';
import FondoAnimado from "@/components/comunes/FondoAnimado";
import CampanaNotificaciones from "@/components/sistema/CampanaNotificaciones";
import BotonTema from "@/components/sistema/BotonTema";
import { Button } from "@/components/ui/button";
import { Menu, X, LogOut, HomeIcon, UserRound, KeyRound, Loader2, ArrowRight, ShieldCheck, ShieldAlert, HeartHandshake } from "lucide-react"
import ModalActivarMfa from "@/components/mfa/ModalActivarMfa";
import ModalDesactivarMfa from "@/components/mfa/ModalDesactivarMfa";
import toast from "react-hot-toast";
import LogoMemoPsy from "@/components/comunes/LogoMemoPsy"
import FotoPerfil from "@/components/sistema/FotoPerfil";
import PanelEstadisticas from "@/components/estadisticas/PanelEstadisticas";
import { LineasEmergencia, useAvisoCrisis } from "@/components/crisis/aviso-crisis";

export default function WelcomePage() {
  const { data: session, status, update: updateSession } = useSession(); // Added updateSession
  const router = useRouter();
  // RF 4.3 - Aviso de crisis con un solo toque desde la tarjeta del inicio
  const avisoCrisis = useAvisoCrisis();
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [modulosPermitidos, setModulosPermitidos] = useState<ModuloConfig[]>([]);

  // MFA State
  const [isMfaModalOpen, setIsMfaModalOpen] = useState(false);
  const [mfaEnabled, setMfaEnabled] = useState<boolean | null>(null); // null initially, then boolean
  const [loadingMfaStatus, setLoadingMfaStatus] = useState(true);
  const [mfaError, setMfaError] = useState<string | null>(null);
  const [isTogglingMfa] = useState(false);
  const [isDesactivarOpen, setIsDesactivarOpen] = useState(false);

  // Si el sistema la trajo acá porque intentó entrar a una sección sin permiso, se lo avisa
  useEffect(() => {
    const url = new URL(window.location.href);
    if (url.searchParams.get('sinPermiso')) {
      toast.error('No tenés permiso para entrar a esa sección.');
      url.searchParams.delete('sinPermiso');
      window.history.replaceState(null, '', url.pathname);
    }
  }, []);

  useEffect(() => {
    if (status === 'unauthenticated') {
      router.push('/login');
    }
  }, [status, router]);

  useEffect(() => {
    if (session?.user?.permisos) {
      // Obtener nombres de permisos del usuario
      const permisosUsuario = session.user.permisos.map((permiso: any) => permiso.nombre);
      
      // Filtrar módulos basado en si el usuario tiene al menos uno de los permisos requeridos
      const modulosConPermiso = MODULOS_DISPONIBLES.filter(modulo => {
        return modulo.permisosRequeridos.some(permisoRequerido => 
          permisosUsuario.includes(permisoRequerido)
        );
      });
      
      // Del lado del paciente se habla de "sesiones": el psicólogo da turnos, el paciente tiene sesiones
      const modulos = modulosParaUsuario(modulosConPermiso, session.user);
      setModulosPermitidos(modulos);
    }
  }, [session]);

  // Fetch MFA status
  useEffect(() => {
    if (status === "authenticated" && session?.user) {
      setLoadingMfaStatus(true);
      setMfaError(null);
      fetch("/api/auth/mfa", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "status" }),
      })
        .then((res) => res.json())
        .then((data) => {
          if (data.success) {
            setMfaEnabled(data.mfaEnabled);
          } else {
            console.error("Error fetching MFA status:", data.error);
            setMfaError("No se pudo verificar el estado de 2FA.");
            setMfaEnabled(false); // Default to false on error
          }
        })
        .catch((err) => {
          console.error("Error al verificar estado de 2FA:", err);
          setMfaError("Error de conexión al verificar 2FA.");
          setMfaEnabled(false); // Default to false on error
        })
        .finally(() => {
          setLoadingMfaStatus(false);
        });
    }
  }, [session, status, updateSession]); // updateSession added as dep

  const handleToggleMfa = () => {
    setMfaError(null);
    if (mfaEnabled) {
      // Desactivar: pide un código para confirmar
      setIsDesactivarOpen(true);
    } else {
      // Activar: abre la ventana con el QR
      setIsMfaModalOpen(true);
    }
  };

  const handleMfaSuccess = async () => {
    setMfaEnabled(true);
    setIsMfaModalOpen(false);
    // await updateSession();
    // Or simply update local state and trust backend consistency for next login
  };
  
  const handleLogout = async () => {
    await cerrarSesion();
  };

  const toggleMenu = () => setIsMenuOpen(!isMenuOpen);
  const navigateToModule = (ruta: string) => {
    router.push(ruta);
    setIsMenuOpen(false);
  };

  if (status === 'loading' || (status === 'authenticated' && !session?.user)) {
    return (
      <div className="flex min-h-screen items-center justify-center gap-4 bg-background">
        <Loader2 className="h-10 w-10 animate-spin text-dorado" />
        <p className="text-lg text-crema">Cargando...</p>
      </div>
    );
  }

  if (!session?.user) { // Should be caught by status === 'unauthenticated' and redirected
    return null;
  }

  const nombre = session.user.persona?.nombre ?? '';
  const nombreCompleto = session.user.persona ? `${session.user.persona.nombre} ${session.user.persona.apellido}` : session.user.email || 'Usuario';
  const perfiles: string[] = (session.user.perfiles ?? []).map((p: any) => p?.nombre).filter(Boolean);
  const datosFoto = {
    nombre: session.user.persona?.nombre,
    apellido: session.user.persona?.apellido,
    email: session.user.email ?? undefined,
    perfiles,
  };
  const fecha = new Date().toLocaleDateString('es-AR', { weekday: 'long', day: 'numeric', month: 'long' });
  const hoy = fecha.charAt(0).toUpperCase() + fecha.slice(1); // "Lunes, 19 de octubre"

  return (
    <div className="min-h-screen bg-background text-crema">
      {/* Barra superior */}
      {/* Fondo sólido: Safari (iOS 26) pinta la barra de la hora con el color de esta barra fija, y si es
          semitransparente no toma el crema del modo claro y queda oscura */}
      <nav className="sticky top-0 z-40 border-b border-foreground/10 bg-[var(--barra)]">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
          <button type="button" onClick={() => router.push('/welcome')} className="flex items-center gap-3">
            {/* En el celular, logo más chico para que entren la campanita, el tema y el menú */}
            <span className="sm:hidden"><LogoMemoPsy tamano="xs" /></span>
            <span className="hidden sm:block"><LogoMemoPsy tamano="sm" /></span>
          </button>

          <div className="relative flex items-center gap-2 sm:gap-3">
            <span className="hidden text-sm text-crema/70 lg:block">{nombreCompleto}</span>
            <BotonTema />
            <CampanaNotificaciones />
            <button
              type="button"
              onClick={toggleMenu}
              aria-expanded={isMenuOpen}
              aria-label={isMenuOpen ? 'Cerrar menú' : 'Abrir menú'}
              className="flex h-10 items-center gap-2 rounded-full border border-foreground/15 pl-1 pr-3 transition-colors hover:border-primary/60"
            >
              <FotoPerfil {...datosFoto} tamano={32} />
              {isMenuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </button>

            {/* Menú desplegable */}
            {isMenuOpen && (
              <div className="absolute right-0 top-12 z-50 w-72 overflow-hidden rounded-2xl border border-foreground/10 bg-card shadow-2xl shadow-black/40">
                <div className="flex items-center gap-3 border-b border-foreground/10 p-4">
                  <FotoPerfil {...datosFoto} tamano={44} />
                  <div className="min-w-0">
                    <p className="truncate font-semibold">{nombreCompleto}</p>
                    <p className="truncate text-sm text-crema/65">{session.user.email}</p>
                  </div>
                </div>
                <div className="p-2">
                  {modulosPermitidos.length > 0 ? (
                    modulosPermitidos.map((modulo) => {
                      const IconComponent = modulo.icon;
                      return (
                        <button
                          key={modulo.id}
                          type="button"
                          onClick={() => navigateToModule(modulo.ruta)}
                          className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition-colors hover:bg-foreground/5"
                        >
                          <IconComponent className="h-5 w-5 text-dorado" />
                          {modulo.nombre}
                        </button>
                      );
                    })
                  ) : (
                    <p className="px-3 py-2 text-sm text-crema/60">Todavía no tenés módulos asignados.</p>
                  )}
                </div>
                <div className="border-t border-foreground/10 p-2">
                  <button
                    type="button"
                    onClick={() => navigateToModule('/welcome')}
                    className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition-colors hover:bg-foreground/5"
                  >
                    <HomeIcon className="h-5 w-5 text-crema/70" />
                    Inicio
                  </button>
                  <button
                    type="button"
                    onClick={() => navigateToModule('/cuenta')}
                    className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition-colors hover:bg-foreground/5"
                  >
                    <UserRound className="h-5 w-5 text-crema/70" />
                    Mi cuenta
                  </button>
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-peligro transition-colors hover:bg-red-500/10"
                  >
                    <LogOut className="h-5 w-5" />
                    Cerrar sesión
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </nav>

      <main className="mx-auto max-w-6xl px-6 py-10">
        {/* Saludo */}
        <section className="relative overflow-hidden rounded-[2rem] border border-[var(--encabezado-borde)] bg-[var(--encabezado)] px-8 py-10 sm:px-12">
          <FondoAnimado />
          <div className="relative flex flex-col gap-8 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <p className="entrar text-sm text-crema/60">{hoy}</p>
            <h1 className="titulo entrar mt-2 text-4xl sm:text-5xl" style={{ animationDelay: '0.1s' }}>
              Hola{nombre ? `, ${nombre}` : ''}
            </h1>
            <p className="entrar mt-3 text-lg text-crema/75" style={{ animationDelay: '0.2s' }}>
              ¿Qué querés hacer hoy?
            </p>
            {perfiles.length > 0 && (
              <div className="entrar mt-5 flex flex-wrap gap-2" style={{ animationDelay: '0.3s' }}>
                {perfiles.map((perfil) => (
                  <span key={perfil} className="rounded-full border border-primary/40 bg-primary/10 px-3 py-1 text-sm font-medium text-dorado">
                    {perfil}
                  </span>
                ))}
              </div>
            )}
          </div>

          {/* RF 4.3 - Aviso de crisis: un toque y el psicólogo/a recibe el aviso (sin elegir qué le pasa).
              Va dentro del saludo, con los colores invertidos del tema (no en rojo de "error") para que resalte sin alarmar */}
          {session.user.pacienteId && (
            <aside
              aria-label="Avisar a mi psicólogo/a"
              className="entrar w-full rounded-3xl bg-crisis-fondo p-5 text-crisis-texto shadow-xl shadow-black/20 lg:w-80"
              style={{ animationDelay: '0.3s' }}
            >
              <div className="flex items-start gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-crisis-icono-fondo text-crisis-icono">
                  <HeartHandshake className="h-5 w-5" aria-hidden="true" />
                </span>
                <div>
                  {avisoCrisis.estado === 'enviado' ? (
                    <>
                      <p className="font-semibold" role="status">Tu psicólogo/a ya recibió el aviso.</p>
                      <p className="mt-0.5 text-sm text-crisis-texto-2">Se va a comunicar con vos cuando lo vea: no es atención inmediata.</p>
                      {avisoCrisis.contacto && (
                        <p className="mt-0.5 text-sm text-crisis-texto-2">También le avisamos por WhatsApp a {avisoCrisis.contacto}.</p>
                      )}
                    </>
                  ) : (
                    <>
                      <p className="font-semibold">¿Momento difícil?</p>
                      <p className="mt-0.5 text-sm text-crisis-texto-2">Tocá el botón y tu psicólogo/a recibe un aviso al momento.</p>
                    </>
                  )}
                </div>
              </div>
              {avisoCrisis.estado === 'enviado' ? (
                <LineasEmergencia className="mt-4" />
              ) : (
                <>
                  <Button
                    onClick={avisoCrisis.avisar}
                    disabled={avisoCrisis.estado === 'enviando'}
                    className="mt-4 w-full rounded-full bg-crisis-boton font-semibold text-crisis-boton-texto hover:bg-crisis-boton/90"
                  >
                    {avisoCrisis.estado === 'enviando' && <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" />}
                    {avisoCrisis.estado === 'enviando' ? 'Avisando...' : 'Avisar a mi psicólogo/a'}
                  </Button>
                  {avisoCrisis.estado === 'error' && (
                    <p className="mt-2 text-sm text-crisis-texto-2" role="alert">{avisoCrisis.error}</p>
                  )}
                </>
              )}
            </aside>
          )}
          </div>
        </section>

        <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_20rem]">
          {/* Módulos */}
          <section aria-label="Módulos">
            {modulosPermitidos.length > 0 ? (
              <div className="grid gap-4 sm:grid-cols-2">
                {modulosPermitidos.map((modulo, i) => {
                  const IconComponent = modulo.icon;
                  // Con una cantidad impar, la última tarjeta ocupa todo el ancho (en horizontal) para no dejar un hueco
                  const ancha = modulosPermitidos.length % 2 === 1 && i === modulosPermitidos.length - 1;
                  return (
                    <button
                      key={modulo.id}
                      type="button"
                      onClick={() => navigateToModule(modulo.ruta)}
                      className={`entrar group flex flex-col rounded-3xl border border-foreground/10 bg-card p-6 text-left transition-all duration-300 hover:-translate-y-1 hover:border-primary/50 hover:shadow-xl hover:shadow-black/30 focus-visible:outline-2 focus-visible:outline-primary ${ancha ? "sm:col-span-2 sm:flex-row sm:items-center sm:gap-5" : ""}`}
                      style={{ animationDelay: `${0.35 + i * 0.08}s` }}
                    >
                      <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-primary/15 transition-colors group-hover:bg-primary">
                        <IconComponent className="h-6 w-6 text-dorado transition-colors group-hover:text-primary-foreground" />
                      </span>
                      <span className={`flex flex-1 flex-col ${ancha ? "sm:mt-0" : ""} mt-5`}>
                        <span className="text-xl font-semibold">{modulo.nombre}</span>
                        <span className="mt-1 flex-1 text-crema/65">{modulo.descripcion}</span>
                      </span>
                      <span className={`mt-5 inline-flex items-center gap-2 text-sm font-semibold text-dorado ${ancha ? "sm:mt-0 sm:shrink-0" : ""}`}>
                        Entrar
                        <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                      </span>
                    </button>
                  );
                })}
              </div>
            ) : (
              <div className="rounded-3xl border border-dashed border-foreground/15 p-10 text-center">
                <h2 className="text-xl font-semibold">Todavía no tenés módulos asignados</h2>
                <p className="mt-2 text-crema/65">
                  Pedile al administrador del consultorio que te asigne un perfil para empezar a trabajar.
                </p>
              </div>
            )}
            {/* Estadísticas privadas del psicólogo, debajo de sus módulos */}
            {session.user.psicologoId && <PanelEstadisticas />}
          </section>

          {/* Cuenta */}
          <aside className="entrar h-fit rounded-3xl border border-foreground/10 bg-card p-6" style={{ animationDelay: '0.5s' }}>
            <div className="flex items-center gap-4">
              <button type="button" onClick={() => router.push('/cuenta')} aria-label="Cambiar mi foto de perfil" className="rounded-full">
                <FotoPerfil {...datosFoto} tamano={56} />
              </button>
              <div className="min-w-0">
                <p className="truncate font-semibold">{nombreCompleto}</p>
                <p className="truncate text-sm text-crema/65">{session.user.email}</p>
              </div>
            </div>

            <dl className="mt-6 space-y-3 border-t border-foreground/10 pt-5 text-sm">
              <div className="flex justify-between">
                <dt className="text-crema/65">Estado</dt>
                <dd className={session.user.activo ? 'text-exito' : 'text-peligro'}>
                  {session.user.activo ? 'Activo' : 'Inactivo'}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-crema/65">Permisos</dt>
                <dd>{session.user.permisos?.length || 0}</dd>
              </div>
            </dl>

            {/* Verificación en dos pasos */}
            <div className={`mt-5 rounded-2xl p-4 ${mfaEnabled ? 'bg-emerald-400/10' : 'bg-primary/10'}`}>
              <div className="flex items-start gap-3">
                {loadingMfaStatus ? (
                  <Loader2 className="mt-0.5 h-5 w-5 animate-spin text-crema/60" />
                ) : mfaEnabled ? (
                  <ShieldCheck className="mt-0.5 h-5 w-5 text-exito" />
                ) : (
                  <ShieldAlert className="mt-0.5 h-5 w-5 text-dorado" />
                )}
                <div>
                  <p className="font-semibold">Verificación en dos pasos</p>
                  <p className="text-sm text-crema/70">
                    {loadingMfaStatus ? 'Consultando...' : mfaEnabled ? 'Activada: tu cuenta está protegida.' : 'Desactivada: te recomendamos activarla.'}
                  </p>
                </div>
              </div>
              {mfaError && <p className="mt-2 text-xs text-peligro">{mfaError}</p>}
              <Button
                onClick={handleToggleMfa}
                disabled={loadingMfaStatus || isTogglingMfa || mfaEnabled === null}
                // De contorno, activada o no: el único botón relleno del inicio es el del aviso de crisis
                className="mt-4 w-full rounded-full border border-primary/60 bg-transparent text-dorado hover:bg-primary/10"
              >
                {isTogglingMfa ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <KeyRound className="mr-2 h-4 w-4" />}
                {mfaEnabled ? 'Desactivar' : 'Activar ahora'}
              </Button>
            </div>
          </aside>
        </div>
      </main>

      {/* Ventanas de la verificación en dos pasos */}
      {session?.user && (
        <>
          <ModalActivarMfa
            isOpen={isMfaModalOpen}
            onClose={() => {
              setIsMfaModalOpen(false);
              setMfaError(null);
            }}
            onSuccess={handleMfaSuccess}
          />
          <ModalDesactivarMfa
            isOpen={isDesactivarOpen}
            onClose={() => setIsDesactivarOpen(false)}
            onSuccess={() => {
              setMfaEnabled(false);
              setIsDesactivarOpen(false);
            }}
          />
        </>
      )}
    </div>
  );
}
