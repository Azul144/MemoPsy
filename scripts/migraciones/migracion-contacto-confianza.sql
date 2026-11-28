-- RF 4.3 - Contacto de confianza del paciente. Si el paciente toca «Avisar a mi psicólogo/a», además del
-- psicólogo/a se le avisa por WhatsApp a esta persona (un familiar, una amiga, la pareja...).
-- Uno por paciente; lo carga y lo edita el propio paciente en Mi cuenta.
--  - telefono: celular en formato internacional sin "+" (5493704123456), como persona.telefono.
--  - consentimiento: cuándo el paciente confirmó que la persona sabe y aceptó recibir el aviso (Ley 25.326).
-- El aviso nunca lleva contenido clínico: solo quién avisó, el día y la hora.
-- Es seguro ejecutarlo más de una vez.

CREATE TABLE IF NOT EXISTS contacto_confianza (
  id_contacto_confianza INT NOT NULL AUTO_INCREMENT,
  id_paciente INT NOT NULL,
  nombre VARCHAR(100) NOT NULL,
  vinculo VARCHAR(50) NOT NULL,
  telefono VARCHAR(20) NOT NULL,
  consentimiento DATETIME NOT NULL,
  fecha_actualizacion DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id_contacto_confianza),
  UNIQUE KEY uq_contacto_confianza_paciente (id_paciente),
  CONSTRAINT fk_contacto_confianza_paciente FOREIGN KEY (id_paciente) REFERENCES paciente (id_paciente) ON DELETE CASCADE
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci;
