// Llena el historial de pagos de la psicóloga Carla Benítez con datos FICTICIOS, para que la
// pantalla «Pagos» muestre varios meses de cobros con todos los medios.
//  1. Suma sesiones ya realizadas desde el 1 de agosto hasta hoy en los horarios libres de las dos
//     franjas (8 a 11 y 18 a 21), respetando la regla del consultorio: cada paciente, una sesión
//     por día y como máximo 2 por semana.
//  2. Cobra las sesiones pasadas que seguían sin pagar: Efectivo, Transferencia, QR del psicólogo
//     u Obra social (solo si el paciente tiene una), con montos de $30.000 a $45.000, comprobante
//     cuando el medio lo pide y quién registró el pago (la psicóloga o recepción). Cerca de 1 de
//     cada 10 queda pendiente, para que también se vea esa parte.
//  - Solo toca pacientes ficticios (sin celular y sin email real): nunca a Azul.
//  - Los turnos pasados que habían quedado Pendientes o Confirmados pasan a Finalizados.
//  - Es seguro correrlo más de una vez: si ya hay sesiones de agosto, no hace nada.
//   node --env-file=.env.local scripts/cargar-pagos-demo.mjs
//   node --env-file=.env.render scripts/cargar-pagos-demo.mjs carla.benitez@demo.memopsy.test   (Render)
import mysql from "mysql2/promise"

const EMAIL = process.argv[2] ?? "psicologa@memopsy.test"
const DESDE = new Date(2026, 7, 1) // 1 de agosto de 2026

const c = await mysql.createConnection({
  host: process.env.DB_HOST,
  port: Number(process.env.DB_PORT || 3306),
  user: process.env.DB_USERNAME,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_DATABASE,
  ssl: process.env.DB_SSL_CA ? { ca: Buffer.from(process.env.DB_SSL_CA, "base64") } : undefined,
})
const uno = async (sql, v) => (await c.query(sql, v))[0][0]
const todos = async (sql, v) => (await c.query(sql, v))[0]
const id = async (sql, v) => (await c.query(sql, v))[0].insertId

const dos = (n) => String(n).padStart(2, "0")
const formato = (d) => `${d.getFullYear()}-${dos(d.getMonth() + 1)}-${dos(d.getDate())} ${dos(d.getHours())}:${dos(d.getMinutes())}:00`

const psico = await uno(
  `SELECT ps.id_psicologo AS id, pe.nombre, pe.apellido FROM usuario u
     JOIN psicologo ps ON ps.id_persona = u.id_persona JOIN persona pe ON pe.id_persona = ps.id_persona
    WHERE u.email = ?`,
  [EMAIL],
)
if (!psico) {
  console.error(`No existe la cuenta ${EMAIL} con perfil de psicólogo.`)
  process.exit(1)
}
if (await uno("SELECT 1 AS si FROM sesion WHERE id_psicologo = ? AND fecha_hora_inicio >= ? AND fecha_hora_inicio < ?", [psico.id, formato(DESDE), formato(new Date(2026, 8, 1))])) {
  console.log("El historial de pagos de demostración ya está cargado.")
  process.exit(0)
}

const recepcion = await uno(
  `SELECT pe.nombre, pe.apellido FROM usuario u
     JOIN usuario_tiene_perfil up ON up.id_usuario = u.id_usuario JOIN perfil p ON p.id_perfil = up.id_perfil
     JOIN persona pe ON pe.id_persona = u.id_persona
    WHERE p.nombre = 'Recepcionista' AND u.activo = 1 ORDER BY u.id_usuario LIMIT 1`,
)
const QUIENES = [`${psico.nombre} ${psico.apellido} (Psicólogo)`, ...(recepcion ? [`${recepcion.nombre} ${recepcion.apellido} (Recepcionista)`] : [])]

