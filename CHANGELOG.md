# Registro de cambios

Lo que cambia en cada versión, en términos de la app. La versión es el número de la caché en `sw.js` (`cdv-shell-vN`).

## Versión 29

Aspecto nuevo, como un cartel de viajes impreso. No se quita ninguna función y los viajes guardados no cambian.

- **Itinerario:** arriba, un paisaje dibujado según lo que visitáis ese día (14 paisajes, cada uno de día y de noche). Las paradas van en franjas de color según la hora. Lo que toca ahora es un billete grande con la hora de salir, la de llegar, «Cómo llegar» y «Hecho».
- **Mapa (en el móvil):** se abre a pantalla completa con el botón «Mapa», y con «Volver al día» sigues donde estabas. Al tocar una parada salen «Cómo llegar» y «Mapa».
- **Lista:** ya de viaje, si lo de «Antes de salir» está hecho, va primero «Durante el viaje».
- **Info:** el teléfono de emergencias, lo primero y en grande.
- **Álbum:** las fotos quedan más arriba; «Libro del viaje» y «Descargar todas» pasan al final.
- **Viaje:** botones arriba para ir directo a cada apartado. La ayuda del Excel y «Acerca de la app» van plegadas.
- **Privacidad:** las letras vienen con la app y ya no se piden a Google. Se ven igual sin conexión.

## Versión 28

- **«Preparar mi Excel»** (en Viaje, sustituye a «Descargar plantilla Excel»): dices desde dónde salís, cómo vais, qué días y a qué ciudades, y te descargas un Excel con todos los días puestos. Trae la ida, la vuelta, el traslado y el alojamiento cuando cambiáis de ciudad, y huecos para mañana, comida, tarde y cena.
- **Al importarlo**, los huecos vacíos no crean paradas. Si falta la actividad en una fila con datos, o la hora de la ida o de un traslado, avisa.
- **Vista previa:** solo pregunta por las hojas cuando hay algo que elegir.

## Versión 27

Solo cambia la importación de Excel. Los viajes ya creados no se tocan.

- **Horas:** entiende «3:30 PM», «3 - 5 pm», «5 de la tarde», «1030» y 9,30 escrito como número.
- **Fechas:** entiende las de Estados Unidos (03/25/2027), las escritas en inglés, «15-mar-27», «del 16 al 17 de marzo» (cuenta el primer día), la fecha y la hora en la misma celda y los Excel antiguos de Mac.
- **Filas que se perdían:** sitios que empiezan por «Suma» o «Total» (Sumatra), días con ciudad y sin actividad, y tablas con precio que se tomaban por gastos.
- **Varias líneas en una celda, sin hora:** cada actividad es una parada; los detalles («Entrada 15 €») van a sus notas.
- **Columna de alojamiento:** crea la parada del hotel el día en que cambia.
- **Otras formas:** cabecera más abajo, tablas de días una al lado de otra, una hoja por ciudad y CSV con tildes guardado desde Excel.
- **Vista previa:** cuántas filas ha leído si falta alguna, qué fechas u horas no entiende, y qué hojas se importan. Las ocultas, las descartadas y las de gastos salen sin marcar.

## Versión 26

Seis cambios que se notan, explicados antes y con el visto bueno del usuario.

- **Aviso de salida:** lo que ya ha empezado sale como «Ahora», sin decir que llegáis tarde. Al terminar (o un cuarto de hora antes de tener que salir) pasa a lo siguiente. Por la noche, lo siguiente es lo de mañana.
- **Día nuevo:** la app abierta desde ayer pasa sola a «Hoy». Si tienes algo abierto encima (un formulario, una foto), espera a que lo cierres.
- **«Borrar para todos»:** hay que escribir el nombre del viaje, y hace falta conexión.
- **Fotos sin conexión:** arriba y en el Álbum, «3 fotos esperando conexión». Ya no pone «Sincronizado» sin cobertura de verdad.
- **Hotel:** una excursión lejos no lo hace perder. Si no tiene ubicación, avisa y lleva a ponerla.
- **«Cerrar el viaje»:** no deja cerrar hasta haber descargado el zip con todas las fotos. Si falta algún original, lo dice y va marcado «(en pequeño)».

## Versión 25

Solo arreglos: no cambia ninguna pantalla ni ningún botón.

- **Fotos:** ya no se pierden las que eliges si, con el selector abierto, llega un cambio de otro móvil, ni las que quedan por subir si abres otro viaje a mitad. Subir muchas seguidas gasta menos memoria.
- **Varios móviles a la vez:** al guardar una parada, algo de la Lista, los ajustes o los datos importantes, ya no se deshace lo que otra persona cambió mientras. Lo mismo con «Ubicar en el mapa».
- **Lista:** si estás escribiendo y otra persona marca algo, tu texto ya no se borra.
- **Compartir:** se sube también el diario, y la copia del móvil no se borra hasta que la nube confirma que lo tiene todo.
- **Copia de seguridad (.json):** lleva el diario y los datos importantes, y al importarla se recuperan.
- **Mala cobertura:** la app se abre sin esperar a los tipos de letra, un trayecto que no contesta no bloquea los demás, y una actualización que se corta no mezcla dos versiones.
- **Mapa:** las zonas guardadas para verlas sin conexión ocupan mucho menos.
- **Excel descargado:** la columna ancha vuelve a ser «Actividad».

## Versión 24

- Cada día empieza y acaba en el alojamiento, deducido de los check-in, en la lista y en el mapa. «Salid a las…» de la primera parada cuenta desde el hotel.

## Versión 23

- Cada parada puede tener hora de fin («Termina»). Si no la tiene, se muestra una aproximada (~). Se lee del Excel (columna «Hasta» o franjas) y se exporta al Excel y al calendario.

## Versión 22

- Los billetes en PDF se ven dentro de la app, con zoom y sin conexión. El aviso «Deshacer» ya cabe en su recuadro.

## Versión 21

- Repaso general: libro del viaje, botón «atrás», conversor de moneda y vista de ordenador.

## Versión 20

- Pestaña Info, recomendaciones en la Lista, diario por día, libro del viaje y «Cerrar el viaje».

## Versiones 12 a 18

- v12: la app pasa a ser solo de logística (sin gastos). v13 y v14: lector de Excel flexible y listas desde el Excel. v18: transporte público con horarios de Transitous.
