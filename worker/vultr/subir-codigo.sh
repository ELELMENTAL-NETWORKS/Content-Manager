#!/bin/sh
# Sube el código del worker (lo que está en el último commit) al servidor Vultr y lo reinicia.
# Uso, desde la raíz del repo Content-Manager (Git Bash):   sh worker/vultr/subir-codigo.sh [host-ssh]
# host-ssh por defecto: elemental-deploy (ver ~/.ssh/config; el servidor se alcanza por Tailscale).
# Solo viaja código (worker/, motion/, scripts/, .claude/): nunca .env, tokens ni videos.
set -eu
HOST=${1:-elemental-deploy}
SHA=$(git rev-parse --short=7 HEAD)
[ -z "$(git status --porcelain -- worker motion scripts .claude)" ] || echo "Aviso: hay cambios sin commit en worker/motion/scripts/.claude: no se suben" >&2
git archive --format=tar.gz HEAD worker motion scripts .claude | ssh "$HOST" /srv/elemental/infra/content-manager/desplegar.sh "$SHA"
