#!/bin/bash
# Ejecuta todas las pruebas de la app en un móvil simulado, sin tocar el Firebase real (config.js se sustituye por null).
# Uso: bash ejecutar_todo.sh [carpeta-de-la-app] [prueba…]     p. ej. ejecutar_todo.sh ../viaje-app t22 t24
#   OUT     carpeta de capturas y registros (por defecto /tmp/capturas-pruebas)
#   DATOS   carpeta con Excel reales y su esperado.json (privada, opcional; por defecto /home/user/datos)
#   A_LA_VEZ  cuántas pruebas a la vez (por defecto, 6 si hay 4 núcleos o más; casi todo es espera)
# Una prueba falla si imprime «MAL», si termina con código distinto de 0 (se cortó a medias) o si no comprobó nada.
# Termina con código 1 si falla alguna. El registro completo de cada una queda en $OUT/<prueba>.txt.
export A D S OUT
A=$(cd "${1:-/home/user/viaje-app}" && pwd) || exit 2; shift
D=$(cd "$(dirname "$0")" && pwd -P); S=$(dirname "$D")
OUT=${OUT:-/tmp/capturas-pruebas}; mkdir -p "$OUT"; OUT=$(cd "$OUT" && pwd)
N=$(nproc 2>/dev/null || echo 2); [ "$N" -ge 4 ] && N=6; N=${A_LA_VEZ:-$N}
# de más larga a más corta, para aprovechar mejor el tiempo
TODAS="t12 t20 t23 t12b t26 t27 t28 t29 t22 t14 t25 sw25 t13 rv2 probar_sin_conexion t20b t24 off probar_app t15 probar_lector"
LISTA=${*:-$TODAS}
[ -f "$D/foto2.jpg" ] || node "$D/generar_fotos.js" || exit 2

una() { t=$1; o="$OUT/$t"; mkdir -p "$o/caps20"; cd "$o" || exit 1; i=$(date +%s)
  case $t in
    probar_app)          timeout 400 node "$S/probar_app.js" "$A" "$D/franjas.xlsx" "$o" ;;
    probar_sin_conexion) timeout 400 node "$S/probar_sin_conexion.js" "$A" ;;
    probar_lector)       timeout 200 node "$S/probar_lector.js" "$A/app.js" "$S"/excels-prueba/*.xlsx "$S"/excels-prueba/*.csv ;;
    *)                   timeout 400 node "$D/$t.js" "$A" "$o" ;;
  esac > "$OUT/$t.txt" 2>&1
  c=$?; ok=$(grep -cE '^OK' "$OUT/$t.txt"); mal=$(grep -cE '^MAL' "$OUT/$t.txt")
  [ "$t" = probar_lector ] && ok=$(grep -c '^==' "$OUT/$t.txt")
  r=OK; { [ "$mal" -gt 0 ] || [ $c -ne 0 ] || [ "$ok" -eq 0 ]; } && r=MAL
  echo "$r $ok $mal" > "$OUT/$t.res"
  { printf '%-4s %-20s %3s bien, %s mal  (%s s)\n' "$r" "$t" "$ok" "$mal" $(( $(date +%s) - i ))
    if [ $r = MAL ]; then grep '^MAL' "$OUT/$t.txt" | cut -c1-300 | sed 's/^/       /'
      [ $c -ne 0 ] && [ "$mal" -eq 0 ] && { echo "       se cortó a medias (código $c):"; tail -8 "$OUT/$t.txt" | cut -c1-300 | sed 's/^/       /'; }; fi; } > "$OUT/$t.linea"
  cat "$OUT/$t.linea"; }
export -f una
for t in $LISTA; do rm -f "$OUT/$t.res"; done
printf '%s\n' $LISTA | xargs -P "$N" -I{} bash -c 'una {}'
F=0; T=0
for t in $LISTA; do read -r r ok _ < "$OUT/$t.res" 2>/dev/null || r=MAL; [ "$r" = OK ] || F=1; T=$((T + ${ok:-0})); done
[ $F = 0 ] && echo "=== TODO OK ($T comprobaciones)" || { echo "=== HAY FALLOS (detalle en $OUT/<prueba>.txt)"; exit 1; }
