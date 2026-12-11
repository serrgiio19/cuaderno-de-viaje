# Plan de estudio

Una app web para organizar el estudio de universitarios y opositores, de cualquier rama. Se instala en el móvil como una app y cada estudiante tiene su propio perfil protegido.

## Qué hace

- **Perfiles protegidos**
  - Cada estudiante entra con su PIN o contraseña (mínimo 6 caracteres), o con la huella o Face ID si lo activa en ese dispositivo.
  - Los perfiles van dentro de un **grupo** con su código: sin el código (o el enlace de invitación) no se ven los perfiles ni se puede crear uno.
  - Cada perfil es una cuenta propia. Las reglas de la base de datos solo dejan a cada estudiante leer y cambiar lo suyo.
  - Además, todo va cifrado con su PIN antes de salir del móvil.
  - La sesión se bloquea sola tras unos minutos sin usar la app (se elige en Ajustes). Con el temporizador en marcha no se bloquea, salvo tras 3 horas sin tocar nada.
  - **Salir** cierra también la cuenta en ese navegador. Si cambias el PIN o borras el perfil en un dispositivo, los demás donde estaba abierto se cierran solos.
  - Tras 5 PIN incorrectos hay que esperar, cada vez más. Recargar la página no lo salta.
  - El PIN se puede cambiar. Si se olvida, los datos no se pueden recuperar: por eso la app recuerda hacer copia de seguridad cada mes.
- **Hoy**
  - Temporizador pomodoro: 25/5, 50/10 o libre, con un descanso largo cada 4 sesiones. Guarda el tiempo por asignatura y tema. Al acabar puedes añadir una nota de lo que hiciste. Si la sesión pasa de medianoche, se reparte entre los dos días.
  - Cuenta atrás del próximo examen, con los temas por semana que necesitas.
  - **Objetivos de hoy:** mini objetivos que vas tachando, con una barra de lo que llevas. Pueden ser del día o de una sesión del plan; al empezar esa sesión salen junto al temporizador. **Sugerir** propone objetivos a partir de tus repasos, tarjetas, tareas, exámenes cercanos y temas flojos. Los que quedaron sin hacer otros días se pueden pasar a hoy.
  - Repasos del día, tarjetas pendientes, plan del día y tareas.
  - La semana: horas estudiadas frente al objetivo, plan cumplido, racha, objetivos cumplidos, objetivos de la semana y un mapa de las últimas 18 semanas.
- **Dictar el plan:** pulsa **Dictar** y cuenta tu plan del día o de la semana con tus palabras, por ejemplo: «El lunes de 9 a 11 Estadística, objetivo: ejercicios del tema 3. Por la tarde Micro una hora. El viernes 18 examen de Contabilidad a las 9. Esta semana objetivo: hacer un simulacro.»
  - La app lo convierte en sesiones, mini objetivos, clases, exámenes y tareas, y te lo enseña para que desmarques lo que no quieras antes de guardarlo.
  - Entiende días («mañana», «el jueves», «de lunes a viernes», «los martes», «el 20 de enero»), horas («de 9 a 11», «a las 5 y media», «por la tarde»), duraciones («hora y media»), temas («tema 3») y tus asignaturas por su nombre o una parte («micro»).
  - El texto se interpreta en el propio dispositivo. El audio lo pasa a texto el servicio de voz del navegador (en Chrome, el de Google). Si el navegador no puede dictar, se escribe o se usa el micrófono del teclado del móvil.
- **Calendario**
  - Vistas de **día**, **semana** y **mes**. Las de día y semana son una rejilla por horas, como Google Calendar: cada sesión ocupa su hueco, lo que se pisa se reparte el ancho y una línea roja marca la hora actual. Toca un hueco libre para planificar una sesión a esa hora.
  - Exámenes, fechas importantes, sesiones de estudio planificadas, tareas, tiempo estudiado y objetivos de cada día y de cada semana.
  - Las fechas y sesiones pueden repetirse cada semana, por ejemplo las clases. Se puede cambiar o borrar un solo día sin tocar las demás semanas.
  - Se puede mostrar u ocultar el horario semanal.
  - Al pulsar un día ves lo planificado frente a lo estudiado.
