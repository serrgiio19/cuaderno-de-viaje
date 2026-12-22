# Excel de prueba con formatos de itinerario muy distintos (datos inventados)
import openpyxl, datetime, sys, os, csv
O = sys.argv[1]
def wb1(): w = openpyxl.Workbook(); return w, w.active
def save(w, n): w.save(os.path.join(O, n))

# A) bloques con título de día + cabecera repetida + título del viaje arriba
w, s = wb1(); s.title = 'Roma'
rows = [['Escapada a Roma'], [],
 ['Día 1 – Viernes 12 de marzo – Roma'], ['Hora', 'Actividad', 'Notas'],
 ['08:00', 'Vuelo Madrid → Roma', 'Terminal 1'], ['12:00', 'Coliseo', 'Entradas compradas'], ['', 'Foro Romano', ''], ['21:00', 'Cena en Trastevere', ''],
 [], ['Día 2 – Sábado 13 de marzo'], ['Hora', 'Actividad', 'Notas'], ['09:00', 'Museos Vaticanos', 'Llegar pronto'], ['13:30', 'Comida en Prati', ''],
 [], ['Día 3: Ostia Antica'], [],
 ['Día 4 - Domingo 15 de marzo'], ['Hora', 'Actividad', 'Notas'], ['10:00', 'Vuelo de vuelta', '']]
for r in rows: s.append(r)
s.merge_cells('A3:C3'); s.merge_cells('A10:C10')
save(w, 'a-bloques-por-dia.xlsx')

# B) una hoja por día, sin fechas
w = openpyxl.Workbook(); w.remove(w.active)
for n, items in [('Día 1 - Lisboa', [('10:00', 'Castelo de São Jorge', 'Alfama'), ('13:00', 'Time Out Market', 'Cais do Sodré')]),
                 ('Día 2 - Sintra', [('09:30', 'Palácio da Pena', ''), ('12:00', 'Quinta da Regaleira', '')]),
                 ('Día 3 - Oporto', [('18:00', 'Ribeira', ''), ('20:30', 'Cena: francesinha', '')])]:
    s = w.create_sheet(n); s.append(['Hora', 'Qué', 'Dónde'])
    for it in items: s.append(list(it))
save(w, 'b-hoja-por-dia.xlsx')

# C) cuadrícula: un día por columna
w, s = wb1(); s.title = 'Semana'
rows = [['Japón en primavera'],
 ['', 'Lunes 5/4', 'Martes 6/4', 'Miércoles 7/4'],
 ['Ciudad', 'Tokio', 'Tokio', 'Kioto'],
 ['09:00', 'Templo Senso-ji', 'Mercado de Tsukiji', 'Tren bala a Kioto'],
 ['Mediodía', 'Ramen en Shinjuku', '', 'Fushimi Inari'],
 ['Tarde', 'Shibuya\nCruce de Shibuya y Hachiko', '13:00 Museo Ghibli\n16:00 Barrio de Kichijoji', 'Gion'],
 ['Alojamiento', 'Hotel Shinjuku', '', 'Ryokan Kioto']]
for r in rows: s.append(r)
s.merge_cells('B7:C7')
save(w, 'c-cuadricula.xlsx')

# D) un día por fila con franjas
w, s = wb1(); s.title = 'Plan'
for r in [['Día', 'Lugar', 'Mañana', 'Tarde', 'Noche'],
          ['1', 'Berlín', 'Puerta de Brandeburgo', 'Isla de los Museos', 'Cena en Kreuzberg'],
          ['2', 'Potsdam', 'Palacio de Sanssouci', '', 'Vuelta a Berlín en tren'],
          ['3', 'Excursión por Berlín Este', 'East Side Gallery', 'Mercado de Markthalle Neun', '']]: s.append(r)
save(w, 'd-franjas.xlsx')

# E) una sola columna de texto (como un documento pegado)
w, s = wb1(); s.title = 'Hoja1'
for r in ['Viaje a Praga', 'Jueves 10/6', '10:00 Puente de Carlos', '13h Comida en Lokál', 'Tarde: Castillo de Praga', '', 'Viernes 11/6 - Kutná Hora',
          'Osario de Sedlec', 'Catedral de Santa Bárbara', 'Sábado 12/6: día libre', 'Domingo 13/6', '09.30 Vuelo de vuelta']:
    s.append([r] if r else [])
save(w, 'e-una-columna.xlsx')

