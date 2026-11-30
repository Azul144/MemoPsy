// src/components/landing/PreguntasFrecuentes.tsx
// Sitio público: las dudas que más aparecen antes de usar MemoPsy (instalación, privacidad, pacientes, crisis).
// Acordeón con <details>: funciona sin JavaScript y con teclado.
import { ChevronDown } from "lucide-react";

const preguntas = [
  {
    pregunta: "¿Tengo que instalar algo?",
    respuesta: "No. MemoPsy funciona en el navegador, desde la computadora o el celular. Entrás con tu email y tu contraseña.",
  },
  {
    pregunta: "¿Quién puede leer mis notas?",
    respuesta:
      "Solo vos. Las notas, la historia clínica y las imágenes se guardan cifradas. La recepción ve turnos y pagos, nunca lo clínico, y cada acceso queda registrado.",
  },
  {
    pregunta: "¿La IA escribe mis notas?",
    respuesta: "No decide nada por vos: ordena lo que dictaste en el formato de la nota. Vos la revisás, la corregís y elegís qué se guarda.",
  },
  {
    pregunta: "¿Mis pacientes tienen que usar MemoPsy?",
    respuesta:
      "No es obligatorio: para atenderlos alcanza con sus datos. Si les das acceso, les llega un email para crear su contraseña y desde su cuenta ven sus turnos, sus pautas y actividades, y pueden reprogramar.",
  },
  {
    pregunta: "¿Qué pasa si un paciente está en crisis?",
    respuesta:
      "Desde su cuenta te avisa con un toque, y también puede avisarle a una persona de confianza. En la misma pantalla tiene los teléfonos de emergencia (911 y 0800 999 0091). MemoPsy no reemplaza la atención de urgencia.",
  },
  {
    pregunta: "¿Sirve para las sesiones por videollamada?",
    respuesta: "Sí. Cuando el turno es remoto, el enlace de Google Meet se genera solo y el paciente entra con un toque.",
  },
  {
    pregunta: "¿Puedo descargar la historia clínica?",
    respuesta: "Sí, en PDF foliado, como pide la Ley 26.529 de derechos del paciente. También las cartas de derivación.",
  },
];

export default function PreguntasFrecuentes() {
  return (
    <section id="preguntas" className="bg-gradient-to-b from-background via-superficie to-background px-6 py-20 sm:py-28">
      <div className="mx-auto max-w-3xl">
        <h2 data-revelar className="titulo text-center text-4xl text-balance text-crema sm:text-5xl">Preguntas frecuentes</h2>
        <p data-revelar style={{ "--retraso": "120ms" } as React.CSSProperties} className="mx-auto mt-4 max-w-xl text-center text-lg text-balance text-crema/75">
          Lo que más nos preguntan antes de empezar.
        </p>

        <div className="mt-12 space-y-3">
          {preguntas.map((p, i) => (
            <details
              key={p.pregunta}
              data-revelar
              style={{ "--retraso": `${150 + i * 70}ms` } as React.CSSProperties}
              className="group rounded-2xl border border-foreground/10 bg-card px-6 py-5 open:border-primary/40"
            >
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-lg font-semibold text-crema [&::-webkit-details-marker]:hidden">
                {p.pregunta}
                <ChevronDown className="h-5 w-5 shrink-0 text-dorado transition-transform duration-300 group-open:rotate-180" aria-hidden="true" />
              </summary>
              <p className="mt-3 leading-relaxed text-crema/75">{p.respuesta}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}
