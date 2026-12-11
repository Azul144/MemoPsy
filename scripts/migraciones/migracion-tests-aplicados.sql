-- Tests aplicados al paciente: el psicólogo elige el test (de la lista o «Otro», escrito o dictado),
-- la fecha y los resultados por área o escala (valor y unidad: %, puntos, percentil...), más su interpretación.
-- MemoPsy no corrige ni calcula: guarda lo que carga el profesional. Lo ve solo el psicólogo tratante.
--  - codigo: el del catálogo de src/lib/tests/catalogo.ts, u OTRO (sin cifrar: no tiene datos clínicos).
--  - nombre, evalua, resultados (JSON) e interpretacion van cifrados (AES-256-GCM), como la historia clínica.
-- Además, «Otro» con texto en la historia clínica: motivo principal y motivo de cierre (cifrados).
-- Es seguro ejecutarlo más de una vez.

CREATE TABLE IF NOT EXISTS test_aplicado (
  id_test_aplicado INT NOT NULL AUTO_INCREMENT,
  id_paciente INT NOT NULL,
  id_psicologo INT NOT NULL,
  codigo VARCHAR(30) NOT NULL,
  nombre TEXT NULL,
  evalua TEXT NULL,
  fecha DATE NOT NULL,
  resultados TEXT NULL,
  interpretacion TEXT NULL,
  fecha_creacion DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  fecha_actualizacion DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id_test_aplicado),
  KEY idx_test_aplicado_paciente (id_paciente, id_psicologo, fecha),
  CONSTRAINT fk_test_aplicado_paciente FOREIGN KEY (id_paciente) REFERENCES paciente (id_paciente) ON DELETE CASCADE,
  CONSTRAINT fk_test_aplicado_psicologo FOREIGN KEY (id_psicologo) REFERENCES psicologo (id_psicologo)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci;

SET @existe := (SELECT COUNT(*) FROM information_schema.COLUMNS
                 WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'historia_clinica' AND COLUMN_NAME = 'motivo_principal_otro');
SET @sql := IF(@existe = 0, 'ALTER TABLE historia_clinica ADD COLUMN motivo_principal_otro TEXT NULL AFTER motivo_principal', 'SELECT 1');
PREPARE agregar FROM @sql;
EXECUTE agregar;
DEALLOCATE PREPARE agregar;

SET @existe := (SELECT COUNT(*) FROM information_schema.COLUMNS
                 WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'historia_clinica' AND COLUMN_NAME = 'motivo_cierre_otro');
SET @sql := IF(@existe = 0, 'ALTER TABLE historia_clinica ADD COLUMN motivo_cierre_otro TEXT NULL AFTER motivo_cierre', 'SELECT 1');
PREPARE agregar FROM @sql;
EXECUTE agregar;
DEALLOCATE PREPARE agregar;
