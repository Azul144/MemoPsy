// src/lib/crisis/contacto-confianza.ts
// RF 4.3 - Contacto de confianza del paciente: una persona (familiar, amiga, pareja...) a la que MemoPsy le
// avisa por WhatsApp cuando el paciente toca «Avisar a mi psicólogo/a». Uno por paciente, lo carga el propio
// paciente en Mi cuenta. Solo se le escribe si el paciente confirmó que la persona sabe y aceptó (Ley 25.326).
import { initializeDatabase } from "@/lib/database";
export { VINCULOS } from "./contenido";

export interface ContactoConfianza {
  nombre: string;
  vinculo: string;
  telefono: string; // 5493704123456
  consentimiento: Date;
}


export async function contactoDelPaciente(pacienteId: number): Promise<ContactoConfianza | null> {
  const dataSource = await initializeDatabase();
  const [fila] = await dataSource.query(
    "SELECT nombre, vinculo, telefono, consentimiento FROM contacto_confianza WHERE id_paciente = ?",
    [pacienteId],
  );
  if (!fila) return null;
  return { nombre: fila.nombre, vinculo: fila.vinculo, telefono: fila.telefono, consentimiento: new Date(fila.consentimiento) };
}

// Crea o reemplaza el contacto. Si sigue siendo el mismo celular, conserva la fecha del consentimiento original.
export async function guardarContacto(pacienteId: number, datos: Omit<ContactoConfianza, "consentimiento">): Promise<void> {
  const dataSource = await initializeDatabase();
  await dataSource.query(
    `INSERT INTO contacto_confianza (id_paciente, nombre, vinculo, telefono, consentimiento)
     VALUES (?, ?, ?, ?, NOW())
     ON DUPLICATE KEY UPDATE
       consentimiento = IF(telefono = VALUES(telefono), consentimiento, NOW()),
       nombre = VALUES(nombre), vinculo = VALUES(vinculo), telefono = VALUES(telefono)`,
    [pacienteId, datos.nombre, datos.vinculo, datos.telefono],
  );
}

export async function borrarContacto(pacienteId: number): Promise<void> {
  const dataSource = await initializeDatabase();
  await dataSource.query("DELETE FROM contacto_confianza WHERE id_paciente = ?", [pacienteId]);
}

// "5493704123456" -> "3704123456" (código de área y número), para el formulario y el aviso al psicólogo
export function celularLegible(telefono: string): string {
  return telefono.replace(/^549/, "");
}
