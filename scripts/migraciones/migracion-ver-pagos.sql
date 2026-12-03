-- RF 3.5 - Permiso «Ver Pagos»: el Administrador consulta la pantalla «Pagos»
-- (lista, totales, PDF y comprobantes) sin registrar ni cambiar pagos.
-- Se puede ejecutar más de una vez sobre psicologia_db: no duplica nada.

-- Módulo Sesiones (17), acción Ver (11)
INSERT INTO permiso (nombre, descripcion, id_modulo, id_accion)
SELECT 'Ver Pagos', 'Ver la lista de pagos, sus totales y comprobantes (solo lectura)', 17, 11
WHERE NOT EXISTS (SELECT 1 FROM permiso WHERE nombre = 'Ver Pagos');

INSERT INTO perfil_tiene_permiso (id_perfil, id_permiso)
SELECT pf.id_perfil, pm.id_permiso
FROM perfil pf
JOIN permiso pm ON pm.nombre = 'Ver Pagos'
WHERE pf.nombre = 'Administrador'
  AND NOT EXISTS (
    SELECT 1 FROM perfil_tiene_permiso x WHERE x.id_perfil = pf.id_perfil AND x.id_permiso = pm.id_permiso
  );
