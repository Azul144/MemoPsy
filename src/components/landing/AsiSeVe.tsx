// src/components/landing/AsiSeVe.tsx
// Sitio público: una captura real del sistema (la semana de la agenda de una psicóloga de la demo),
// para que se vea cómo es MemoPsy por dentro y no solo tarjetas de ejemplo.
import Image from "next/image";
import FondoAnimado from "@/components/comunes/FondoAnimado";

export default function AsiSeVe() {
  return (
    <section id="asi-se-ve" className="relative overflow-hidden px-6 pt-10 pb-16 sm:pt-16 sm:pb-24">
      <FondoAnimado intensidad="suave" className="desvanecer-bordes" />
      <div className="relative mx-auto max-w-6xl">
        <div data-revelar className="mx-auto max-w-2xl text-center">
          <h2 className="titulo text-4xl text-balance text-crema sm:text-5xl">Así se ve por dentro</h2>
          <p className="mt-4 text-lg text-balance text-crema/75">
            La semana de una psicóloga en MemoPsy: cada paciente con su horario pactado y los lugares libres a la vista.
          </p>
        </div>

        {/* Marco de navegador con la captura, con un brillo suave detrás */}
        <div className="relative mt-12">
        <div aria-hidden className="pointer-events-none absolute -inset-x-10 -inset-y-12 rounded-[4rem] bg-[radial-gradient(ellipse_at_center,var(--mancha-1),transparent_70%)] blur-2xl" />
        <figure data-revelar style={{ "--retraso": "150ms" } as React.CSSProperties} className="seccion-crema relative overflow-hidden rounded-[1.75rem] border border-foreground/10 bg-card shadow-2xl shadow-black/40">
          <div className="flex items-center gap-2 border-b border-foreground/10 bg-superficie px-5 py-3" aria-hidden="true">
            <span className="h-3 w-3 rounded-full bg-foreground/20" />
            <span className="h-3 w-3 rounded-full bg-foreground/20" />
            <span className="h-3 w-3 rounded-full bg-foreground/20" />
            <span className="ml-3 truncate rounded-full bg-background/60 px-4 py-1 text-xs text-crema/50">memopsy.onrender.com/sesiones</span>
          </div>
          <Image
            src="/assets/capturas/agenda-semana-clara.jpg"
            alt="Pantalla de Turnos de MemoPsy: la semana de una psicóloga, de lunes a viernes, con los pacientes de cada horario y los lugares libres"
            width={1600}
            height={658}
            sizes="(min-width: 1152px) 1152px, 100vw"
            className="h-auto w-full"
          />
          <figcaption className="border-t border-foreground/10 px-5 py-3 text-sm text-crema/55">
            Captura del sistema con pacientes de demostración.
          </figcaption>
        </figure>
        </div>
      </div>
    </section>
  );
}
