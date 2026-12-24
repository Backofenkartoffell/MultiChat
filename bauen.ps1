# Baut dist\MultiChat-Setup.exe. Braucht: python -m pip install pyinstaller pywebview
$ErrorActionPreference = 'Stop'
Set-Location $PSScriptRoot
$python = if ($env:MC_PYTHON) { $env:MC_PYTHON } else { 'python' }
# Das OBS-Plugin kommt fertig gebaut aus dem Repo MultiChat-OBS, das daneben liegen muss.
if (Test-Path ..\MultiChat-OBS\dist\multichat-obs.dll) {
  New-Item -ItemType Directory -Force obs | Out-Null
  Copy-Item ..\MultiChat-OBS\dist\* obs\
}
if (-not (Test-Path obs\multichat-obs.dll)) { throw 'obs\multichat-obs.dll fehlt: erst MultiChat-OBS bauen' }
& $python -m PyInstaller --noconfirm --log-level WARN --onefile --windowed --name MultiChat-Setup `
  --icon "$PSScriptRoot\icon.ico" --add-data "$PSScriptRoot\web;web" --add-data "$PSScriptRoot\obs;obs" `
  --workpath build --specpath build --distpath dist server.py
if ($LASTEXITCODE) { throw 'Bauen fehlgeschlagen' }
# Dieselbe EXE unter anderem Namen installiert nur das OBS-Plugin und was es braucht.
Copy-Item dist\MultiChat-Setup.exe dist\MultiChat-OBS-Setup.exe
Get-FileHash dist\MultiChat-Setup.exe
