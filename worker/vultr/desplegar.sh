#!/bin/sh
# Despliegue del worker del Content Manager en el servidor (usuario deploy). Recibe el CÓDIGO por la entrada estándar
# (tar.gz de worker/, motion/, scripts/ y .claude/ del repo) y lo extrae sobre la carpeta de datos SIN tocar los datos
# (proyectos/, brutos/, recursos/, branding/, TABLERO.md…, que escriben los agentes). Desde la PC:
#   sh worker/vultr/subir-codigo.sh            (arma el tar con git archive y llama a este script por ssh)
# GitHub Actions (.github/workflows/ci.yml) lo llama con una llave propia que en authorized_keys tiene
# command="/srv/elemental/infra/content-manager/desplegar.sh": la orden llega en SSH_ORIGINAL_COMMAND
# («desplegar <commit>») y esa llave no puede hacer nada más.
# Pasos: un despliegue a la vez (flock) → extrae el código → reconstruye la imagen solo si cambió el Dockerfile o el
# entrypoint → espera a que no haya trabajos en curso (hasta ESPERA_MIN) → reinicia el contenedor.
set -eu
umask 002   # el código queda editable por el grupo deploy (el contenedor corre con ese grupo)
INFRA=/srv/elemental/infra/content-manager
RAIZ=/srv/elemental/data/content-manager/raiz
CM=$RAIZ/content-manager
CONTENEDOR=content-manager-worker-1
ESPERA_MIN=${ESPERA_MIN:-30}
LOG=/srv/elemental/logs/despliegues.log

log() { echo "$(date -Iseconds) [content-manager] $*" | tee -a "$LOG" >&2; }

# La orden: argumento (a mano) o SSH_ORIGINAL_COMMAND (llave de GitHub, con command= forzado).
ORDEN=${SSH_ORIGINAL_COMMAND:-${1:+desplegar $1}}
case "$ORDEN" in
  "desplegar "*) SHA=${ORDEN#desplegar } ;;
  *) echo "Uso: desplegar <commit>" >&2; exit 64 ;;
esac
echo "$SHA" | grep -Eq '^[0-9a-f]{7,40}$' || { echo "Commit inválido" >&2; exit 64; }
SHA=$(echo "$SHA" | cut -c1-7)

exec 9>"$INFRA/.desplegar.lock"
flock -w 1800 9 || { log "otro despliegue sigue en curso: se cancela $SHA"; exit 75; }

if [ "$(cat "$INFRA/.desplegado" 2>/dev/null)" = "$SHA" ] && docker ps -q -f name="^$CONTENEDOR$" | grep -q .; then
  log "$SHA ya está en producción: nada que hacer"; cat >/dev/null; exit 0
fi

TMP=$(mktemp -d /tmp/cm-desplegar.XXXXXX)
trap 'rm -rf "$TMP"' EXIT
head -c $((100 * 1024 * 1024)) > "$TMP/codigo.tar.gz"
[ -s "$TMP/codigo.tar.gz" ] || { log "no llegó el código de $SHA"; exit 65; }
mkdir -p "$TMP/x" && tar -xzf "$TMP/codigo.tar.gz" -C "$TMP/x"
[ -f "$TMP/x/worker/index.mjs" ] && [ -f "$TMP/x/worker/vultr/Dockerfile" ] || { log "el tar de $SHA no trae worker/"; exit 65; }

# Espera a que el worker no tenga trabajos en curso (un render a medias se perdería; el worker los reencola al
# arrancar, pero se repetiría todo el trabajo). Lo ve en su log: «▶» abre un trabajo, «✔»/«✖» lo cierra.
if docker ps -q -f name="^$CONTENEDOR$" | grep -q .; then
  fin=$(( $(date +%s) + ESPERA_MIN * 60 ))
  while :; do
    abiertos=$(docker logs --since 72h "$CONTENEDOR" 2>&1 | awk '/▶/{n++} /✔|✖/{n--} /Worker en http/{n=0} END{print n+0}')
    [ "$abiertos" -le 0 ] && break
    if [ "$(date +%s)" -ge "$fin" ]; then log "hay $abiertos trabajo(s) en curso tras $ESPERA_MIN min: no se despliega $SHA"; exit 75; fi
    sleep 30
  done
fi

cambio_imagen=0
for f in Dockerfile entrypoint.sh; do
  cmp -s "$TMP/x/worker/vultr/$f" "$INFRA/$f" 2>/dev/null || cambio_imagen=1
done
cmp -s "$TMP/x/worker/vultr/compose.yml" "$INFRA/compose.yml" 2>/dev/null || cp "$TMP/x/worker/vultr/compose.yml" "$INFRA/compose.yml"

# Código: worker/, motion/, scripts/ y .claude/ del repo. Se reemplaza lo que trae el tar; nada de datos se borra.
mkdir -p "$CM"
rsync -rl --checksum --omit-dir-times --no-perms --exclude node_modules --exclude .env --exclude logs/ --exclude respaldos/ --exclude 'google-*.json' \
  --exclude 'tiktok-token.json' --exclude 'public/proyectos/' "$TMP/x/" "$CM/"

if [ "$cambio_imagen" = 1 ] || ! docker image inspect content-manager-worker:latest >/dev/null 2>&1; then
  log "construyendo la imagen ($SHA)"
  cp "$TMP/x/worker/vultr/Dockerfile" "$TMP/x/worker/vultr/entrypoint.sh" "$INFRA/"
  docker build -q -t content-manager-worker:latest "$INFRA" >/dev/null
  docker builder prune -af >/dev/null 2>&1 || true
fi

cd "$INFRA"
docker compose -p content-manager -f compose.yml up -d --force-recreate worker >/dev/null 2>&1
# La primera vez instala dependencias (npm ci de motion/ tarda varios minutos): espera hasta 15 min.
inicio=$(date +%s)
until docker logs --since "$(date -u -d "@$inicio" +%Y-%m-%dT%H:%M:%SZ)" "$CONTENEDOR" 2>&1 | grep -q "Worker en http"; do
  [ $(( $(date +%s) - inicio )) -ge 900 ] && break
  sleep 10
done
if docker logs --since "$(date -u -d "@$inicio" +%Y-%m-%dT%H:%M:%SZ)" "$CONTENEDOR" 2>&1 | grep -q "Worker en http"; then
  echo "$SHA" > "$INFRA/.desplegado"
  log "$SHA en producción; disco libre: $(df -Pm / | awk 'NR==2 {print $4}') MB"
else
  log "$SHA arrancó pero no veo «Worker en http» en 15 min; revisar: docker logs $CONTENEDOR"
  docker logs --tail 30 "$CONTENEDOR" 2>&1 | tail -15 >&2 || true
  exit 1
fi
