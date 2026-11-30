// src/components/landing/Funciones.tsx
// Sitio público: tarjetas con las funciones principales del sistema.
import Image from "next/image";
import { Lock, FileText, CalendarDays, Bell, BellRing, Mail, ClipboardList, Send, BarChart3, HeartHandshake, Phone } from "lucide-react";

// Mosaico de funciones: cada tarjeta muestra una "mini pantalla" de lo que hace el sistema
export default function Funciones() {
  return (
    <section id="funciones" className="seccion-crema panel-landing bg-background px-6 py-16 sm:py-24">
      <div className="mx-auto max-w-6xl">
        <h2 data-revelar className="titulo max-w-2xl text-4xl text-crema sm:text-5xl">
          Todo lo que tu consultorio necesita, en una sola plataforma
        </h2>

        <div className="mt-14 grid gap-5 md:grid-cols-6">
          {/* Notas cifradas: tarjeta grande */}
          <article data-revelar style={{ "--retraso": "0ms" } as React.CSSProperties} className="group relative overflow-hidden rounded-[2rem] border border-foreground/10 bg-gradient-to-br from-superficie to-card p-8 md:col-span-4">
            <Encabezado icono={Lock} titulo="Notas cifradas">
              Cada nota clínica se guarda cifrada y solo la ve el psicólogo que la escribió. Cumple con la Ley 25.326.
            </Encabezado>

            {/* Mini nota */}
            <div className="mt-8 rounded-2xl border border-foreground/10 bg-background/70 p-5 transition-transform duration-500 group-hover:-translate-y-1">
              <div className="flex items-center justify-between">
                <span className="text-sm font-semibold text-crema">Sesión 5 · Azul C.</span>
                <span className="flex items-center gap-1.5 rounded-full bg-emerald-400/15 px-3 py-1 text-xs font-medium text-exito">
                  <Lock className="h-3 w-3" /> Cifrada
                </span>
              </div>
              <div className="mt-4 space-y-2.5">
                <div className="h-2.5 w-11/12 rounded-full bg-foreground/15" />
                <div className="h-2.5 w-4/5 rounded-full bg-foreground/15" />
                <div className="h-2.5 w-2/3 rounded-full bg-foreground/10" />
              </div>
              <div className="mt-5 flex flex-wrap gap-2">
                <span className="rounded-full bg-primary/15 px-3 py-1 text-xs text-dorado">estrés académico</span>
                <span className="rounded-full bg-primary/15 px-3 py-1 text-xs text-dorado">seguimiento</span>
              </div>
            </div>
          </article>

          {/* Agenda */}
          <article data-revelar style={{ "--retraso": "120ms" } as React.CSSProperties} className="group relative overflow-hidden rounded-[2rem] border border-foreground/10 bg-card p-8 md:col-span-2">
            <Encabezado icono={CalendarDays} titulo="Agenda terapéutica">
              Turnos sin superposiciones de horario.
            </Encabezado>

            {/* Mini calendario */}
            <div className="mt-8 space-y-2.5">
              {[
                { hora: "08:00", nombre: "Azul C.", libre: false },
                { hora: "09:00", nombre: "Libre", libre: true },
                { hora: "10:00", nombre: "Tomás A.", libre: false },
              ].map((turno) => (
                <div
                  key={turno.hora}
                  className={`flex items-center gap-3 rounded-xl px-4 py-2.5 text-sm transition-transform duration-500 group-hover:translate-x-1 ${
                    turno.libre ? "border border-dashed border-foreground/20 text-crema/50" : "bg-primary/15 text-crema"
                  }`}
                >
                  <span className="font-semibold text-dorado">{turno.hora}</span>
                  {turno.nombre}
                </div>
              ))}
            </div>
          </article>

          {/* Recordatorios */}
          <article data-revelar style={{ "--retraso": "240ms" } as React.CSSProperties} className="group relative overflow-hidden rounded-[2rem] border border-foreground/10 bg-card p-8 md:col-span-3">
            <Encabezado icono={Bell} titulo="Recordatorios">
              Tus pacientes reciben el recordatorio por email y un aviso en el sistema 24 horas antes de cada sesión. También por WhatsApp, si el consultorio lo activa.
            </Encabezado>

            {/* Mini email de recordatorio */}
            <div className="mt-8 max-w-xs rounded-2xl border border-foreground/10 bg-background/60 p-4 text-sm text-crema shadow-lg transition-transform duration-500 group-hover:-translate-y-1">
              <span className="flex items-center gap-2 text-xs text-crema/60">
                <Mail className="h-4 w-4 text-dorado" />
                Recordatorio de tu turno en MemoPsy
              </span>
              <p className="mt-2">Te recordamos que tenés turno con Carla Benítez el lun 7/12 a las 08:00.</p>
            </div>
          </article>

          {/* Informes */}
          <article data-revelar style={{ "--retraso": "360ms" } as React.CSSProperties} className="group relative overflow-hidden rounded-[2rem] border border-foreground/10 bg-gradient-to-br from-card to-superficie p-8 md:col-span-3">
            <Encabezado icono={FileText} titulo="Informes">
              El historial del paciente en un clic, antes de cada sesión.
            </Encabezado>

            {/* Mini lista de informes */}
            <ul className="mt-8 divide-y divide-foreground/10 rounded-2xl border border-foreground/10 bg-background/60">
              {[
                ["Sesión 5 · escala de estrés", "30 nov"],
                ["Sesión 4 · registro de pensamientos", "27 nov"],
                ["Primera entrevista", "5 nov"],
              ].map(([titulo, fecha]) => (
                <li key={titulo} className="flex items-center justify-between px-4 py-3 text-sm">
                  <span className="flex items-center gap-3 text-crema">
                    <FileText className="h-4 w-4 text-dorado" />
                    {titulo}
                  </span>
                  <span className="text-crema/50">{fecha}</span>
                </li>
              ))}
            </ul>
          </article>

          {/* Historia clínica */}
          <article data-revelar style={{ "--retraso": "0ms" } as React.CSSProperties} className="group relative overflow-hidden rounded-[2rem] border border-foreground/10 bg-card p-8 md:col-span-2">
            <Encabezado icono={ClipboardList} titulo="Historia clínica">
              Admisión, evolución y cierre del tratamiento en un solo lugar, cifrada y con descarga en PDF foliado, como pide la Ley 26.529.
            </Encabezado>
            <ol className="mt-8 space-y-2.5 text-sm">
              {["1. Datos de identificación", "2. Admisión y motivo de consulta", "3. Evolución", "4. Cierre del tratamiento"].map((apartado, i) => (
                <li
                  key={apartado}
                  data-revelar="izquierda"
                  style={{ "--retraso": `${300 + i * 130}ms` } as React.CSSProperties}
                  className={`rounded-xl px-4 py-2.5 transition-transform duration-500 group-hover:translate-x-1 ${i === 2 ? "bg-primary/15 text-crema" : "border border-foreground/10 text-crema/70"}`}
                >
                  {apartado}
                </li>
              ))}
            </ol>
          </article>

          {/* Crisis: el mismo ícono que usa el sistema (manos que se dan apoyo); los pasos aparecen de a uno */}
          <article data-revelar style={{ "--retraso": "120ms" } as React.CSSProperties} className="group relative flex flex-col overflow-hidden rounded-[2rem] border border-foreground/10 bg-card p-8 md:col-span-2">
            <Encabezado icono={HeartHandshake} titulo="Aviso de crisis">
              Tu paciente te avisa con un toque desde su cuenta y, si quiere, también a una persona de confianza.
            </Encabezado>
            <span
              data-revelar
              style={{ "--retraso": "250ms" } as React.CSSProperties}
              className="mt-7 flex items-center gap-3 rounded-xl border border-peligro/30 bg-red-500/10 px-4 py-2.5 text-sm font-semibold text-peligro transition-transform duration-500 group-hover:-translate-y-0.5"
            >
              <HeartHandshake className="h-4 w-4" aria-hidden="true" />
              Avisar a mi psicólogo/a
            </span>
            <ol className="relative mt-7 space-y-6 border-l border-dashed border-foreground/20 pl-6">
              {[
                { icono: BellRing, titulo: "Te llega al instante", texto: "En el sistema y por email, con el día y la hora." },
                { icono: Lock, titulo: "Sin el motivo", texto: "Nunca se manda qué le pasa: lo hablan ustedes." },
                { icono: Phone, titulo: "Ayuda inmediata", texto: "Tu paciente ve el 911 y el 0800 999 0091." },
              ].map((paso, i) => (
                <li key={paso.titulo} data-revelar="izquierda" style={{ "--retraso": `${400 + i * 180}ms` } as React.CSSProperties} className="relative">
                  <span className="absolute -left-[2.35rem] flex h-7 w-7 items-center justify-center rounded-full border border-foreground/15 bg-card">
                    <paso.icono className="h-3.5 w-3.5 text-dorado" aria-hidden="true" />
                  </span>
                  <p className="font-semibold text-crema">{paso.titulo}</p>
                  <p className="mt-0.5 text-sm leading-relaxed text-crema/65">{paso.texto}</p>
                </li>
              ))}
            </ol>
          </article>

          {/* Derivaciones */}
          <article data-revelar style={{ "--retraso": "240ms" } as React.CSSProperties} className="group relative overflow-hidden rounded-[2rem] border border-foreground/10 bg-gradient-to-br from-card to-superficie p-8 md:col-span-2">
            <Encabezado icono={Send} titulo="Derivaciones">
              Cuando el caso lo requiere, derivás a otro profesional de la salud con una carta en PDF y seguís su respuesta.
            </Encabezado>
            <div className="mt-8 space-y-3">
              {[
                { titulo: "Derivación a Clínica médica", estado: "Pendiente", detalle: "Carta lista para descargar · el paciente la ve en su cuenta", listo: false },
                { titulo: "Derivación a Psiquiatría", estado: "Respondida", detalle: "La respuesta del profesional quedó adjunta", listo: true },
              ].map((d, i) => (
                <div
                  key={d.titulo}
                  data-revelar
                  style={{ "--retraso": `${350 + i * 180}ms` } as React.CSSProperties}
                  className="rounded-2xl border border-foreground/10 bg-background/60 p-4 text-sm shadow-lg transition-transform duration-500 group-hover:-translate-y-1"
                >
                  <div className="flex items-center justify-between gap-3">
                    <span className="font-semibold text-crema">{d.titulo}</span>
                    <span className={`shrink-0 rounded-full border px-2.5 py-0.5 text-xs ${d.listo ? "border-exito/50 text-exito" : "border-primary/60 text-dorado"}`}>{d.estado}</span>
                  </div>
                  <p className="mt-2 text-crema/60">{d.detalle}</p>
                </div>
              ))}
            </div>
          </article>

          {/* Estadísticas */}
          <article data-revelar style={{ "--retraso": "0ms" } as React.CSSProperties} className="group relative overflow-hidden rounded-[2rem] border border-foreground/10 bg-gradient-to-br from-superficie to-card p-8 md:col-span-6 lg:grid lg:grid-cols-[1fr_1.5fr] lg:items-center lg:gap-10">
            <Encabezado icono={BarChart3} titulo="Tu consultorio en números">
              Pacientes atendidos, asistencia y motivos de consulta más frecuentes. Solo lo ves vos, sin comparaciones con otros colegas.
            </Encabezado>
            {/* Captura real del panel (datos de demostración) */}
            <Image
              src="/assets/capturas/consultorio-en-numeros.jpg"
              alt="Panel «Tu consultorio en números»: pacientes atendidos, admisiones, sesiones con su asistencia, derivaciones, motivos de consulta y actividades"
              width={1100}
              height={840}
              sizes="(min-width: 1024px) 640px, 90vw"
              className="mt-8 h-auto w-full rounded-2xl lg:mt-0 border border-foreground/10 transition-transform duration-500 group-hover:-translate-y-1"
            />
          </article>

        </div>
      </div>
    </section>
  );
}

function Encabezado({
  icono: Icono,
  titulo,
  children,
}: {
  icono: React.ElementType;
  titulo: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/15">
        <Icono className="h-6 w-6 text-dorado" />
      </span>
      <h3 className="mt-5 text-2xl font-semibold text-crema">{titulo}</h3>
      <p className="mt-2 max-w-md leading-relaxed text-crema/70">{children}</p>
    </div>
  );
}
