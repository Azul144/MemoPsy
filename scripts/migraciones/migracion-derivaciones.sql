-- Derivación a otro profesional de la salud (Ley 461 de Formosa, art. 11 b; Ley 23.277, art. 7).
-- El psicólogo deriva a su paciente a Neurología, Psiquiatría, Clínica médica, etc., con una carta en PDF,
-- y sigue el estado hasta que vuelve la respuesta del otro profesional (contrarreferencia), que se adjunta.
--  - destino, motivo, sugerencia y conclusion se guardan cifrados (AES-256-GCM), como la historia clínica.
--  - consentimiento: cuándo el psicólogo confirmó que el paciente está de acuerdo con la derivación.
--  - estado: pendiente / turno (el paciente ya tiene turno) / respondida / cancelada.
--  - aviso_pendiente: ya se le avisó al psicólogo que la derivación sigue pendiente después de 30 días.
-- Es seguro ejecutarlo más de una vez.

CREATE TABLE IF NOT EXISTS derivacion (
  id_derivacion INT NOT NULL AUTO_INCREMENT,
  id_paciente INT NOT NULL,
  id_psicologo INT NOT NULL,
  especialidad VARCHAR(60) NOT NULL,
  destino TEXT NULL,
  motivo TEXT NOT NULL,
  sugerencia TEXT NULL,
  urgencia VARCHAR(12) NOT NULL DEFAULT 'normal',
  consentimiento DATETIME NOT NULL,
  estado VARCHAR(12) NOT NULL DEFAULT 'pendiente',
  fecha_turno DATE NULL,
  conclusion TEXT NULL,
  visible_paciente TINYINT(1) NOT NULL DEFAULT 1,
  aviso_pendiente TINYINT(1) NOT NULL DEFAULT 0,
  fecha_creacion DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  fecha_actualizacion DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id_derivacion),
  KEY idx_derivacion_paciente (id_paciente, id_psicologo),
  KEY idx_derivacion_estado (id_psicologo, estado),
  CONSTRAINT fk_derivacion_paciente FOREIGN KEY (id_paciente) REFERENCES paciente (id_paciente) ON DELETE CASCADE,
  CONSTRAINT fk_derivacion_psicologo FOREIGN KEY (id_psicologo) REFERENCES psicologo (id_psicologo)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci;

-- Respuesta del otro profesional y resultados de estudios: foto o PDF, cifrados en la base (como las imágenes de las notas)
CREATE TABLE IF NOT EXISTS derivacion_adjunto (
  id_derivacion_adjunto INT NOT NULL AUTO_INCREMENT,
  id_derivacion INT NOT NULL,
  nombre VARCHAR(255) NOT NULL,
  tipo_mime VARCHAR(50) NOT NULL,
  datos LONGBLOB NOT NULL,
  fecha_creacion DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id_derivacion_adjunto),
  KEY idx_derivacion_adjunto (id_derivacion),
  CONSTRAINT fk_derivacion_adjunto FOREIGN KEY (id_derivacion) REFERENCES derivacion (id_derivacion) ON DELETE CASCADE
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci;