# F) tabla sin cabecera, fecha solo en la primera fila de cada día (celdas combinadas)
w, s = wb1()
data = [[datetime.date(2027, 7, 15), 'Barcelona', datetime.time(10, 0), 'Sagrada Familia', 'Entradas para las 10'],
        ['', 'Barcelona', datetime.time(13, 30), 'Mercado de la Boquería', ''],
        ['', 'Barcelona', datetime.time(17, 0), 'Park Güell', 'Subir andando'],
        [datetime.date(2027, 7, 16), 'Girona', datetime.time(11, 0), 'Barrio judío', ''],
        ['', 'Girona', datetime.time(14, 0), 'Muralla', '']]
for r in data: s.append(r)
s.merge_cells('A1:A3'); s.merge_cells('A4:A5')
save(w, 'f-sin-cabecera.xlsx')

# G) columnas con nombres raros y datos extra
w, s = wb1(); s.title = 'Itinerario'
for r in [['Nº', 'Cuándo', 'Qué hacer', 'Dónde', 'Transporte', 'Precio', 'Pagó'],
          [1, 'Jueves, 2 de septiembre', '10:30 - Visita guiada al Alcázar', 'Segovia', 'Bus desde Madrid', '12 €', 'Ana'],
          [2, '', 'Comida: cochinillo en Casa Cándido', 'Segovia', '', '', ''],
          [3, 'Viernes, 3 de septiembre', '11:00 a 13:00 Palacio de La Granja', 'San Ildefonso', 'Coche', '', ''],
          [4, '', 'Total', '', '', '50 €', '']]: s.append(r)
save(w, 'g-columnas-raras.xlsx')

# H) CSV con punto y coma, día en texto con fecha, hora en el texto
with open(os.path.join(O, 'h-texto.csv'), 'w', encoding='utf-8', newline='') as f:
    f.write('Día;Plan\nDía 1 (20/8);09:00 Desayuno en el hotel\n;10:30 Acrópolis\nDía 2 (21/8);Ferry a Egina\n')

# I) días en columnas por semanas (dos bloques) con días de la semana sin fecha
w, s = wb1()
for r in [['Hora', 'Lunes', 'Martes', 'Miércoles'], ['10:00', 'Museo A', 'Museo B', 'Playa'], ['', '', '', ''],
          ['Hora', 'Jueves', 'Viernes'], ['10:00', 'Excursión C', 'Vuelta a casa']]: s.append(r)
save(w, 'i-semanas.xlsx')
print('ok')

# J) documento de una columna con listas mezcladas
w = openpyxl.Workbook(); s = w.active; s.title = 'Itinerario'
for r in ['Viaje a Lisboa', 'Antes de salir:', '- Pasaportes', '- Reservar coche', '[x] Seguro de viaje', '', 'Día 1 - Lunes 14/6', '10:00 Castelo de São Jorge',
          'Pendiente: comprar entradas del Oceanário', '13:00 Time Out Market', '', 'Durante el viaje', '• Tarjeta Viva Viagem', '• Recargar la tarjeta', 'Día 2 - Martes 15/6 - Sintra', '09:30 Palácio da Pena']:
    s.append([r] if r else [])
v = w.create_sheet('Viaje'); v.append(['Nombre', 'Lisboa en junio']); v.append(['Viajeros', 'Ana, Luis'])
save(w, 'j-listas-en-el-texto.xlsx')

# K) hoja de equipaje con una columna por fase + columna Pendiente en el itinerario
w = openpyxl.Workbook(); s = w.active; s.title = 'Plan'
for r in [['Fecha', 'Hora', 'Actividad', 'Pendiente'], ['10/09/2027', '10:00', 'Alhambra', 'Comprar entradas'], ['', '21:00', 'Cena en el Albaicín', 'Reservar mesa'], ['11/09/2027', '11:00', 'Capilla Real', '']]: s.append(r)
e = w.create_sheet('Equipaje')
for r in [['Antes de salir', 'Durante el viaje'], ['Cargador', 'Protector solar'], ['Adaptador', ''], ['Gafas de sol', 'Agua']]: e.append(r)
save(w, 'k-equipaje-y-pendientes.xlsx')

# L) hoja Preparativos con subtítulos, responsable y hecho
w = openpyxl.Workbook(); s = w.active; s.title = 'Itinerario'
for r in [['Día', 'Plan'], ['Día 1', 'Llegada a Oporto'], ['Día 2', 'Ribeira y bodegas']]: s.append(r)
p = w.create_sheet('Preparativos')
for r in [['Documentos'], ['Pasaportes', 'Ana', 'Sí'], ['Tarjeta sanitaria', 'Luis', ''], [], ['Durante el viaje'], ['Comprar Andante Card', '', ''], ['Recuerdos para casa', 'Luis', 'x']]: p.append(r)
v = w.create_sheet('Viaje'); v.append(['Viajeros', 'Ana, Luis'])
save(w, 'l-preparativos.xlsx')
print('listas ok')