- **Plan automático:** a partir de un examen, reparte los temas pendientes en el calendario. Tú eliges el día de inicio, los días de descanso, la hora y el tiempo por día. Deja los últimos días para el repaso general. Si un día toca temas de varias asignaturas, hace una sesión por asignatura, una detrás de otra.
- **Temario**
  - Asignaturas o bloques con sus temas. Puedes pegar el índice entero, un tema por línea.
  - Cada tema tiene un estado y repasos espaciados (1, 3, 7, 14, 30 y 60 días).
  - Tarjetas de memoria por tema, con el mismo sistema de repaso.
  - Lista de temas flojos.
- **Horario:** el horario semanal que se repite, con lo planificado y lo hecho cada día.
- **Progreso**
  - **Tests y simulacros:** aciertos, fallos y en blanco con la penalización de tu examen (cada 3 fallos restan 1, etc.). Muestra la nota, su evolución en un gráfico y la media por asignatura.
  - **Notas (universidad):** el peso de cada parte, la nota mínima, los créditos y la nota que quieres. La app calcula cuánto necesitas en lo que queda y tu nota media.
  - **Temas flojos:** los que te costaron en los repasos o con nota baja en sus tests.
- **Ajustes**
  - Modo universidad u oposición.
  - Objetivo semanal y tiempos del pomodoro.
  - Avisos al terminar cada pomodoro.
  - Huella o Face ID, cambiar PIN y borrar el perfil.
  - Copia de seguridad (.json) y restaurarla. Al restaurar, la app comprueba cada dato y descarta lo que no es válido, por si el archivo está dañado o viene de otra persona.
  - Exportar al calendario (.ics), con avisos el día antes de cada examen y 15 minutos antes de cada sesión. Los objetivos de cada sesión van en su descripción.
- **Sin conexión:** la app abre sin internet y los cambios se envían al volver. Hace falta conexión para entrar por primera vez en un dispositivo y después de pulsar **Salir**; si la app solo se bloqueó por inactividad, se puede volver a entrar sin conexión.

## Puesta en marcha (unos 20 minutos, gratis)

La app es una carpeta de archivos estáticos, sin compilación. Guarda los datos en **Firebase**, que es gratuito para este uso. Sin Firebase (`config.js` a `null`) también funciona, pero cada perfil se queda solo en el dispositivo donde se creó.

### 1. Crea el proyecto de Firebase

1. Entra en <https://console.firebase.google.com> y pulsa **Crear un proyecto** (Google Analytics no hace falta). Usa un proyecto nuevo, no el del cuaderno de viaje.
2. **Compilación → Firestore Database → Crear base de datos**.
   - Ubicación: una de Europa, por ejemplo `eur3` o `europe-southwest1` (Madrid).
   - Modo: **producción**.
3. En la pestaña **Reglas** de Firestore, borra lo que haya, pega el contenido de `firestore.rules` y pulsa **Publicar**.
4. **Crea el grupo.** En la pestaña **Datos** de Firestore pulsa **Iniciar colección**:
   - ID de la colección: `grupos`.
   - ID del documento: el código del grupo. Solo minúsculas sin tildes, números y guiones, de 6 a 40 caracteres. Que no sea fácil de adivinar, por ejemplo `estudio-oposiciones-k7p2x9`.
   - Añade un campo cualquiera (por ejemplo `nombre`, de tipo string, con el nombre del grupo) y pulsa **Guardar**.
   - Puedes crear varios grupos, uno por cada documento. Cada grupo solo ve sus perfiles.
5. **Compilación → Authentication → Comenzar**. En **Método de inicio de sesión**, activa **Correo electrónico/contraseña**: solo la primera opción, sin el «enlace por correo electrónico».
   - Los estudiantes no ponen ningún correo. La app crea una cuenta interna por perfil y Firebase nunca recibe el PIN.
