# Imagen del worker del Content Manager para el servidor Vultr (ELEmental).
# Solo trae el sistema (Node, ffmpeg, Chrome para Remotion, Python, compilador para whisper.cpp y Claude Code).
# El código y los datos NO van en la imagen: viven en /srv/elemental/data/content-manager/raiz y se montan en /cm.
FROM node:22-bookworm-slim

ENV DEBIAN_FRONTEND=noninteractive TZ=America/Mexico_City LANG=C.UTF-8

RUN apt-get update && apt-get install -y --no-install-recommends \
      ca-certificates curl git tzdata \
      ffmpeg fonts-dejavu-core fonts-noto-color-emoji \
      python3 python3-pip python3-numpy python-is-python3 \
      build-essential cmake \
      libnss3 libdbus-1-3 libatk1.0-0 libgbm-dev libasound2 libxrandr2 libxkbcommon-dev libxfixes3 \
      libxcomposite1 libxdamage1 libatk-bridge2.0-0 libpango-1.0-0 libcairo2 libcups2 \
    && pip3 install --no-cache-dir --break-system-packages yt-dlp \
    && rm -rf /var/lib/apt/lists/*

RUN npm install -g @anthropic-ai/claude-code && npm cache clean --force

COPY entrypoint.sh /usr/local/bin/cm-entrypoint
RUN chmod 755 /usr/local/bin/cm-entrypoint

# Usuario sin privilegios (uid 1000 = node). Claude Code guarda su configuración en /home/node/.claude (volumen).
USER node
WORKDIR /cm/content-manager/worker
ENTRYPOINT ["/usr/local/bin/cm-entrypoint"]
