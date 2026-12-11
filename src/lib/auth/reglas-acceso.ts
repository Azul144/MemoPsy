// src/lib/auth/reglas-acceso.ts
// Control de acceso por rol (RF 4.1 y RF 4.2 del TIF).
// Cada regla dice qué permisos hacen falta para entrar a una página o usar una API.
// Alcanza con tener UNO de los permisos de la lista.
// El middleware revisa estas reglas en CADA pedido, antes de llegar a la página o a la API.
//
// Importante: si una ruta de la API no figura acá, queda BLOQUEADA (se deniega por defecto).
// Así, si en el futuro se agrega una API nueva y nadie le define permisos, no queda abierta.

type Metodo = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

interface Regla {
  ruta: string; // "[id]" = cualquier valor en esa parte de la dirección
  metodos?: Metodo[]; // si no se indica, vale para todos
  permisos: string[] | "cualquiera"; // "cualquiera" = alcanza con haber iniciado sesión
}

// Grupos de permisos que se repiten
const VER_USUARIOS = ["Ver Usuarios"];
const GESTIONA_USUARIOS = ["Registrar Usuario", "Editar Usuario"];
const GESTIONA_PERFILES = ["Ver Perfiles", "Registrar Perfil", "Editar Perfil"];
const AGENDA = ["Ver Sesiones", "Registrar Sesión", "Editar Sesión"];
// RF 3.5 - Pantalla «Pagos»: "Registrar Pago" (psicólogo y recepción) o "Ver Pagos" (administrador, solo lectura)
const PAGOS = ["Registrar Pago", "Ver Pagos"];
// Ver la lista de pacientes: NO alcanza con "Ver Sesiones" ni "Ver Informes",
// porque el paciente también tiene esos permisos (para ver lo suyo).
// La historia clínica la lleva el psicólogo tratante
const HISTORIA_CLINICA = ["Registrar Informe", "Editar Informe"];
const BUSCA_PACIENTES = ["Registrar Sesión", "Editar Sesión", "Registrar Informe", "Editar Informe", "Ver Usuarios"];

// ----- PÁGINAS -----
export const REGLAS_PAGINAS: Regla[] = [
  { ruta: "/welcome", permisos: "cualquiera" },
  { ruta: "/cuenta", permisos: "cualquiera" },
  { ruta: "/usuarios/registrar", permisos: ["Registrar Usuario"] },
  { ruta: "/usuarios/editar/[id]", permisos: ["Editar Usuario"] },
  { ruta: "/usuarios/listar", permisos: VER_USUARIOS },
  { ruta: "/usuarios", permisos: [...VER_USUARIOS, ...GESTIONA_USUARIOS] },
  { ruta: "/perfiles/registrar", permisos: ["Registrar Perfil"] },
  { ruta: "/perfiles/editar/[id]", permisos: ["Editar Perfil"] },
  { ruta: "/perfiles/listar", permisos: ["Ver Perfiles"] },
  { ruta: "/perfiles", permisos: GESTIONA_PERFILES },
  { ruta: "/sesiones", permisos: AGENDA },
  // RF 3.5 - Lista de pagos y comprobantes: psicólogo (lo suyo), recepción (todo) y administrador (todo, solo lectura)
  { ruta: "/pagos", permisos: PAGOS },
  { ruta: "/informes/registrar", permisos: ["Registrar Informe"] },
  { ruta: "/informes/editar/[id]", permisos: ["Editar Informe"] },
  { ruta: "/informes/detalle/[id]", permisos: ["Ver Informes"] },
  { ruta: "/informes/lista", permisos: ["Ver Informes"] },
  { ruta: "/informes/seguimiento", permisos: ["Ver Informes"] },
  // Historia clínica: solo el psicólogo (el paciente no tiene estos permisos)
  { ruta: "/informes/historias/[id]", permisos: HISTORIA_CLINICA },
  { ruta: "/informes/historias", permisos: HISTORIA_CLINICA },
  // Carpeta de cada paciente: turnos, notas, seguimientos e historia clínica del psicólogo tratante
  { ruta: "/informes/carpetas/[id]", permisos: HISTORIA_CLINICA },
  { ruta: "/informes/carpetas", permisos: HISTORIA_CLINICA },
  { ruta: "/informes", permisos: ["Ver Informes", "Registrar Informe"] },
  { ruta: "/auditoria/recepcion", permisos: ["Ver Auditoría"] },
  { ruta: "/auditoria", permisos: ["Ver Auditoría"] },
  // RF 4.3 - Aviso de crisis al psicólogo (la página y la API controlan además que sea un paciente)
  { ruta: "/crisis", permisos: "cualquiera" },
];

