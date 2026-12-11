# Plan de estudio

Una app web para organizar el estudio de universitarios y opositores, de cualquier rama. Se instala en el móvil como una app y cada estudiante tiene su propio perfil protegido.

## Qué hace

- **Perfiles protegidos**
  - Cada estudiante entra con su PIN o contraseña (mínimo 6 caracteres), o con la huella o Face ID si lo activa en ese dispositivo.
  - Cada perfil es una cuenta propia. Las reglas de la base de datos solo dejan a cada estudiante leer y cambiar lo suyo.
  - Además, todo va cifrado con su PIN antes de salir del móvil.
  - La sesión se cierra sola tras unos minutos sin usar la app (se elige en Ajustes, pero no mientras corre el temporizador).
  - El PIN se puede cambiar. Si se olvida, los datos no se pueden recuperar: por eso la app recuerda hacer copia de seguridad cada mes.
- **Hoy**
  - Temporizador pomodoro: 25/5, 50/10 o libre, con un descanso largo cada 4 sesiones. Guarda el tiempo por asignatura y tema. Al acabar puedes añadir una nota de lo que hiciste. Si la sesión pasa de medianoche, se reparte entre los dos días.
  - Cuenta atrás del próximo examen, con los temas por semana que necesitas.
  - Repasos del día, tarjetas pendientes, plan del día y tareas.
  - La semana: horas estudiadas frente al objetivo, plan cumplido, racha y un mapa de las últimas 18 semanas.
- **Calendario**
  - Vista mensual con exámenes, fechas importantes, sesiones de estudio planificadas, tareas y tiempo estudiado cada día.
  - Las fechas y sesiones pueden repetirse cada semana, por ejemplo las clases.
  - Se puede mostrar u ocultar el horario semanal.
  - Al pulsar un día ves lo planificado frente a lo estudiado.
- **Plan automático:** a partir de un examen, reparte los temas pendientes en el calendario. Tú eliges el día de inicio, los días de descanso, la hora y el tiempo por día. Deja los últimos días para el repaso general.
- **Temario**
  - Asignaturas o bloques con sus temas. Puedes pegar el índice entero, un tema por línea.
  - Cada tema tiene un estado y repasos espaciados (1, 3, 7, 14, 30 y 60 días).
  - Tarjetas de memoria por tema, con el mismo sistema de repaso.
  - Lista de temas flojos.
- **Semana:** el horario semanal que se repite, con lo planificado y lo hecho cada día.
- **Progreso**
  - **Tests y simulacros:** aciertos, fallos y en blanco con la penalización de tu examen (cada 3 fallos restan 1, etc.). Muestra la nota, su evolución en un gráfico y la media por asignatura.
  - **Notas (universidad):** el peso de cada parte, la nota mínima, los créditos y la nota que quieres. La app calcula cuánto necesitas en lo que queda y tu nota media.
  - **Temas flojos:** los que te costaron en los repasos o con nota baja en sus tests.
- **Ajustes**
  - Modo universidad u oposición.
  - Objetivo semanal y tiempos del pomodoro.
  - Avisos al terminar cada pomodoro.
  - Huella o Face ID, cambiar PIN y borrar el perfil.
  - Copia de seguridad (.json) y restaurarla.
  - Exportar al calendario (.ics), con avisos el día antes de cada examen y 15 minutos antes de cada sesión.
- **Sin conexión:** la app abre sin internet y los cambios se envían al volver. Para entrar por primera vez en un dispositivo hace falta conexión.

## Puesta en marcha (unos 20 minutos, gratis)

La app es una carpeta de archivos estáticos, sin compilación. Guarda los datos en **Firebase**, que es gratuito para este uso. Sin Firebase (`config.js` a `null`) también funciona, pero cada perfil se queda solo en el dispositivo donde se creó.

### 1. Crea el proyecto de Firebase

1. Entra en <https://console.firebase.google.com> y pulsa **Crear un proyecto** (Google Analytics no hace falta). Usa un proyecto nuevo, no el del cuaderno de viaje.
2. **Compilación → Firestore Database → Crear base de datos**.
   - Ubicación: una de Europa, por ejemplo `eur3` o `europe-southwest1` (Madrid).
   - Modo: **producción**.
3. En la pestaña **Reglas** de Firestore, borra lo que haya, pega el contenido de `firestore.rules` y pulsa **Publicar**.
4. **Compilación → Authentication → Comenzar**. En **Método de inicio de sesión**, activa **Correo electrónico/contraseña**: solo la primera opción, sin el «enlace por correo electrónico».
   - Los estudiantes no ponen ningún correo. La app crea una cuenta interna por perfil y Firebase nunca recibe el PIN.
5. Ve a ⚙ **Configuración del proyecto → General → Tus apps** y pulsa el icono **Web** (`</>`). Ponle un nombre; Firebase Hosting no hace falta.
6. Copia el bloque `firebaseConfig` y pégalo en `config.js` en lugar de `null`:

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

La `apiKey` de Firebase no es una contraseña: es normal que vaya en la web. Lo que protege los datos son las reglas del paso 3 y el cifrado con el PIN.

### 2. Publícala en Vercel

1. Sube el cambio de `config.js` a GitHub.
2. En <https://vercel.com> pulsa **Add New… → Project** e importa el repositorio `cuaderno-de-viaje`.
3. En **Root Directory** elige `organizador-estudio`. En **Framework Preset**, **Other**. No hace falta comando de compilación.
4. Pulsa **Deploy**. Te dará una dirección del tipo `https://plan-estudio.vercel.app`.

Vercel publica la rama principal del repositorio (`main`). Si el código está en otra rama, únela a `main` o elige esa rama en *Settings → Git → Production Branch*.

**Cada vez que cambies algo**, sube el número de `SHELL` en `sw.js` (`pde-shell-v1` → `pde-shell-v2`…). Así los móviles que ya la tienen instalada cogen la versión nueva.

### 3. Úsala

1. Abre la dirección en el móvil. Cada estudiante pulsa **Nuevo estudiante**, escribe su nombre y elige su PIN.
2. La primera vez se ve un ejemplo. Elige **Empezar de cero** o **Quedarme con el ejemplo**.
3. En **Ajustes**, activa la huella o Face ID si quieres.
4. Para tenerla como una app:
   - **iPhone (Safari)**: Compartir → *Añadir a pantalla de inicio*.
   - **Android (Chrome)**: menú ⋮ → *Instalar app*.

## Privacidad y límites

- La pantalla de entrada muestra el nombre y el color de todos los perfiles, a cualquiera que abra la dirección. Nada más es visible sin el PIN.
- La huella o Face ID solo funciona en navegadores que permiten a las webs obtener una clave de la passkey: Chrome o Android recientes, Safari con iOS 18 o posterior. En los demás, la app lo dice y se entra con el PIN. Se activa por separado en cada dispositivo. Si cambias el PIN, hay que volver a activarla.
- Los avisos solo suenan con la app abierta o en segundo plano reciente. El móvil puede pausar la app y retrasarlos. Para recordatorios fiables de exámenes y sesiones, exporta el calendario (.ics): los avisos los da tu calendario.
- La copia de seguridad (.json) va **sin cifrar**. Guárdala en un sitio privado.
