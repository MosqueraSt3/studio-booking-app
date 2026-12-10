#!/usr/bin/env bash
# Hook Stop: valida el proyecto antes de que Claude dé por terminado un turno.
# Mismo propósito que el de NVSLandingPage, adaptado al monorepo:
#  1. Marca (BRAND.md), solo en líneas nuevas o modificadas de apps/web y packages/ui:
#     ni hex sueltos, ni paleta por defecto de Tailwind, ni Bubbleboddy/Autography.
#     Solo las líneas tocadas, porque el código heredado aún usa gray-* y se migra al tocarlo.
#  2. Tipos de apps/web (tsc --noEmit) si algo cambió ahí.
# Si algo falla, bloquea el cierre y le devuelve los errores a Claude para que los corrija.
set -uo pipefail

entrada="$(cat)"
# Evita bucles: si Claude ya está corrigiendo por este hook, no volver a bloquear.
if [ "$(jq -r '.stop_hook_active // false' <<<"$entrada")" = "true" ]; then
  exit 0
fi

raiz="${CLAUDE_PROJECT_DIR:-$(cd "$(dirname "$0")/../.." && pwd)}"
cd "$raiz" || exit 0

rutas=(apps/web packages/ui)
if [ -z "$(git status --porcelain -- "${rutas[@]}" 2>/dev/null)" ]; then
  exit 0
fi

# Líneas agregadas/modificadas (archivo:línea:contenido), incluidos archivos nuevos sin trackear.
lineas_nuevas() {
  git diff HEAD -U0 --no-color -- "${rutas[@]}" \
    ':(exclude)apps/web/tailwind.config.ts' ':(exclude)*.md' ':(exclude)*.json' |
    awk '/^\+\+\+ b\// { f = substr($0, 7); next }
         /^@@/ { split($3, a, ","); n = substr(a[1], 2); next }
         /^\+/ { print f ":" n ":" substr($0, 2); n++ }'
  git ls-files --others --exclude-standard -- "${rutas[@]}" |
    grep -E '\.(tsx?|jsx?|css)$' |
    while IFS= read -r f; do grep -nH '' "$f"; done
}
nuevas="$(lineas_nuevas)"

problemas=""

hex="$(grep -E '#[0-9a-fA-F]{3}([0-9a-fA-F]{3})?([0-9a-fA-F]{2})?\b' <<<"$nuevas" | grep -vE '^[^:]+:[0-9]+:\s*(//|\*)')"
if [ -n "$hex" ]; then
  problemas+=$'Hex sueltos (usa los tokens brand.* de apps/web/tailwind.config.ts):\n'"$hex"$'\n\n'
fi

paleta='\b(bg|text|border|ring|fill|stroke|from|via|to|outline|decoration|shadow|accent|caret|divide|placeholder)-(slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose)-[0-9]{2,3}\b'
# Solo usos NUEVOS: "archivo clase" agregados menos los quitados (editar una línea heredada que ya
# tenía gray-900 no cuenta; agregar un gray-900 que antes no estaba, sí).
clases() { # $1 = + o -
  git diff HEAD -U0 --no-color -- "${rutas[@]}" |
    awk -v s="$1" '/^\+\+\+ b\// { f = substr($0, 7); next } /^(\+\+\+|---)/ { next }
      substr($0, 1, 1) == s { print f "\t" substr($0, 2) }' |
    while IFS=$'\t' read -r f l; do grep -oE "$paleta" <<<"$l" | sed "s|^|$f |"; done | sort
}
agregadas="$( { clases +; git ls-files --others --exclude-standard -- "${rutas[@]}" | grep -E '\.(tsx?|jsx?|css)$' |
  while IFS= read -r f; do grep -oE "$paleta" "$f" | sed "s|^|$f |"; done; } | sort)"
tailwind_default="$(comm -23 <(printf '%s\n' "$agregadas" | grep .) <(clases - | grep .) | sort -u)"
if [ -n "$tailwind_default" ]; then
  problemas+=$'Clases nuevas de la paleta por defecto de Tailwind (BRAND.md: usa los tokens brand.*):\n'"$tailwind_default"$'\n\n'
fi

fuentes="$(grep -iE 'bubbleboddy|autography|font-brand|font-script' <<<"$nuevas")"
if [ -n "$fuentes" ]; then
  problemas+=$'Fuentes sin licencia o clases retiradas (usa font-sans / font-firma):\n'"$fuentes"$'\n\n'
fi

if [ -n "$(git status --porcelain -- apps/web)" ] && [ -x apps/web/node_modules/.bin/tsc ]; then
  version="$(cat .nvmrc 2>/dev/null || echo 24)"
  node_bin="$(ls -d "$HOME"/.nvm/versions/node/v"$version"*/bin 2>/dev/null | sort -V | tail -1)"
  if ! salida="$(cd apps/web && PATH="${node_bin:+$node_bin:}$PATH" ./node_modules/.bin/tsc --noEmit -p . 2>&1)"; then
    problemas+=$'tsc (apps/web) falló:\n'"$(tail -40 <<<"$salida")"$'\n'
  fi
fi

if [ -n "$problemas" ]; then
  jq -n --arg r "Validación del proyecto (.claude/hooks/validar.sh) encontró problemas. Corrígelos:

$problemas" '{decision: "block", reason: $r}'
fi
exit 0
