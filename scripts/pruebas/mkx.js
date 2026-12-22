const XLSX = require(process.argv[2] + '/lib/xlsx.full.min.js');
const wb = XLSX.utils.book_new();
XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([
  ['Fecha', 'Hora', 'Hasta', 'Actividad', 'Ciudad', 'Tipo'],
  ['2027-03-10', '10:00', '12:30', 'Bus a Toledo', 'Madrid', 'bus'],
  ['2027-03-10', '12:30', '13:30', 'Comer en el centro', 'Toledo', 'comida'],
  ['2027-03-10', '14:00', '', 'Catedral de Toledo', 'Toledo', 'visita'],
  ['2027-03-11', '9:00 - 11:15', '', 'Museo del Prado', 'Madrid', 'visita'],
  ['2027-03-11', '', '', '12:00-13:00 Paseo por el Retiro', 'Madrid', ''],
  ['2027-03-11', '23:00', '07:00', 'Tren nocturno', 'Madrid', 'tren']]), 'Itinerario');
require('fs').writeFileSync('franjas.xlsx', XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' }));
