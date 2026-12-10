# Lanzador del worker del Content Manager (Capital Morgan).
# Lo arranca el acceso de la carpeta Inicio de Windows (ver instalar-arranque.ps1).
# - Mantiene el worker vivo: si se cae, lo vuelve a levantar (espera 10 s, hasta 60 s si falla seguido).
# - Guarda lo que antes salia en la terminal en logs\worker.log (rota a worker.log.1 al pasar 5 MB).
# - Solo una copia a la vez. Si ya hay un worker manual con npm start, espera a que se cierre.

$ErrorActionPreference = "Continue"
$aqui = Split-Path -Parent $MyInvocation.MyCommand.Path
Set-Location $aqui

$mutex = New-Object System.Threading.Mutex($false, "Local\ContentManagerWorker")
if (-not $mutex.WaitOne(0)) { exit 0 }  # ya hay un lanzador corriendo

$logs = Join-Path $aqui "logs"
New-Item -ItemType Directory -Force $logs | Out-Null
$log = Join-Path $logs "worker.log"
$node = (Get-Command node -ErrorAction SilentlyContinue).Source
if (-not $node) { $node = "C:\Program Files\nodejs\node.exe" }

function Write-Linea($texto) {
  $linea = "{0} [lanzador] {1}" -f (Get-Date -Format "yyyy-MM-dd HH:mm:ss"), $texto
  [System.IO.File]::AppendAllText($log, $linea + [Environment]::NewLine, [System.Text.Encoding]::UTF8)
}

$espera = 10
while ($true) {
  if ((Test-Path $log) -and ((Get-Item $log).Length -gt 5MB)) {
    Move-Item -Force $log "$log.1"
  }
  Write-Linea "arrancando worker"
  $inicio = Get-Date
  # cmd hace la redireccion para que el log quede en UTF-8 tal cual lo escribe node.
  & cmd.exe /c "`"$node`" --env-file=.env index.mjs >> `"$log`" 2>&1"
  $codigo = $LASTEXITCODE
  # Si duro mas de 5 min, fue una caida aislada: reinicia rapido. Si no, espera cada vez mas (max 60 s).
  if (((Get-Date) - $inicio).TotalMinutes -gt 5) { $espera = 10 } else { $espera = [Math]::Min($espera * 2, 60) }
  Write-Linea "el worker se detuvo (codigo $codigo); reinicio en $espera s"
  Start-Sleep -Seconds $espera
}