6. Ve a ⚙ **Configuración del proyecto → General → Tus apps** y pulsa el icono **Web** (`</>`). Ponle un nombre; Firebase Hosting no hace falta.
7. Copia el bloque `firebaseConfig` y pégalo en `config.js` en lugar de `null`:

```js
export const firebaseConfig = {
  apiKey: "AIza...",
  authDomain: "plan-estudio-1234.firebaseapp.com",
  projectId: "plan-estudio-1234",
  storageBucket: "plan-estudio-1234.firebasestorage.app",
  messagingSenderId: "1234567890",
  appId: "1:1234567890:web:abcdef"
};
```

La `apiKey` de Firebase no es una contraseña: es normal que vaya en la web. Lo que protege los datos son las reglas del paso 3, el código del grupo y el cifrado con el PIN.

### 2. Publícala en Vercel

1. Sube el cambio de `config.js` a GitHub.
2. En <https://vercel.com> pulsa **Add New… → Project** e importa el repositorio `cuaderno-de-viaje`.
3. En **Root Directory** elige `organizador-estudio`. En **Framework Preset**, **Other**. No hace falta comando de compilación.
4. Pulsa **Deploy**. Te dará una dirección del tipo `https://plan-estudio.vercel.app`.

Vercel publica la rama principal del repositorio (`main`). Si el código está en otra rama, únela a `main` o elige esa rama en *Settings → Git → Production Branch*.

**Cada vez que cambies algo**, sube el número de `SHELL` en `sw.js` (`pde-shell-v1` → `pde-shell-v2`…). Así los móviles que ya la tienen instalada descargan la versión nueva y muestran el aviso «Hay una versión nueva» con un botón para actualizar.

`vercel.json` añade cabeceras de seguridad, entre ellas una que solo deja cargar código de la propia app. Si algún día añades algo de otra web (otra tipografía, otro servicio), habrá que permitirlo ahí.

### 3. Úsala

1. Pasa a cada estudiante el enlace de invitación: la dirección de la app seguida de `#g=` y el código, por ejemplo `https://plan-estudio.vercel.app/#g=estudio-oposiciones-k7p2x9`. También pueden abrir la dirección normal y escribir el código. Quien ya está dentro puede copiar el enlace en **Ajustes**.
2. Cada estudiante pulsa **Nuevo estudiante**, escribe su nombre y elige su PIN.
3. La primera vez se ve un ejemplo. Elige **Empezar de cero** o **Quedarme con el ejemplo**.
4. En **Ajustes**, activa la huella o Face ID si quieres.
5. Para tenerla como una app:
   - **iPhone (Safari)**: Compartir → *Añadir a pantalla de inicio*.
   - **Android (Chrome)**: menú ⋮ → *Instalar app*.

## Privacidad y límites

- La pantalla de entrada muestra el nombre y el color de los perfiles del grupo a quien tenga el código. Nada más es visible sin el PIN. Pasa el código o el enlace solo a quien quieras invitar. Si se filtra, crea un grupo nuevo con otro código y borra el antiguo en Firestore; los perfiles del antiguo tendrían que crearse de nuevo y restaurar su copia.
- La huella o Face ID entra con cualquier huella o cara guardada en ese móvil: actívala solo en tu propio dispositivo, no en una tablet compartida.
- La huella o Face ID solo funciona en navegadores que permiten a las webs obtener una clave de la passkey: Chrome o Android recientes, Safari con iOS 18 o posterior. En los demás, la app lo dice y se entra con el PIN. Se activa por separado en cada dispositivo. Si cambias el PIN, hay que volver a activarla.
- Los avisos solo suenan con la app abierta o en segundo plano reciente. El móvil puede pausar la app y retrasarlos. Para recordatorios fiables de exámenes y sesiones, exporta el calendario (.ics): los avisos los da tu calendario.
- La copia de seguridad (.json) va **sin cifrar**. Guárdala en un sitio privado.
