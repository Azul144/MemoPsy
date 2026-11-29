-- Motivo principal de consulta de la historia clínica, elegido de una lista corta (ANSIEDAD, DEPRESION, ESTRES...).
-- La impresión diagnóstica sigue siendo texto libre y cifrado; este código no tiene detalle clínico y es lo que
-- permite que cada psicólogo vea en su inicio qué motivos se repiten más entre sus pacientes.
-- Es seguro ejecutarlo más de una vez.

SET @existe := (SELECT COUNT(*) FROM information_schema.COLUMNS
                 WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'historia_clinica' AND COLUMN_NAME = 'motivo_principal');
SET @sql := IF(@existe = 0, 'ALTER TABLE historia_clinica ADD COLUMN motivo_principal VARCHAR(20) NULL AFTER motivo_consulta', 'SELECT 1');
PREPARE agregar FROM @sql;
EXECUTE agregar;
DEALLOCATE PREPARE agregar;
