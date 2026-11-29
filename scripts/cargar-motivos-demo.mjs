// scripts/cargar-motivos-demo.mjs
// Datos de la demo para «Tu consultorio en números»: a cada paciente que tiene turnos con un psicólogo le
// asegura una historia clínica con ese psicólogo y le pone el «Motivo principal de consulta».
//  - Si la historia no existe, la crea con la fecha del primer turno y un motivo de consulta corto (cifrado).
//  - Si existe y no tiene motivo principal, solo completa ese campo. Nunca pisa lo que ya está cargado.
//  - Azul Coronel: Estrés académico o laboral (es lo que dice su historia).
// Es seguro ejecutarlo más de una vez.
// Uso:
//   node --env-file=.env.local scripts/cargar-motivos-demo.mjs
//   node --env-file=.env.render scripts/cargar-motivos-demo.mjs
import { createCipheriv, randomBytes } from "node:crypto"
import mysql from "mysql2/promise"

const clave = Buffer.from(process.env.DATOS_ENCRYPTION_KEY ?? "", "base64")
if (clave.length !== 32) {
  console.error("Falta DATOS_ENCRYPTION_KEY (32 bytes en base64) en el archivo de variables.")
  process.exit(1)
}
const cifrar = (texto) => {
  const iv = randomBytes(12)
  const c = createCipheriv("aes-256-gcm", clave, iv)
  const cifrado = Buffer.concat([c.update(texto, "utf8"), c.final()])
  return [iv, c.getAuthTag(), cifrado].map((p) => p.toString("base64")).join(":")
}

// Reparto en orden: así el psicólogo con más pacientes (Carla) tiene motivos que se repiten
const REPARTO = ["ANSIEDAD", "ESTRES", "ANSIEDAD", "DEPRESION", "ANSIEDAD", "ESTRES", "DEPRESION", "ANSIEDAD", "DUELO",
  "ESTRES", "DEPRESION", "ANSIEDAD", "VINCULOS", "DUELO", "AUTOESTIMA", "FAMILIA"]
const TEXTO = {
  ANSIEDAD: "Consulta por ansiedad y preocupación persistente que interfieren en su vida diaria.",
  ESTRES: "Consulta por estrés asociado a la sobrecarga académica o laboral.",
  DEPRESION: "Consulta por desánimo, falta de energía y pérdida de interés en sus actividades.",
  DUELO: "Consulta por un duelo reciente que le cuesta atravesar.",
  VINCULOS: "Consulta por dificultades en la relación de pareja.",
  AUTOESTIMA: "Consulta por inseguridad y baja autoestima.",
  FAMILIA: "Consulta por conflictos familiares.",
}

const c = await mysql.createConnection({
  host: process.env.DB_HOST || "localhost",
  port: Number(process.env.DB_PORT || 3306),
  user: process.env.DB_USERNAME || "root",
  password: process.env.DB_PASSWORD || "",
  database: process.env.DB_DATABASE || "psicologia_db",
  ssl: process.env.DB_SSL_CA ? { ca: Buffer.from(process.env.DB_SSL_CA, "base64") } : undefined,
})

// Pares paciente-psicólogo con turnos, con la fecha del primero
const [pares] = await c.query(
  `SELECT s.id_psicologo AS psicologo, pts.id_paciente AS paciente, DATE(MIN(s.fecha_hora_inicio)) AS primero,
          CONCAT(pe.nombre, ' ', pe.apellido) AS nombre
     FROM sesion s
     JOIN paciente_tiene_sesion pts ON pts.id_sesion = s.id_sesion
     JOIN paciente pa ON pa.id_paciente = pts.id_paciente
     JOIN persona pe ON pe.id_persona = pa.id_persona
    GROUP BY s.id_psicologo, pts.id_paciente, pe.nombre, pe.apellido
    ORDER BY s.id_psicologo, pts.id_paciente`,
)

let creadas = 0
let completadas = 0
const indice = new Map()
for (const p of pares) {
  const i = indice.get(p.psicologo) ?? 0
  const motivo = p.nombre === "Azul Coronel" ? "ESTRES" : REPARTO[i % REPARTO.length]
  if (p.nombre !== "Azul Coronel") indice.set(p.psicologo, i + 1)

  const [[hc]] = await c.query(
    "SELECT id_historia_clinica AS id, motivo_principal AS motivo FROM historia_clinica WHERE id_paciente = ? AND id_psicologo = ?",
    [p.paciente, p.psicologo],
  )
  if (!hc) {
    await c.query(
      `INSERT INTO historia_clinica (id_paciente, id_psicologo, fecha_admision, motivo_consulta, motivo_principal)
       VALUES (?, ?, ?, ?, ?)`,
      [p.paciente, p.psicologo, p.primero, cifrar(TEXTO[motivo]), motivo],
    )
    creadas++
  } else if (!hc.motivo) {
    await c.query("UPDATE historia_clinica SET motivo_principal = ? WHERE id_historia_clinica = ?", [motivo, hc.id])
    completadas++
  }
}

const [resumen] = await c.query(
  `SELECT pe.nombre AS psicologo, h.motivo_principal AS motivo, COUNT(*) AS cantidad
     FROM historia_clinica h JOIN psicologo ps ON ps.id_psicologo = h.id_psicologo JOIN persona pe ON pe.id_persona = ps.id_persona
    GROUP BY pe.nombre, h.motivo_principal ORDER BY pe.nombre, cantidad DESC`,
)
console.log(`Historias creadas: ${creadas}. Motivos completados: ${completadas}.`)
console.table(resumen)
await c.end()