const estado = async (n) => (await uno("SELECT id_estado AS id FROM estado WHERE nombre = ?", [n])).id
const modalidad = async (n) => (await uno("SELECT id_modalidad AS id FROM modalidad WHERE nombre = ?", [n])).id
const medio = async (n) => (await uno("SELECT id_medio_de_pago AS id FROM medio_de_pago WHERE descripcion = ?", [n]))?.id ?? null
const E = { Finalizada: await estado("Finalizada"), Cancelada: await estado("Cancelada") }
const M = { Presencial: await modalidad("Presencial"), Remota: await modalidad("Remota") }
const MEDIOS = {
  Efectivo: await medio("Efectivo"),
  Transferencia: await medio("Transferencia"),
  QR: await medio("QR del psicólogo"),
  ObraSocial: await medio("Obra social"),
}

// Pacientes ficticios de la psicóloga (sin celular y sin un email real), con su obra social
const pacientes = await todos(
  `SELECT DISTINCT pa.id_paciente AS id, os.nombre AS obra
     FROM paciente_tiene_sesion pts
     JOIN sesion s ON s.id_sesion = pts.id_sesion
     JOIN paciente pa ON pa.id_paciente = pts.id_paciente
     JOIN persona pe ON pe.id_persona = pa.id_persona
     LEFT JOIN usuario u ON u.id_persona = pe.id_persona
     LEFT JOIN obra_social os ON os.id_obra_social = pa.id_obra_social
    WHERE s.id_psicologo = ? AND pe.telefono IS NULL AND (u.email IS NULL OR u.email LIKE '%.test')`,
  [psico.id],
)
if (pacientes.length === 0) {
  console.error("La psicóloga no tiene pacientes ficticios. Corré antes scripts/cargar-turnos-demo.mjs.")
  process.exit(1)
}
const obraDe = new Map(pacientes.map((p) => [p.id, p.obra && p.obra !== "Particular" ? p.obra : null]))

// Generador al azar con semilla fija: cada corrida arma el mismo historial
let semilla = 20261212
const azar = () => ((semilla = (semilla * 1103515245 + 12345) % 2 ** 31) / 2 ** 31)
const elegir = (lista) => lista[Math.floor(azar() * lista.length)]

// Regla del consultorio: una sesión por día y hasta 2 por semana (lunes a domingo) por paciente
const diaTxt = (d) => `${d.getFullYear()}-${dos(d.getMonth() + 1)}-${dos(d.getDate())}`
const lunesDe = (d) => {
  const l = new Date(d)
  l.setHours(0, 0, 0, 0)
  l.setDate(l.getDate() - ((l.getDay() + 6) % 7))
  return diaTxt(l)
}
const agenda = new Map(pacientes.map((p) => [p.id, { dias: new Set(), semanas: new Map() }]))
const anotar = (p, d) => {
  const a = agenda.get(p)
  a.dias.add(diaTxt(d))
  a.semanas.set(lunesDe(d), (a.semanas.get(lunesDe(d)) ?? 0) + 1)
}
const libre = (p, d) => !agenda.get(p).dias.has(diaTxt(d)) && (agenda.get(p).semanas.get(lunesDe(d)) ?? 0) < 2
for (const f of await todos(
  `SELECT pts.id_paciente AS p, s.fecha_hora_inicio AS inicio FROM paciente_tiene_sesion pts
     JOIN sesion s ON s.id_sesion = pts.id_sesion JOIN estado e ON e.id_estado = s.id_estado
    WHERE e.nombre <> 'Cancelada' AND pts.id_paciente IN (?)`,
  [pacientes.map((p) => p.id)],
)) if (agenda.has(f.p)) anotar(f.p, new Date(f.inicio))

const ocupados = new Set(
  (await todos("SELECT fecha_hora_inicio AS inicio FROM sesion WHERE id_psicologo = ?", [psico.id])).map((f) => formato(new Date(f.inicio))),
)

// Un pago al azar para una sesión ya realizada
const MONTOS = [30000, 32000, 33000, 35000, 38000, 40000, 45000]
function pago(paciente, fin) {
  const obra = obraDe.get(paciente)
  const r = azar()
  const nombre = obra && r < 0.25 ? "ObraSocial" : r < 0.55 ? "Efectivo" : r < 0.82 ? "Transferencia" : "QR"
  const comprobante = nombre === "Transferencia" || nombre === "QR" ? String(Math.floor(1e9 + azar() * 9e9)) : null
  const fecha = new Date(fin.getTime() + Math.floor(azar() * (nombre === "Transferencia" ? 36 : 2)) * 3600000)
  return [MEDIOS[nombre], elegir(MONTOS), formato(fecha > new Date() ? fin : fecha), comprobante, elegir(QUIENES)]
}