// ----- API -----
export const REGLAS_API: Regla[] = [
  // Cuenta propia
  { ruta: "/api/auth/mfa", permisos: "cualquiera" },
  { ruta: "/api/usuarios/me", metodos: ["GET", "PUT"], permisos: "cualquiera" },
  { ruta: "/api/usuarios/me/contrasena", metodos: ["POST"], permisos: "cualquiera" },
  { ruta: "/api/usuarios/me/foto", metodos: ["GET", "PUT", "DELETE"], permisos: "cualquiera" },
  // Contacto de confianza: la ruta valida además que sea un paciente y toca solo el suyo
  { ruta: "/api/usuarios/me/contacto-confianza", metodos: ["GET", "PUT", "DELETE"], permisos: "cualquiera" },

  // Usuarios
  { ruta: "/api/usuarios", metodos: ["GET"], permisos: VER_USUARIOS },
  { ruta: "/api/usuarios", metodos: ["POST"], permisos: ["Registrar Usuario"] },
  { ruta: "/api/usuarios/[id]", metodos: ["GET"], permisos: [...VER_USUARIOS, "Editar Usuario"] },
  { ruta: "/api/usuarios/[id]", metodos: ["PUT", "PATCH"], permisos: ["Editar Usuario"] },
  { ruta: "/api/usuarios/[id]", metodos: ["DELETE"], permisos: ["Eliminar Usuario"] },
  { ruta: "/api/usuarios/[id]/estado", metodos: ["PATCH"], permisos: ["Editar Usuario"] },
  { ruta: "/api/usuarios/[id]/toggle-status", metodos: ["PATCH"], permisos: ["Editar Usuario"] },
  { ruta: "/api/usuarios/[id]/change-password", metodos: ["POST"], permisos: ["Editar Usuario"] },
  { ruta: "/api/usuarios/[id]/bienvenida", metodos: ["POST"], permisos: ["Editar Usuario"] },
  { ruta: "/api/usuarios/[id]/perfiles", metodos: ["GET"], permisos: [...VER_USUARIOS, "Editar Usuario", "Asignar Perfil"] },
  { ruta: "/api/usuarios/[id]/perfiles", metodos: ["PUT"], permisos: ["Editar Usuario", "Asignar Perfil"] },
  { ruta: "/api/personas", metodos: ["GET"], permisos: [...VER_USUARIOS, ...GESTIONA_USUARIOS] },
  { ruta: "/api/personas", metodos: ["POST"], permisos: ["Registrar Usuario"] },
  { ruta: "/api/personas/[id]", metodos: ["GET"], permisos: [...VER_USUARIOS, ...GESTIONA_USUARIOS] },
  { ruta: "/api/obras-sociales", metodos: ["GET"], permisos: [...GESTIONA_USUARIOS, ...VER_USUARIOS, ...AGENDA] },
  { ruta: "/api/obras-sociales/editar", metodos: ["GET"], permisos: [...GESTIONA_USUARIOS, ...VER_USUARIOS] },
  { ruta: "/api/obras-sociales/[id]", metodos: ["GET"], permisos: [...GESTIONA_USUARIOS, ...VER_USUARIOS, ...AGENDA] },
  { ruta: "/api/obras-sociales/[id]", metodos: ["PUT"], permisos: ["Editar Usuario"] },
  { ruta: "/api/obras-sociales/[id]", metodos: ["DELETE"], permisos: ["Eliminar Usuario"] },

  // Pacientes y psicólogos
  { ruta: "/api/pacientes", metodos: ["GET"], permisos: BUSCA_PACIENTES },
  // Alta rápida de un paciente nuevo (sin cuenta) desde la nota clínica o el turno
  { ruta: "/api/pacientes", metodos: ["POST"], permisos: ["Registrar Informe", "Registrar Sesión"] },
  { ruta: "/api/pacientes/[id]/acceso", metodos: ["POST"], permisos: ["Registrar Informe", "Registrar Sesión"] },
  { ruta: "/api/pacientes/buscar", metodos: ["GET"], permisos: BUSCA_PACIENTES },
  { ruta: "/api/pacientes/[id]", metodos: ["GET"], permisos: BUSCA_PACIENTES },
  { ruta: "/api/pacientes/[id]", metodos: ["PUT"], permisos: ["Editar Usuario"] },
  { ruta: "/api/pacientes/[id]", metodos: ["DELETE"], permisos: ["Eliminar Usuario"] },
  { ruta: "/api/psicologos", metodos: ["GET"], permisos: [...AGENDA, "Asignar Profesional", ...VER_USUARIOS] },
  { ruta: "/api/psicologos/buscar", metodos: ["GET"], permisos: [...AGENDA, "Asignar Profesional", ...VER_USUARIOS] },
  { ruta: "/api/psicologos/[id]", metodos: ["GET"], permisos: [...AGENDA, "Asignar Profesional", ...VER_USUARIOS] },

  // Perfiles y permisos
  { ruta: "/api/perfiles", metodos: ["GET"], permisos: [...GESTIONA_PERFILES, ...GESTIONA_USUARIOS, ...VER_USUARIOS, "Asignar Perfil"] },
  { ruta: "/api/perfiles", metodos: ["POST"], permisos: ["Registrar Perfil"] },
  { ruta: "/api/perfiles/usuarios", metodos: ["GET"], permisos: ["Ver Perfiles", "Asignar Perfil"] },
  { ruta: "/api/perfiles/[id]", metodos: ["GET"], permisos: GESTIONA_PERFILES },
  { ruta: "/api/perfiles/[id]", metodos: ["PUT"], permisos: ["Editar Perfil"] },
  { ruta: "/api/perfiles/[id]", metodos: ["DELETE"], permisos: ["Eliminar Perfil"] },
  { ruta: "/api/permisos", metodos: ["GET"], permisos: GESTIONA_PERFILES },
  { ruta: "/api/permisos/[id]", metodos: ["GET"], permisos: GESTIONA_PERFILES },
  { ruta: "/api/permisos/[id]", metodos: ["PUT", "DELETE"], permisos: ["Editar Perfil"] },
  { ruta: "/api/modulos", metodos: ["GET"], permisos: GESTIONA_PERFILES },
  { ruta: "/api/modulos", metodos: ["POST"], permisos: ["Editar Perfil"] },
  { ruta: "/api/modulos/[id]", metodos: ["GET"], permisos: GESTIONA_PERFILES },
  { ruta: "/api/modulos/[id]", metodos: ["PUT", "DELETE"], permisos: ["Editar Perfil"] },
  { ruta: "/api/acciones", metodos: ["GET"], permisos: GESTIONA_PERFILES },
  { ruta: "/api/acciones", metodos: ["POST"], permisos: ["Editar Perfil"] },
  { ruta: "/api/acciones/[id]", metodos: ["GET"], permisos: GESTIONA_PERFILES },
  { ruta: "/api/acciones/[id]", metodos: ["PUT", "DELETE"], permisos: ["Editar Perfil"] },

  // Sesiones (agenda)
  { ruta: "/api/sesiones", metodos: ["GET"], permisos: ["Ver Sesiones"] },
  { ruta: "/api/sesiones", metodos: ["POST"], permisos: ["Registrar Sesión"] },
  { ruta: "/api/sesiones/[id]", metodos: ["GET"], permisos: ["Ver Sesiones"] },
  { ruta: "/api/sesiones/[id]", metodos: ["PUT", "PATCH"], permisos: ["Editar Sesión", "Asignar Profesional"] },
  { ruta: "/api/sesiones/[id]", metodos: ["DELETE"], permisos: ["Eliminar Sesión"] },
  // Pagos de la sesión (RF 3.5): solo quien tiene "Registrar Pago" (psicólogo / recepcionista).
  { ruta: "/api/sesiones/[id]/pago", metodos: ["PATCH"], permisos: ["Registrar Pago"] },
  // Cambiar el estado del turno (confirmar / cancelar / reprogramar).
  { ruta: "/api/sesiones/[id]/estado", metodos: ["PATCH"], permisos: ["Editar Sesión"] },
  // RF 3.3 - Mandar en el momento el recordatorio del turno (email y WhatsApp).
  { ruta: "/api/sesiones/[id]/recordatorio", metodos: ["POST"], permisos: ["Editar Sesión"] },
  // RF 4.3 - El paciente mueve su turno a un horario habilitado (la ruta valida además que sea su turno).
  { ruta: "/api/sesiones/[id]/reprogramar", metodos: ["GET", "POST"], permisos: ["Ver Sesiones"] },
  // RF 4.3 - Horarios que el psicólogo habilita (la ruta valida que sean los suyos, o que sea recepción).
  { ruta: "/api/horarios-disponibles", metodos: ["GET", "PUT"], permisos: AGENDA },
  // RF 3.6 - Horario pactado: lo ven todos los que ven la agenda; lo cambian psicólogo y recepción (la ruta filtra por alcance)
  { ruta: "/api/pactos", metodos: ["GET"], permisos: ["Ver Sesiones"] },
  { ruta: "/api/pactos", metodos: ["PUT", "PATCH"], permisos: ["Editar Sesión"] },
  // RF 3.2 / 3.3 - Avisos propios: cada uno ve solo los suyos.
  { ruta: "/api/notificaciones", metodos: ["GET", "PATCH"], permisos: "cualquiera" },
  // RF 4.3 - Aviso de crisis al psicólogo (la ruta valida además que sea un paciente)
  { ruta: "/api/crisis/aviso", metodos: ["POST"], permisos: "cualquiera" },
  { ruta: "/api/medios-de-pago", metodos: ["GET"], permisos: PAGOS },
  // RF 3.5 - Lista de pagos, su PDF y el comprobante de cada pago (las rutas filtran por alcance)
  { ruta: "/api/pagos", metodos: ["GET"], permisos: PAGOS },
  { ruta: "/api/pagos/pdf", metodos: ["GET"], permisos: PAGOS },
  { ruta: "/api/pagos/[id]/comprobante", metodos: ["GET"], permisos: PAGOS },
  { ruta: "/api/estados", metodos: ["GET"], permisos: AGENDA },
  { ruta: "/api/estados/[id]", metodos: ["GET"], permisos: AGENDA },
  { ruta: "/api/estados/[id]", metodos: ["PUT", "DELETE"], permisos: ["Eliminar Sesión"] },
  { ruta: "/api/modalidades", metodos: ["GET"], permisos: AGENDA },
  { ruta: "/api/modalidades/[id]", metodos: ["GET"], permisos: AGENDA },
  { ruta: "/api/modalidades/[id]", metodos: ["PUT", "DELETE"], permisos: ["Eliminar Sesión"] },

  // Informes (notas clínicas)
  { ruta: "/api/informes", metodos: ["GET"], permisos: ["Ver Informes"] },
  { ruta: "/api/informes", metodos: ["POST"], permisos: ["Registrar Informe"] },
  // Propuesta de la IA para ordenar la nota dictada (no guarda nada)
  { ruta: "/api/informes/estructurar", metodos: ["GET", "POST"], permisos: ["Registrar Informe", "Editar Informe"] },
  { ruta: "/api/informes/[id]", metodos: ["GET"], permisos: ["Ver Informes"] },
  // RF 2.5 - PDF de la nota (la ruta valida además que sea el autor o un paciente asociado)
  { ruta: "/api/informes/[id]/pdf", metodos: ["GET"], permisos: ["Ver Informes"] },
  { ruta: "/api/informes/[id]", metodos: ["PUT"], permisos: ["Editar Informe"] },
  // Imágenes de la nota (las rutas validan además que sea el autor, o un paciente de la nota si la imagen está compartida)
  { ruta: "/api/informes/[id]/imagenes", metodos: ["GET"], permisos: ["Ver Informes"] },
  { ruta: "/api/informes/[id]/imagenes", metodos: ["POST"], permisos: ["Registrar Informe", "Editar Informe"] },
  { ruta: "/api/informes/[id]/imagenes/[id]", metodos: ["GET"], permisos: ["Ver Informes"] },
  { ruta: "/api/informes/[id]/imagenes/[id]", metodos: ["PATCH"], permisos: ["Registrar Informe", "Editar Informe"] },
  { ruta: "/api/informes/[id]", metodos: ["DELETE"], permisos: ["Eliminar Informe"] },
  // RF 2.4 - Informe de seguimiento para el paciente (las rutas validan además que sea el autor o un paciente de la nota)
  { ruta: "/api/informes/[id]/seguimiento", metodos: ["GET"], permisos: ["Ver Informes"] },
  { ruta: "/api/informes/[id]/seguimiento", metodos: ["PUT"], permisos: ["Registrar Informe", "Editar Informe"] },
  { ruta: "/api/seguimientos", metodos: ["GET"], permisos: ["Ver Informes"] },
  { ruta: "/api/seguimientos/[id]/pdf", metodos: ["GET"], permisos: ["Ver Informes"] },
  { ruta: "/api/actividades-seguimiento/[id]", metodos: ["PATCH"], permisos: ["Ver Informes"] },

  // Historia clínica del paciente (las rutas validan además que sea un psicólogo; cada uno ve solo la suya)
  { ruta: "/api/historias-clinicas", metodos: ["GET"], permisos: HISTORIA_CLINICA },
  { ruta: "/api/carpetas", metodos: ["GET"], permisos: HISTORIA_CLINICA },
  { ruta: "/api/carpetas/[id]", metodos: ["GET"], permisos: HISTORIA_CLINICA },
  { ruta: "/api/historias-clinicas/[id]", metodos: ["GET", "PUT"], permisos: HISTORIA_CLINICA },
  { ruta: "/api/historias-clinicas/[id]/pdf", metodos: ["GET"], permisos: HISTORIA_CLINICA },

  // Derivación a otro profesional (Ley 461 de Formosa, art. 11 b). La lista y la carta las ven también los pacientes:
  // las rutas validan que sea el psicólogo que derivó o el paciente derivado.
  { ruta: "/api/derivaciones", metodos: ["GET"], permisos: "cualquiera" },
  { ruta: "/api/derivaciones", metodos: ["POST"], permisos: HISTORIA_CLINICA },
  { ruta: "/api/derivaciones/[id]", metodos: ["PATCH"], permisos: HISTORIA_CLINICA },
  { ruta: "/api/derivaciones/[id]/pdf", metodos: ["GET"], permisos: "cualquiera" },
  { ruta: "/api/derivaciones/[id]/adjuntos", metodos: ["POST"], permisos: HISTORIA_CLINICA },
  { ruta: "/api/derivaciones/[id]/adjuntos/[id]", metodos: ["GET", "DELETE"], permisos: HISTORIA_CLINICA },

  // Tests aplicados al paciente: solo el psicólogo tratante (la ruta valida que lo atienda)
  { ruta: "/api/tests", metodos: ["GET", "POST"], permisos: HISTORIA_CLINICA },
  { ruta: "/api/tests/[id]", metodos: ["PUT", "DELETE"], permisos: HISTORIA_CLINICA },

  // Estadísticas del psicólogo en su inicio (la ruta valida que sea psicólogo y devuelve solo las suyas)
  { ruta: "/api/estadisticas", metodos: ["GET"], permisos: "cualquiera" },

  // Auditoría (RF 1.4): solo lectura
  { ruta: "/api/auditoria", metodos: ["GET"], permisos: ["Ver Auditoría"] },
  // «Mi día» de recepción: la recepcionista ve lo suyo; el administrador y el auditor, lo de todas
  { ruta: "/api/recepcion/resumen", metodos: ["GET"], permisos: ["Asignar Profesional", "Ver Auditoría"] },
];

