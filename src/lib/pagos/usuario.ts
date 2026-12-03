// Nombre y perfil de quien usa el sistema, como figura en pagos y comprobantes
// (p. ej. "Sofía Romero (Recepcionista)").
export function nombreDeUsuario(user: { persona?: { nombre?: string; apellido?: string } | null; perfiles?: { nombre?: string }[]; email?: string | null }): string {
  const nombre = user.persona ? `${user.persona.nombre ?? ""} ${user.persona.apellido ?? ""}`.trim() : ""
  const perfil = (user.perfiles ?? []).map((p) => p?.nombre).filter(Boolean)[0]
  return `${nombre || user.email || "Usuario"}${perfil ? ` (${perfil})` : ""}`.slice(0, 120)
}
