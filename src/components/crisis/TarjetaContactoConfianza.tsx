"use client";
// src/components/crisis/TarjetaContactoConfianza.tsx
// RF 4.3 - Mi cuenta (solo pacientes): contacto de confianza. Si el paciente toca «Avisar a mi psicólogo/a»,
// a esta persona también le llega un WhatsApp con el día y la hora (nunca el motivo). Antes de guardarlo,
// el paciente confirma que la persona sabe y aceptó recibir el aviso (Ley 25.326).
import { type FormEvent, useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { avisoError, avisoExito } from "@/lib/avisos";
import { VINCULOS, VINCULOS_A_ESCRIBIR } from "@/lib/crisis/contenido";
import { AYUDA_CELULAR } from "@/lib/telefono";

interface Contacto {
  nombre: string;
  vinculo: string;
  vinculoOtro: string;
  telefono: string;
}

const VACIO: Contacto = { nombre: "", vinculo: "", vinculoOtro: "", telefono: "" };

// Lo guardado: si no es de la lista, es lo que el paciente escribió en «Otro»
const desdeGuardado = (d: { nombre: string; vinculo: string; telefono: string }): Contacto =>
  (VINCULOS as readonly string[]).includes(d.vinculo) ? { ...d, vinculoOtro: "" } : { ...d, vinculo: "Otro", vinculoOtro: d.vinculo };
const estiloCampo = "border-borde-fuerte bg-background text-foreground";

export default function TarjetaContactoConfianza() {
  const [contacto, setContacto] = useState<Contacto | null>(null);
  const [guardado, setGuardado] = useState(false);
  const [acepta, setAcepta] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [borrando, setBorrando] = useState(false);

  useEffect(() => {
    fetch("/api/usuarios/me/contacto-confianza")
      .then(async (r) => {
        if (!r.ok) throw new Error();
        const datos: Omit<Contacto, "vinculoOtro"> | null = await r.json();
        setContacto(datos ? desdeGuardado(datos) : VACIO);
        setGuardado(Boolean(datos));
        setAcepta(Boolean(datos));
      })
      .catch(() => avisoError("No se pudo cargar tu contacto de confianza."));
  }, []);

  if (!contacto) return null;

  async function guardar(e: FormEvent) {
    e.preventDefault();
    if (!contacto) return;
    setGuardando(true);
    try {
      const r = await fetch("/api/usuarios/me/contacto-confianza", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...contacto, acepta }),
      });
      const respuesta = await r.json().catch(() => null);
      if (!r.ok) throw new Error(respuesta?.error || "No se pudo guardar tu contacto de confianza.");
      setContacto({ ...contacto, telefono: respuesta.telefono });
      setGuardado(true);
      avisoExito("Contacto de confianza guardado.");
    } catch (error) {
      avisoError((error as Error).message);
    } finally {
      setGuardando(false);
    }
  }

  async function borrar() {
    setBorrando(true);
    try {
      const r = await fetch("/api/usuarios/me/contacto-confianza", { method: "DELETE" });
      if (!r.ok) throw new Error();
      setContacto(VACIO);
      setGuardado(false);
      setAcepta(false);
      avisoExito("Contacto de confianza borrado. Los avisos le llegan solo a tu psicólogo/a.");
    } catch {
      avisoError("No se pudo borrar tu contacto de confianza.");
    } finally {
      setBorrando(false);
    }
  }

  return (
    <form onSubmit={guardar} className="h-fit space-y-4 rounded-2xl border border-borde bg-card p-5">
      <div>
        <h2 className="text-lg font-semibold text-dorado">Contacto de confianza</h2>
        <p className="mt-1 text-sm text-suave">
          Si tocás «Avisar a mi psicólogo/a», a esta persona también le llega un WhatsApp con el día y la hora, para que
          pueda acompañarte. No le contamos qué te pasa. Es opcional.
        </p>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="contactoNombre" className="text-texto-2">Nombre</Label>
        <Input id="contactoNombre" value={contacto.nombre} maxLength={100} required onChange={(e) => setContacto({ ...contacto, nombre: e.target.value })} className={estiloCampo} />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="contactoVinculo" className="text-texto-2">¿Qué es de vos?</Label>
        <select
          id="contactoVinculo"
          value={contacto.vinculo}
          required
          onChange={(e) => setContacto({ ...contacto, vinculo: e.target.value })}
          className={`h-10 w-full rounded-md border px-3 text-sm ${estiloCampo}`}
        >
          <option value="" disabled>Elegí una opción</option>
          {VINCULOS.map((v) => (
            <option key={v} value={v}>{v === "Otro" ? "Otro (lo escribís vos)" : v}</option>
          ))}
        </select>
        {VINCULOS_A_ESCRIBIR.includes(contacto.vinculo) && (
          <Input
            aria-label="¿Qué es de vos? Escribilo"
            value={contacto.vinculoOtro}
            maxLength={50}
            required
            placeholder={contacto.vinculo === "Otro familiar" ? "Ej.: tía, abuelo, prima" : "Ej.: vecina, padrino, compañera de trabajo"}
            onChange={(e) => setContacto({ ...contacto, vinculoOtro: e.target.value })}
            className={`mt-2 ${estiloCampo}`}
          />
        )}
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="contactoTelefono" className="text-texto-2">Celular con WhatsApp</Label>
        <Input id="contactoTelefono" value={contacto.telefono} required inputMode="tel" onChange={(e) => setContacto({ ...contacto, telefono: e.target.value })} className={estiloCampo} />
        <p className="text-sm text-tenue">{AYUDA_CELULAR}</p>
      </div>
      <div className="flex items-start gap-3">
        <Checkbox id="contactoAcepta" checked={acepta} onCheckedChange={(marcado) => setAcepta(Boolean(marcado))} className="mt-0.5 border-borde-fuerte" />
        <Label htmlFor="contactoAcepta" className="cursor-pointer text-sm font-normal leading-snug text-texto-2">
          Le conté a esta persona y aceptó que MemoPsy le escriba por WhatsApp cuando yo avise que estoy en un momento difícil.
        </Label>
      </div>
      <div className="flex flex-wrap gap-3">
        <Button type="submit" disabled={guardando || !acepta} className="bg-primary text-primary-foreground hover:bg-opacity-80">
          {guardando && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
          Guardar contacto
        </Button>
        {guardado && (
          <Button type="button" variant="outline" disabled={borrando} onClick={borrar} className="border-borde-fuerte">
            {borrando && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Borrar contacto
          </Button>
        )}
      </div>
    </form>
  );
}
