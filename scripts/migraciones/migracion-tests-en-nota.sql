-- Los tests aplicados se cargan en la nota clínica de la sesión en que se tomaron.
-- id_informe: la nota a la que pertenece el test (NULL en los tests cargados antes de este cambio).
-- Si se borra la nota, el test queda en la historia clínica sin nota (no se pierde el dato clínico).
-- Es seguro ejecutarlo más de una vez.

SET @existe := (SELECT COUNT(*) FROM information_schema.COLUMNS
                 WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'test_aplicado' AND COLUMN_NAME = 'id_informe');
SET @sql := IF(@existe = 0,
  'ALTER TABLE test_aplicado ADD COLUMN id_informe INT NULL AFTER id_psicologo,
     ADD KEY idx_test_aplicado_informe (id_informe),
     ADD CONSTRAINT fk_test_aplicado_informe FOREIGN KEY (id_informe) REFERENCES informe (id_informe) ON DELETE SET NULL',
  'SELECT 1');
PREPARE agregar FROM @sql;
EXECUTE agregar;
DEALLOCATE PREPARE agregar;
