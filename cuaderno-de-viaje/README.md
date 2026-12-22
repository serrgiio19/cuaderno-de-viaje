# Cuaderno de viaje

Una app web para el móvil (se instala como una app) para la logística del viaje: el itinerario día a día con su mapa, una lista compartida de cosas por hacer y un álbum de fotos común. Los gastos se llevan en otra app. No necesita Claude ni cuentas de usuario: cada viaje se comparte con un enlace.

## Qué hace

- **Itinerario**
  - **Resumen**: todos los días del viaje en tarjetas (ciudades, paradas, horario y fotos) y un mapa con la ruta de cada día en su color.
  - **Cada día**: su propio itinerario y en el mapa solo su ruta, con las paradas numeradas en orden. Se pasa de un día a otro con las flechas o los botones de arriba.
  - Marcar paradas como hechas (al marcar una, el mapa se acerca al tramo hasta la siguiente), «Cómo llegar» (abre Google Maps) y aviso de la siguiente parada.
  - **Hora de salir**: hoy, en la siguiente parada pone a qué hora salir para llegar a tiempo (su hora menos el trayecto desde la parada anterior, y el margen de un vuelo, tren o bus). Se pone en ámbar 15 min antes y en rojo si ya vais tarde. Lo que ya ha empezado sale como «Ahora» hasta que termina o toca salir hacia lo siguiente. Solo con la app abierta: sin servidor no se pueden mandar avisos al móvil.
  - El mapa resalta el tramo que estáis haciendo; las paradas anteriores y siguientes se ven más suaves.
  - **Trayectos**: entre dos paradas seguidas, cuánto se tarda a pie, en transporte público o en coche (toca el trayecto para ver las tres opciones y elegir una) y la ruta por calles en el mapa. El transporte público sale con horarios reales de [Transitous](https://transitous.org) (a qué hora sale, qué líneas y transbordos, y el recorrido en el mapa), para llegar a la hora de la parada siguiente; si el día ya pasó o aún no hay horarios publicados, se usa el de un día normal de la misma semana. Donde Transitous no tiene datos o sin conexión, una estimación marcada «≈ aprox.». El enlace «Horarios y líneas en Google Maps» sigue ahí. Por defecto: a pie hasta 2 km; en coche desde una parada de tipo «coche» (recogida) hasta la siguiente (devolución); si no, transporte público. Avisa en ámbar si vais justos (menos de 20 min en una parada) y en rojo si no da tiempo; antes de un vuelo cuenta 2 h de margen y antes de un tren o bus, 10 min. Sin conexión se usa una estimación, marcada «aprox.».
  - **El día empieza y acaba en el alojamiento**: aunque el itinerario no lo diga, la app sabe dónde dormís cada noche por los check-in (paradas de tipo Alojamiento) y pone el trayecto desde el hotel hasta la primera parada y la vuelta al final, en la lista y en el mapa. No lo pone el día que llegáis (no hay hotel la noche anterior), el último día, tras un check-out, tras un tren o bus nocturno, ni la noche que pasáis fuera (acabáis el día y empezáis el siguiente a más de 60 km). Una excursión de un día no hace perder el hotel. Si el alojamiento no tiene ubicación, avisa.
  - **Horarios con principio y fin**: cada parada puede tener «Empieza» y «Termina» (en un vuelo, tren o bus, la llegada). Si no se pone el final, la app muestra uno aproximado (~): la hora de salir hacia la siguiente parada. Al importar un Excel se leen la columna «Hasta» (o «Hora fin») y las franjas tipo «10:00 - 12:30».
  - **Billetes y reservas**: en cada parada se pueden adjuntar PDF o fotos (tarjetas de embarque, entradas…). Los ve todo el grupo y quedan guardados en el móvil para abrirlos sin conexión. Los PDF se ven dentro de la app (con zoom para leer o escanear un código QR); también se pueden abrir en otra app del móvil o descargar.
  - **Diario**: en cada día, cada viajero escribe lo que quiere recordar. Lo ven todos y sale en el libro del viaje.
- **Lista**: lo que hay que hacer o llevar, separado en «Antes de salir» y «Durante el viaje». Todo el grupo la ve y la marca; cada cosa puede ser para alguien en concreto. Trae ideas para añadir con un toque. **Recomendaciones**: antes del viaje, la app añade sola lo que suele hacer falta según los países y el tiempo que hizo esas fechas el año anterior (adaptador de enchufe, moneda, ETA o ESTA, tarjeta sanitaria o seguro, roaming, permiso internacional de conducir, ropa de abrigo, paraguas…). Salen marcadas «Recomendado» y se quitan con ×; la que se quita no vuelve a salir en ese viaje. Al marcar una cosa sale el tic verde y pasa a «Completado», también separado en antes y durante; desde ahí se puede volver a dejar pendiente.
- **Info**: una ficha por país del viaje (sale de dónde están las paradas): diferencia horaria con España, moneda con el cambio del día y un conversor, enchufes y voltaje (y si hace falta adaptador), emergencias, prefijo, idioma, lado por el que se conduce, el tiempo de esas fechas el año anterior, y qué piden para entrar con pasaporte español, sanidad y roaming. Debajo, «Datos importantes» que rellena el grupo (seguro, contacto de emergencia, embajada, otros). Todo se ve también sin conexión.
- **Álbum**
  - Cada foto se coloca sola en el día del viaje en que se hizo, según la fecha de la cámara. Por ejemplo, las del sábado van al sábado.
  - Al subirlas también se puede elegir el día a mano, y luego moverlas a otro día.
  - Las fotos sin fecha (las de WhatsApp, por ejemplo) quedan en «Sin día» hasta que les elijas uno.
  - **Cerrar el viaje** (al volver): se descarga el zip con los originales (hasta que no está completo no deja cerrar) y en la nube cada foto se queda en «tamaño recuerdo» (1200 px), que ocupa más o menos la mitad. Todo lo demás del viaje sigue igual.
- **Importar** un Excel, CSV u ODS con el itinerario organizado por días, en casi cualquier forma (tabla, bloques con un título por día, una hoja por día, cuadrícula con un día por columna, una columna de texto). También reconoce lo que va a la Lista: una hoja Lista/Equipaje/Preparativos, títulos «Antes de salir» o «Durante el viaje» dentro del itinerario, «Pendiente: …» o una columna Pendiente. La vista previa enseña lo que ha entendido cada día y deja cambiar la fecha de inicio. Las hojas de gastos se saltan. Las paradas sin coordenadas se buscan por su nombre.
- **Descargar** el viaje en estos formatos:
  - Libro del viaje: portada con la ruta y, por días, las paradas, el diario y fotos. Se imprime o se guarda en PDF desde el navegador, o se descarga como página .html.
  - Excel.
  - Calendario (.ics).
  - Copia HTML que se abre sin conexión.
  - Copia de seguridad (.json).
  - Fotos en .zip, con una carpeta por día.
- **Sin conexión**: lo último que se cargó sigue disponible, y los cambios se envían al recuperar la conexión. Arriba se ve cuántas fotos quedan por subir.

## Puesta en marcha (unos 15 minutos, gratis)

La app es una carpeta de archivos estáticos. Para compartir viajes guarda los datos en **Firebase Firestore**, que es gratuito para este uso. Sin Firebase también funciona, pero cada viaje se queda solo en el dispositivo donde se creó.

### 1. Crea la base de datos en Firebase

1. Entra en <https://console.firebase.google.com> con una cuenta de Google y pulsa **Crear un proyecto** (Google Analytics no hace falta).
2. En el menú, **Compilación → Firestore Database → Crear base de datos**.
   - Ubicación: una de Europa, por ejemplo `eur3` o `europe-southwest1` (Madrid).
   - Modo: **producción**.
3. En la pestaña **Reglas**, borra lo que haya, pega el contenido del archivo `firestore.rules` y pulsa **Publicar**.
4. Ve a ⚙ **Configuración del proyecto → General → Tus apps** y pulsa el icono **Web** (`</>`). Ponle un nombre; Firebase Hosting no hace falta.
5. Copia el bloque `firebaseConfig` que aparece y pégalo en `config.js` en lugar de `null`:

```js
export const firebaseConfig = {
  apiKey: "AIza...",
  authDomain: "mi-viaje-1234.firebaseapp.com",
  projectId: "mi-viaje-1234",
  storageBucket: "mi-viaje-1234.firebasestorage.app",
  messagingSenderId: "1234567890",
  appId: "1:1234567890:web:abcdef"
};
```

La `apiKey` de Firebase no es una contraseña: es normal que vaya en la web. Lo que protege los datos son las reglas del paso 3.

### 2. Publícala en internet

Tiene que servirse por **https** para que se pueda instalar y funcione sin conexión. Elige una de estas opciones:

- **Netlify Drop** (la más rápida): entra en <https://app.netlify.com/drop> y arrastra la carpeta `viaje-app` entera. Te dará una dirección del tipo `https://nombre.netlify.app`. Con una cuenta gratuita, la web no caduca.
- **GitHub Pages**: sube la carpeta a un repositorio y actívalo en *Settings → Pages → Deploy from a branch*.
- **Firebase Hosting**: `npm i -g firebase-tools`, luego `firebase init hosting` en la carpeta y `firebase deploy`.

Si cambias `config.js` más tarde, vuelve a subir la carpeta.

### 3. Úsala con tus acompañantes

1. Abre la dirección en el móvil. Verás un viaje de ejemplo.
2. En **Viaje**, importa tu Excel (puedes descargar la plantilla desde ahí) o crea un viaje nuevo.
3. Pulsa **Compartir este viaje** y envía el enlace por WhatsApp.
4. Cada persona abre el enlace, escribe su nombre y ya puede ver el viaje, marcar la lista y subir fotos. No necesita cuenta.
5. Para tenerla como una app:
   - **iPhone (Safari)**: Compartir → *Añadir a pantalla de inicio*.
   - **Android (Chrome)**: menú ⋮ → *Instalar app*.

## Privacidad y límites

- Cualquiera con el enlace de un viaje puede verlo y editarlo; compártelo solo con el grupo. Nadie puede listar ni adivinar los viajes, porque el identificador es aleatorio y tiene 22 caracteres.
- «Borrar para todos» elimina el viaje de la nube. «Quitar de aquí» solo lo quita de tu lista.
- Las fotos se reducen antes de subirlas, a unos 1600 px de lado (normalmente 200–600 KB). Así caben en el plan gratuito de Firestore:
  - 1 GB de datos entre todos los viajes: unas 1.000–2.000 fotos. En **Viaje → Espacio en la nube** se ve cuánto lleváis (aproximado).
  - **Cerrar el viaje** (en ese mismo apartado o en el Álbum): tras descargar el zip con los originales, las fotos pasan a tamaño recuerdo. Libera más o menos la mitad de lo que ocupan. (Las archivadas con versiones anteriores de la app solo conservan la miniatura.)
  - 50.000 lecturas y 20.000 escrituras al día.
  - Para un grupo de amigos, sobra.
- Los PDF adjuntos pueden pesar hasta 6 MB; las fotos adjuntas se reducen a unos 2000 px.
- El mapa es el de OpenStreetMap, la búsqueda de lugares usa Nominatim y los trayectos, el servidor de rutas de OpenStreetMap Alemania (routing.openstreetmap.de). Ninguno necesita clave.
- La pestaña Info pide el cambio de moneda a ExchangeRate-API (como mucho cada 12 horas) y el tiempo de esas fechas a Open-Meteo, con la zona redondeada a unos 10 km. No se manda nada más del viaje. Las respuestas se guardan en el móvil.

## Archivos

| Archivo | Qué es |
| --- | --- |
| `index.html` | La interfaz y los estilos |
| `app.js` | La lógica de la app |
| `store.js` | Guardado: IndexedDB (local) y Firestore (compartido) |
| `config.js` | La configuración de tu Firebase |
| `firestore.rules` | Reglas de seguridad para pegar en Firebase |
| `sw.js`, `manifest.webmanifest`, `icons/` | Instalación y funcionamiento sin conexión |
| `paises.js` | Datos de cada país para la pestaña Info y las recomendaciones (generado a partir de las fuentes de abajo) |
| `lib/` | Librerías incluidas: Leaflet, SheetJS, JSZip, Firebase, country-coder y PDF.js |

## Probarla en el ordenador

Hace falta un servidor local, porque abrir `index.html` con doble clic no carga los módulos. Por ejemplo:

```
cd viaje-app
python3 -m http.server 8000
```

Después abre <http://localhost:8000>.

## Datos de terceros y licencia

- Mapa y búsqueda de lugares: © colaboradores de [OpenStreetMap](https://www.openstreetmap.org/copyright).
- Rutas a pie y en coche: servidor público de [FOSSGIS (OSRM)](https://routing.openstreetmap.de/about.html).
- Horarios del transporte público: [Transitous](https://transitous.org/sources/), un servicio de voluntarios para apps de código abierto y no comerciales ([condiciones](https://transitous.org/api/)). La app pide cada trayecto una vez y lo guarda en el móvil; si haces tu propia copia, respeta esas condiciones.
- Países (pestaña Info y recomendaciones):
  - Fronteras: [country-coder](https://github.com/rapideditor/country-coder) (ISC), incluido en `lib/`.
  - Moneda, prefijo e idioma: [countries-list](https://github.com/annexare/Countries) (MIT).
  - Enchufes y voltaje: [World Plugs, Sockets & Voltage](https://plugwise.co), «Data provided and maintained by PlugWise» (CC BY 4.0).
  - Emergencias: [emergency-and-helplines-api](https://github.com/fernando-195/emergency-and-helplines-api) (MIT), revisadas a mano para los destinos más comunes.
  - Zonas horarias: base de datos de zonas horarias de IANA (dominio público).
  - Los requisitos de entrada para pasaporte español son orientativos y enlazan a las recomendaciones de viaje del Ministerio de Asuntos Exteriores.
- Cambio de moneda: [Rates By Exchange Rate API](https://www.exchangerate-api.com) (acceso abierto, con atribución).
- Tiempo: [Weather data by Open-Meteo.com](https://open-meteo.com/) (CC BY 4.0).
- Visor de PDF: [PDF.js](https://mozilla.github.io/pdf.js/) de Mozilla (Apache 2.0), incluido en `lib/` (`pdf.js` y `pdf.worker.js`) para que funcione sin conexión.
- En `config.js`, `codeUrl` es la dirección pública del código: sale en Viaje → Acerca de la app como contacto.
- Las licencias de lo anterior van en `lib/LICENCIAS.txt`.
- Código bajo licencia MIT (archivo `LICENSE`).

