# Mudanza del worker de la PC de Eric al servidor Vultr (se corre UNA vez, en la PC donde hoy corre el worker).
# Copia por ssh (nada pasa por GitHub ni por el chat):
#   - worker/.env                         → /srv/elemental/secrets/content-manager.env (permisos 600)
#   - google-*.json, tiktok-token.json    → worker/ en el servidor (permisos 600)
#   - .claude/ de la raíz del repo        → skill content-manager y subagentes
#   - datos de content-manager/           → proyectos/, brutos/, recursos/, branding/, tendencias/, *.md, motion/public…
# Antes detiene el worker de la PC y quita su arranque automático, para que no queden dos workers.
#
# Uso (PowerShell, desde content-manager\worker):
#   powershell -ExecutionPolicy Bypass -File vultr\mudar-desde-pc.ps1 -Servidor deploy@100.97.136.15 -Llave C:\ruta\a\llave
param(
  [string]$Servidor = "elemental-deploy",
  [string]$Llave = ""
)
$ErrorActionPreference = "Stop"
$worker = Split-Path -Parent $PSScriptRoot          # content-manager\worker
$cm = Split-Path -Parent $worker                     # content-manager
$raizRepo = Split-Path -Parent $cm                   # raíz del repo (donde vive .claude\ con la skill content-manager)
$destino = "/srv/elemental/data/content-manager/raiz"
$sshArgs = @("-o", "BatchMode=yes")
if ($Llave) { $sshArgs += @("-i", $Llave, "-o", "IdentitiesOnly=yes") }

function Invoke-Remoto([string]$cmd) { & ssh @sshArgs $Servidor $cmd; if ($LASTEXITCODE) { throw "Falló en el servidor: $cmd" } }

if (-not (Test-Path (Join-Path $worker ".env"))) { throw "No encuentro $worker\.env" }
if (-not (Test-Path (Join-Path $raizRepo ".claude\skills\content-manager\SKILL.md"))) {
  Write-Warning "No encuentro $raizRepo\.claude\skills\content-manager\SKILL.md: revisa dónde vive la skill content-manager."
}
$envTexto = Get-Content (Join-Path $worker ".env") -Raw
if ($envTexto -notmatch "(?m)^\s*(CLAUDE_CODE_OAUTH_TOKEN|ANTHROPIC_API_KEY)=\S") {
  Write-Warning "worker\.env no trae CLAUDE_CODE_OAUTH_TOKEN ni ANTHROPIC_API_KEY. Saca uno con 'claude setup-token' y agrégalo antes de seguir."
  if ((Read-Host "¿Seguir de todos modos? (s/N)") -ne "s") { exit 1 }
}

Write-Host "1/5 Deteniendo el worker de esta PC y quitando su arranque automático"
Push-Location $worker
npm run detener | Out-Null
npm run arranque:quitar | Out-Null
Pop-Location

Write-Host "2/5 Preparando carpetas en el servidor"
Invoke-Remoto "mkdir -p $destino/content-manager/worker /srv/elemental/infra/content-manager && chmod 750 /srv/elemental/data/content-manager"

Write-Host "3/5 Secretos (.env y tokens)"
& scp @sshArgs (Join-Path $worker ".env") "${Servidor}:/srv/elemental/secrets/content-manager.env"
if ($LASTEXITCODE) { throw "No se pudo copiar el .env" }
$tokens = Get-ChildItem $worker -File | Where-Object { $_.Name -match '^(google-.*|tiktok-token)\.json$' }
foreach ($t in $tokens) { & scp @sshArgs $t.FullName "${Servidor}:$destino/content-manager/worker/$($t.Name)"; if ($LASTEXITCODE) { throw "No se pudo copiar $($t.Name)" } }
Invoke-Remoto "chmod 600 /srv/elemental/secrets/content-manager.env $destino/content-manager/worker/*.json 2>/dev/null; true"

Write-Host "4/5 Skill content-manager y subagentes (.claude de la raíz)"
& tar -C $raizRepo -cf - .claude | & ssh @sshArgs $Servidor "tar -xf - -C $destino"
if ($LASTEXITCODE) { throw "No se pudo copiar .claude" }

Write-Host "5/5 Datos de content-manager (puede tardar: incluye videos de brutos/ y recursos/)"
$excluir = @("--exclude=node_modules", "--exclude=.git", "--exclude=.whisper", "--exclude=worker/.env", "--exclude=worker/logs",
  "--exclude=worker/*.json", "--exclude=motion/out", "--exclude=*.subiendo")
& tar -C $raizRepo @excluir -cf - (Split-Path -Leaf $cm) | & ssh @sshArgs $Servidor "tar -xf - -C $destino && [ -d $destino/$(Split-Path -Leaf $cm) ] && [ '$(Split-Path -Leaf $cm)' != content-manager ] && cp -a $destino/$(Split-Path -Leaf $cm)/. $destino/content-manager/ && rm -rf $destino/$(Split-Path -Leaf $cm); true"
if ($LASTEXITCODE) { throw "No se pudieron copiar los datos" }

Write-Host ""
Write-Host "Listo. Siguiente paso (desde la PC con acceso al servidor): sh worker/vultr/subir-codigo.sh"
Write-Host "Para volver a la PC: en el servidor 'docker compose -p content-manager -f /srv/elemental/infra/content-manager/compose.yml down' y aquí 'npm run arranque:instalar'."
