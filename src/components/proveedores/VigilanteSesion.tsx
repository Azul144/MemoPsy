// src/components/proveedores/VigilanteSesion.tsx
// Un navegador guarda UNA sola sesión de MemoPsy (una cookie para todo el sitio). Si en una pestaña está
// el psicólogo y en otra entra el paciente, la cookie pasa a ser la del paciente y la pestaña del psicólogo
// queda mostrando sus pantallas con la sesión de otra persona: los datos se cruzan y los pedidos fallan.
//
// Este vigilante recuerda con qué cuenta se abrió cada pestaña. Si esa cuenta cambia (entró otra persona
// o se cerró la sesión en otra pestaña), tapa la pantalla con un aviso en vez de dejarla a medias.
"use client";

import { useEffect, useRef, useState } from "react";
import { getSession, useSession } from "next-auth/react";
import { usePathname } from "next/navigation";
import { Button } from "@/components/ui/button";

// Páginas públicas: ahí todavía no hay una cuenta "de la pestaña" que cuidar
const PUBLICAS = ["/login", "/pacientes", "/olvide-password", "/reset-password"];
const esPublica = (ruta: string) => ruta === "/" || PUBLICAS.some((p) => ruta === p || ruta.startsWith(p + "/"));

type Cambio = { tipo: "otra-cuenta"; nombre: string; esPaciente: boolean } | { tipo: "sin-sesion" };

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function nombreDe(usuario: any): string {
  const p = usuario?.persona;
  const nombre = [p?.nombre, p?.apellido].filter(Boolean).join(" ");
  return nombre || usuario?.email || "otra cuenta";
}

export default function VigilanteSesion() {
  const { data, status } = useSession();
  const ruta = usePathname() ?? "/";
  const cuentaDeLaPestana = useRef<string | null>(null);
  const [cambio, setCambio] = useState<Cambio | null>(null);

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const revisar = (usuario: any | null | undefined) => {
    const base = cuentaDeLaPestana.current;
    if (!base) return;
    if (!usuario?.id) setCambio({ tipo: "sin-sesion" });
    else if (String(usuario.id) !== base)
      setCambio({ tipo: "otra-cuenta", nombre: nombreDe(usuario), esPaciente: Boolean(usuario.pacienteId) });
  };

  // Fija la cuenta de la pestaña y compara cada vez que NextAuth avisa un cambio de sesión
  // (NextAuth avisa a las otras pestañas cuando alguien entra o sale)
  useEffect(() => {
    if (esPublica(ruta)) {
      cuentaDeLaPestana.current = null; // en el acceso puede entrar cualquiera
      setCambio(null);
      return;
    }
    if (status === "loading") return;
    if (!cuentaDeLaPestana.current) {
      if (status === "authenticated" && data?.user?.id) cuentaDeLaPestana.current = String(data.user.id);
      return;
    }
    revisar(status === "authenticated" ? data?.user : null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ruta, status, data?.user?.id]);

  // Además, al volver a la pestaña se pregunta al servidor, por si el aviso entre pestañas no llegó
  useEffect(() => {
    const alVolver = async () => {
      if (document.visibilityState !== "visible" || !cuentaDeLaPestana.current) return;
      const sesion = await getSession({ broadcast: false });
      revisar(sesion?.user);
    };
    document.addEventListener("visibilitychange", alVolver);
    window.addEventListener("focus", alVolver);
    return () => {
      document.removeEventListener("visibilitychange", alVolver);
      window.removeEventListener("focus", alVolver);
    };
     
  }, []);

  if (!cambio) return null;

  // Recarga completa: la pantalla vuelve a armarse con la sesión que hay ahora
  const seguir = () => {
    if (cambio.tipo === "sin-sesion") {
      const paciente = document.cookie.includes("memopsy_acceso=paciente");
      window.location.replace(paciente ? "/pacientes" : "/login");
    } else {
      window.location.replace("/welcome");
    }
  };

  return (
    <div
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="vigilante-titulo"
      className="fixed inset-0 z-[1000] flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
    >
      <div className="w-full max-w-md rounded-2xl border border-dorado/30 bg-background p-6 text-foreground shadow-2xl">
        <h2 id="vigilante-titulo" className="titulo text-2xl text-crema">
          {cambio.tipo === "sin-sesion" ? "Se cerró la sesión" : "Cambió la cuenta de este navegador"}
        </h2>
        <p className="mt-3 text-sm text-foreground/80">
          {cambio.tipo === "sin-sesion" ? (
            <>En otra pestaña se cerró la sesión. Esta pantalla ya no puede seguir.</>
          ) : (
            <>
              En otra pestaña entró <strong>{cambio.nombre}</strong>
              {cambio.esPaciente ? " (paciente)" : ""}. El navegador guarda una sola sesión a la vez, así que esta
              pestaña pasa a ser de esa cuenta.
            </>
          )}
        </p>
        <p className="mt-3 text-sm text-foreground/60">
          Para usar dos cuentas al mismo tiempo (por ejemplo, psicólogo y paciente), abrí una de ellas en una
          ventana de incógnito o en otro navegador.
        </p>
        <Button type="button" onClick={seguir} autoFocus className="mt-6 h-11 w-full">
          {cambio.tipo === "sin-sesion" ? "Ir al acceso" : `Seguir como ${cambio.nombre}`}
        </Button>
      </div>
    </div>
  );
}
