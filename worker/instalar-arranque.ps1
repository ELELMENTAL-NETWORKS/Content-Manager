# Instala (o quita) el arranque automatico del worker al iniciar sesion en Windows.
# No necesita modo administrador: pone un acceso en la carpeta Inicio del usuario.
#   Instalar:  powershell -ExecutionPolicy Bypass -File instalar-arranque.ps1
#   Quitar:    powershell -ExecutionPolicy Bypass -File instalar-arranque.ps1 -Quitar
#   Detener ahora (sin quitar el arranque): powershell -ExecutionPolicy Bypass -File instalar-arranque.ps1 -Detener
param([switch]$Quitar, [switch]$Detener)

$aqui = Split-Path -Parent $MyInvocation.MyCommand.Path
$inicio = [Environment]::GetFolderPath("Startup")
$vbs = Join-Path $inicio "Content Manager Worker.vbs"

function Stop-Worker {
  # El lanzador (powershell con arrancar.ps1) y el node del worker (index.mjs de esta carpeta).
  Get-CimInstance Win32_Process | Where-Object {
    ($_.Name -eq "powershell.exe" -and $_.CommandLine -like "*arrancar.ps1*") -or
    ($_.Name -eq "node.exe" -and $_.CommandLine -like "*index.mjs*" -and $_.CommandLine -like "*env-file*")
  } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue; "Detenido: $($_.Name) $($_.ProcessId)" }
}

if ($Detener) { Stop-Worker; exit 0 }

if ($Quitar) {
  Stop-Worker
  Remove-Item -Force $vbs -ErrorAction SilentlyContinue
  "Arranque automatico quitado."
  exit 0
}

# El .vbs lanza PowerShell sin ventana (0 = oculta, False = no esperar).
$script = Join-Path $aqui "arrancar.ps1"
$contenido = @"
Set sh = CreateObject("WScript.Shell")
sh.Run "powershell.exe -NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File ""$script""", 0, False
"@
Set-Content -Path $vbs -Value $contenido -Encoding ASCII
"Instalado: $vbs"
"El worker arrancara solo cada vez que inicies sesion. Log: $(Join-Path $aqui 'logs\worker.log')"
