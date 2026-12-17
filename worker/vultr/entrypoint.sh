#!/bin/sh
# Arranque del worker dentro del contenedor.
#  1. Instala las dependencias de worker/ y motion/ si cambió su package-lock.json (quedan en el volumen de datos).
#  2. Descarga el Chrome de Remotion la primera vez.
#  3. Arranca el worker (docker lo reinicia si se cae).
set -eu
umask 002   # archivos editables por el grupo deploy (los despliegues los actualizan)
CM=/cm/content-manager

# Las variables llegan por env_file de compose (/srv/elemental/secrets/content-manager.env), no por worker/.env.
[ -n "${SUPABASE_URL:-}" ] || { echo "Faltan las variables (env_file /srv/elemental/secrets/content-manager.env)" >&2; exit 1; }
[ -d /cm/.claude ] || echo "Aviso: no existe /cm/.claude (skill content-manager y subagentes): los agentes no tendrán sus instrucciones" >&2
if [ -z "${CLAUDE_CODE_OAUTH_TOKEN:-}${ANTHROPIC_API_KEY:-}" ] && [ ! -f "$HOME/.claude/.credentials.json" ]; then
  echo "Aviso: Claude Code sin sesión (CLAUDE_CODE_OAUTH_TOKEN o ANTHROPIC_API_KEY en el .env): los trabajos con agentes fallarán" >&2
fi

deps() {  # $1 = carpeta con package-lock.json
  marca="$1/node_modules/.lock-hash"
  hash=$(sha256sum "$1/package-lock.json" | cut -d' ' -f1)
  if [ ! -f "$marca" ] || [ "$(cat "$marca")" != "$hash" ]; then
    echo "Instalando dependencias en $1"
    (cd "$1" && npm ci --no-audit --no-fund --loglevel=error) && echo "$hash" > "$marca"
  fi
}
deps "$CM/worker"
deps "$CM/motion"
(cd "$CM/motion" && npx --no-install remotion browser ensure >/dev/null 2>&1) || echo "Aviso: no se pudo preparar el Chrome de Remotion" >&2

mkdir -p "$CM/worker/logs" "$CM/worker/respaldos" "$CM/brutos" "$CM/proyectos"
cd "$CM/worker"
exec node index.mjs
