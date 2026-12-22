# Genera paises.js (datos de países para la ficha y las recomendaciones) a partir de:
#  - countries-list 3.4.1 (MIT): moneda, prefijo, idiomas
#  - World Plugs, Sockets & Voltage Dataset (PlugWise, CC BY 4.0): enchufes y voltaje
#  - emergency-and-helplines-api (MIT): número de emergencias (respaldo); los destinos habituales, revisados a mano (EM)
#  - IANA tz database zone.tab (dominio público): zonas horarias con su ciudad
# Uso: python3 generar_paises.py <carpeta-de-fuentes> <salida>/paises.js
# La carpeta de fuentes lleva:
#   pk/countries-list-3.4.1/   ← `npm pack countries-list@3.4.1` y descomprimir el .tgz ahí
#   ds/world-plugs-and-sockets-dataset/   ← git clone https://github.com/kare90216-ai/world-plugs-and-sockets-dataset
#   ds/emergency-and-helplines-api/       ← git clone https://github.com/fernando-195/emergency-and-helplines-api
#   ds/zone.tab                           ← https://raw.githubusercontent.com/eggert/tz/main/zone.tab
# Después, revisa con git diff los cambios de paises.js antes de entregarlo.
import json, glob, sys
B = sys.argv[1]
cl = json.load(open(B + '/pk/countries-list-3.4.1/package/countries.min.json'))
pl = {x['code']: x for x in json.load(open(B + '/ds/world-plugs-and-sockets-dataset/countries.json'))}
em = {}
for f in glob.glob(B + '/ds/emergency-and-helplines-api/data/countries/*.json'):
    j = json.load(open(f)); n = (j.get('emergency') or {}).get('number')
    if n: em[j['country']] = (j['emergency'].get('note') or n).replace(' or ', ' o ')
zones = {}
for ln in open(B + '/ds/zone.tab'):
    if ln.startswith('#') or not ln.strip(): continue
    cc, co, tz = [x.strip() for x in ln.split('\t')[:3]]
    # coordenadas ISO 6709: ±DDMM±DDDMM o ±DDMMSS±DDDMMSS
    import re
    m = re.match(r'([+-])(\d{2})(\d{2})(\d{2})?([+-])(\d{3})(\d{2})(\d{2})?$', co)
    la = (int(m[2]) + int(m[3]) / 60 + int(m[4] or 0) / 3600) * (1 if m[1] == '+' else -1)
    lo = (int(m[6]) + int(m[7]) / 60 + int(m[8] or 0) / 3600) * (1 if m[5] == '+' else -1)
    zones.setdefault(cc, []).append([tz, round(la, 1), round(lo, 1)])
# Territorios que no están en el conjunto de enchufes (no son estados soberanos)
PX = {'HK': (220, 'G'), 'MO': (220, 'G'), 'TW': (110, 'AB'), 'PR': (120, 'AB'), 'GI': (240, 'GC'), 'RE': (230, 'CE'), 'GP': (230, 'CE'), 'MQ': (220, 'CE'),
      'GF': (220, 'CE'), 'PF': (220, 'AE'), 'NC': (220, 'CE'), 'AW': (127, 'ABF'), 'CW': (127, 'AB'), 'BM': (120, 'AB'), 'KY': (120, 'AB'), 'VI': (110, 'AB'),
      'GU': (110, 'AB'), 'FO': (230, 'CEFK'), 'GL': (230, 'CEFK'), 'IM': (230, 'G'), 'JE': (230, 'G'), 'GG': (230, 'G'), 'AX': (230, 'CF'), 'SX': (110, 'AB'), 'BQ': (127, 'AB'), 'YT': (230, 'CE'), 'PM': (230, 'CE'), 'TC': (120, 'AB'), 'VG': (110, 'AB'), 'AI': (110, 'AB'), 'MS': (230, 'AB'), 'AS': (120, 'AB'), 'MP': (120, 'AB'), 'CK': (240, 'I'), 'FK': (240, 'G'), 'SH': (230, 'G'), 'TO': (240, 'I'), 'KI': (240, 'I'), 'FM': (120, 'AB'), 'MH': (120, 'AB'), 'PW': (120, 'AB'), 'XK': (230, 'CF'), 'PS': (230, 'CH'), 'ST': (220, 'CF'), 'NR': (240, 'I'), 'TV': (220, 'I'), 'WF': (220, 'CE'), 'MF': (220, 'CE'), 'BL': (230, 'CE')}
