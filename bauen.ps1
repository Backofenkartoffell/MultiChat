# Baut dist\MultiChat-Setup.exe. Braucht: python -m pip install pyinstaller pywebview
$ErrorActionPreference = 'Stop'
Set-Location $PSScriptRoot
$python = if ($env:MC_PYTHON) { $env:MC_PYTHON } else { 'python' }
& $python -m PyInstaller --noconfirm --log-level WARN --onefile --windowed --name MultiChat-Setup `
  --icon "$PSScriptRoot\icon.ico" --add-data "$PSScriptRoot\web;web" `
  --workpath build --specpath build --distpath dist server.py
if ($LASTEXITCODE) { throw 'Bauen fehlgeschlagen' }
Get-FileHash dist\MultiChat-Setup.exe
