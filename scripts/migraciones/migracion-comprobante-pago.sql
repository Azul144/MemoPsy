-- RF 3.5 - Comprobante del pago de la sesión.
-- Agrega el medio "Transferencia" y, en cada sesión, el número de comprobante (QR o transferencia)
-- y quién registró el pago, para que psicólogo y recepción tengan el respaldo en el sistema.
-- Es seguro ejecutarlo más de una vez.

INSERT INTO medio_de_pago (descripcion)
SELECT 'Transferencia'
WHERE NOT EXISTS (SELECT 1 FROM medio_de_pago WHERE descripcion = 'Transferencia');

SET @existe := (SELECT COUNT(*) FROM information_schema.COLUMNS
                 WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'sesion' AND COLUMN_NAME = 'comprobante_pago');
SET @sql := IF(@existe = 0, 'ALTER TABLE sesion ADD COLUMN comprobante_pago VARCHAR(60) NULL AFTER fecha_pago', 'SELECT 1');
PREPARE agregar FROM @sql;
EXECUTE agregar;
DEALLOCATE PREPARE agregar;

SET @existe := (SELECT COUNT(*) FROM information_schema.COLUMNS
                 WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'sesion' AND COLUMN_NAME = 'pago_registrado_por');
SET @sql := IF(@existe = 0, 'ALTER TABLE sesion ADD COLUMN pago_registrado_por VARCHAR(120) NULL AFTER comprobante_pago', 'SELECT 1');
PREPARE agregar FROM @sql;
EXECUTE agregar;
DEALLOCATE PREPARE agregar;