# Emergencias de los destinos habituales, revisadas a mano (policía, ambulancia…); el resto, del conjunto de datos
EM = {'ES': '112', 'PT': '112', 'FR': '112', 'IT': '112', 'DE': '112 (policía: 110)', 'AT': '112', 'CH': '112 · Ambulancia 144 · Policía 117', 'NL': '112', 'BE': '112', 'LU': '112',
      'IE': '112 o 999', 'GB': '999 o 112', 'GR': '112', 'CY': '112', 'MT': '112', 'HR': '112', 'SI': '112', 'SK': '112', 'CZ': '112', 'PL': '112', 'HU': '112', 'RO': '112', 'BG': '112',
      'SE': '112', 'FI': '112', 'DK': '112', 'EE': '112', 'LV': '112', 'LT': '112', 'NO': 'Policía 112 · Ambulancia 113 · Bomberos 110', 'IS': '112', 'AD': '112', 'MC': '112', 'TR': '112',
      'US': '911', 'CA': '911', 'MX': '911', 'PR': '911', 'JP': 'Policía 110 · Ambulancia y bomberos 119', 'KR': 'Policía 112 · Ambulancia y bomberos 119',
      'CN': 'Policía 110 · Ambulancia 120 · Bomberos 119', 'HK': '999', 'MO': '999', 'TW': 'Policía 110 · Ambulancia y bomberos 119',
      'TH': 'Policía 191 · Ambulancia 1669 · Policía turística 1155', 'VN': 'Policía 113 · Bomberos 114 · Ambulancia 115', 'SG': 'Policía 999 · Ambulancia y bomberos 995',
      'MY': '999', 'ID': '112', 'PH': '911', 'IN': '112', 'AU': '000 (desde el móvil también 112)', 'NZ': '111', 'MA': 'Policía 19 · Ambulancia y bomberos 15',
      'EG': 'Policía 122 · Ambulancia 123 · Policía turística 126', 'TN': 'Policía 197 · Ambulancia 190', 'ZA': 'Policía 10111 · Ambulancia 10177 · desde el móvil 112',
      'IL': 'Policía 100 · Ambulancia 101', 'AE': 'Policía 999 · Ambulancia 998', 'JO': '911', 'BR': 'Policía 190 · Ambulancia 192 · Bomberos 193', 'AR': 'Policía 911 · Ambulancia 107',
      'CL': 'Policía 133 · Ambulancia 131', 'PE': 'Policía 105 · Ambulancia 106 · Bomberos 116', 'CO': '123', 'CU': 'Policía 106 · Ambulancia 104', 'DO': '911', 'CR': '911',
      'PA': '911', 'EC': '911', 'UY': '911', 'RU': '112', 'GE': '112', 'KE': '999 o 112', 'LK': 'Policía 119 · Ambulancia 1990', 'NP': 'Policía 100 · Ambulancia 102', 'QA': '999', 'SA': '911'}
FUND = {'USN', 'USS', 'CHE', 'CHW', 'BOV', 'CLF', 'COU', 'MXV', 'UYI', 'UYW', 'XSU', 'XUA'}
out = {}
for cc, c in sorted(cl.items()):
    cur = next((x for x in c.get('currency', []) if x not in FUND), '')
    if cc in pl: v, plugs = pl[cc]['voltageNum'], ''.join(sorted(pl[cc]['plugs']))
    elif cc in PX: v, plugs = PX[cc][0], ''.join(sorted(PX[cc][1]))
    else: v, plugs = None, ''
    out[cc] = [cur, plugs, v, str(c['phone'][0]) if c.get('phone') else '', c.get('languages', [])[:3], EM.get(cc) or em.get(cc, ''), zones.get(cc, [])]
miss = [k for k, x in out.items() if not x[1]]
js = ('// Datos de cada país para la ficha de Info y las recomendaciones de la Lista (generado; ver README → Datos de terceros).\n'
      '// [moneda, enchufes, voltios, prefijo, idiomas, emergencias, zonas horarias [zona, lat, lon]]. Orientativos: comprobarlos antes de viajar.\n'
      'export const PAIS = ' + json.dumps(out, ensure_ascii=False, separators=(',', ':')) + ';\n'
      "// Unión Europea, Espacio Económico Europeo y Schengen; y dónde sirve la tarjeta sanitaria europea (UE, EEE, Suiza y Reino Unido)\n"
      "export const UE = new Set('AT BE BG HR CY CZ DK EE FI FR DE GR HU IE IT LV LT LU MT NL PL PT RO SK SI ES SE'.split(' '));\n"
      "export const EEE = new Set([...UE, 'IS', 'LI', 'NO']);\n"
      "export const SCHENGEN = new Set('AT BE BG HR CZ DK EE FI FR DE GR HU IS IT LV LI LT LU MT NL NO PL PT RO SK SI ES SE CH'.split(' '));\n"
      "export const TSE = new Set([...EEE, 'CH', 'GB']);\n"
      "// Con DNI español basta en la UE, el EEE, Suiza y los microestados de alrededor; autorizaciones electrónicas conocidas con pasaporte español\n"
      "export const DNI = new Set([...EEE, 'CH', 'AD', 'MC', 'SM', 'VA']);\n"
      "export const ETA = { US: 'el ESTA (autorización electrónica de viaje a EE. UU.)', CA: 'la eTA de Canadá (si llegas en avión)', GB: 'la ETA de Reino Unido (autorización electrónica de entrada)', AU: 'el eVisitor de Australia (visado electrónico gratuito)', NZ: 'la NZeTA de Nueva Zelanda' };\n")
open(sys.argv[2], 'w').write(js)
print(len(out), 'países;', len(js), 'bytes; sin enchufe:', ' '.join(miss))
