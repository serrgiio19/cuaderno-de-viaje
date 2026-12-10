# Plan de estudio

Organizador de estudio para universitarios y opositores (cualquier rama), en un solo archivo `index.html` sin compilación.

- **Perfiles con PIN**: cada estudiante entra con su PIN o contraseña. Sus datos se cifran en el navegador (PBKDF2 + AES-GCM) con ese PIN, así que el resto no puede leerlos. Si se olvida el PIN, los datos no se pueden recuperar.
- **Hoy**: temporizador pomodoro (25/5, 50/10 o libre) que registra el tiempo por asignatura y tema, cuenta atrás del próximo examen con el ritmo necesario, repasos del día, plan del día, tareas y resumen semanal.
- **Calendario**: vista mensual con exámenes, fechas importantes, sesiones planificadas, tareas y tiempo estudiado cada día.
- **Temario**: asignaturas o bloques con sus temas, estado de cada tema y repasos espaciados (1, 3, 7, 14, 30 y 60 días). Se puede pegar el índice entero, un tema por línea.
- **Semana**: horario semanal que se repite.
- **Ajustes**: modo universidad u oposición, objetivo de horas, duración del pomodoro y copia de seguridad.

Guardado: dentro de Claude usa la base de datos del artefacto. Abierto fuera de Claude, guarda los datos en el navegador (`localStorage`).