// 1. Sesiones nuevas ya realizadas, desde agosto hasta hoy
const HORAS = [8, 9, 10, 18, 19, 20]
const ahora = new Date()
let nuevas = 0
for (const dia = new Date(DESDE); dia < ahora; dia.setDate(dia.getDate() + 1)) {
  if (dia.getDay() === 0 || dia.getDay() === 6) continue
  const horas = [...HORAS.slice(0, 3).filter(() => azar() < 0.7), ...HORAS.slice(3).filter(() => azar() < 0.7)]
  for (const hora of horas) {
    const inicio = new Date(dia)
    inicio.setHours(hora, 0, 0, 0)
    const fin = new Date(inicio.getTime() + 50 * 60000)
    if (fin > ahora || ocupados.has(formato(inicio))) continue
    const disponibles = pacientes.filter((p) => libre(p.id, inicio))
    if (disponibles.length === 0) continue
    const paciente = elegir(disponibles).id
    const cancelada = azar() < 0.07
    const pagada = !cancelada && azar() < 0.92
    const [medioId, monto, fechaPago, comprobante, quien] = pagada ? pago(paciente, fin) : [null, null, null, null, null]
    const sesionId = await id(
      `INSERT INTO sesion (id_psicologo, fecha_hora_inicio, fecha_hora_fin, id_modalidad, id_estado, estado_pago,
                           id_medio_de_pago, monto, fecha_pago, comprobante_pago, pago_registrado_por)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        psico.id, formato(inicio), formato(fin), azar() < 0.25 ? M.Remota : M.Presencial, cancelada ? E.Cancelada : E.Finalizada,
        pagada ? "Pagado" : "Pendiente", medioId, monto, fechaPago, comprobante, quien,
      ],
    )
    await c.query("INSERT INTO paciente_tiene_sesion (id_sesion, id_paciente) VALUES (?, ?)", [sesionId, paciente])
    ocupados.add(formato(inicio))
    if (!cancelada) anotar(paciente, inicio)
    nuevas++
  }
}

// 2. Sesiones pasadas de pacientes ficticios que seguían sin pagar
const pendientes = await todos(
  `SELECT s.id_sesion AS id, s.fecha_hora_fin AS fin, pts.id_paciente AS paciente, e.nombre AS estado
     FROM sesion s
     JOIN paciente_tiene_sesion pts ON pts.id_sesion = s.id_sesion
     LEFT JOIN estado e ON e.id_estado = s.id_estado
    WHERE s.id_psicologo = ? AND s.fecha_hora_fin < ? AND (s.estado_pago IS NULL OR s.estado_pago <> 'Pagado')
      AND (e.nombre IS NULL OR e.nombre IN ('Pendiente', 'Confirmada', 'Finalizada')) AND pts.id_paciente IN (?)`,
  [psico.id, formato(ahora), pacientes.map((p) => p.id)],
)
let cobradas = 0
for (const s of pendientes) {
  if (azar() < 0.1) continue
  const [medioId, monto, fechaPago, comprobante, quien] = pago(s.paciente, new Date(s.fin))
  await c.query(
    `UPDATE sesion SET id_estado = ?, estado_pago = 'Pagado', id_medio_de_pago = ?, monto = ?, fecha_pago = ?,
                       comprobante_pago = ?, pago_registrado_por = ? WHERE id_sesion = ?`,
    [E.Finalizada, medioId, monto, fechaPago, comprobante, quien, s.id],
  )
  cobradas++
}

// Pagos viejos que habían quedado sin quién los registró
await c.query(
  "UPDATE sesion SET pago_registrado_por = ? WHERE id_psicologo = ? AND estado_pago = 'Pagado' AND pago_registrado_por IS NULL",
  [QUIENES[0], psico.id],
)

console.log(`Listo: ${nuevas} sesiones nuevas desde agosto y ${cobradas} sesiones pasadas cobradas para ${EMAIL}.`)
await c.end()