// "/api/usuarios/[id]/estado" → /^\/api\/usuarios\/[^/]+\/estado\/?$/
function aExpresion(ruta: string): RegExp {
  const partes = ruta.split("/").map((p) => (p === "[id]" ? "[^/]+" : p.replace(/[.*+?^${}()|\\]/g, "\\$&")));
  return new RegExp(`^${partes.join("/")}/?$`);
}

function buscarRegla(reglas: Regla[], ruta: string, metodo: string): Regla | undefined {
  return reglas.find(
    (r) => aExpresion(r.ruta).test(ruta) && (!r.metodos || r.metodos.includes(metodo as Metodo))
  );
}

function cumple(regla: Regla, permisosUsuario: string[]): boolean {
  if (regla.permisos === "cualquiera") return true;
  return regla.permisos.some((p) => permisosUsuario.includes(p));
}

// ¿Puede esta persona usar esta ruta con este método?
export function tieneAcceso(ruta: string, metodo: string, permisosUsuario: string[]): boolean {
  const esApi = ruta.startsWith("/api/");
  const regla = buscarRegla(esApi ? REGLAS_API : REGLAS_PAGINAS, ruta, metodo);
  if (!regla) {
    // API sin regla: se bloquea. Página sin regla: se deja pasar (no hay datos en la página en sí).
    return !esApi;
  }
  return cumple(regla, permisosUsuario);
}
