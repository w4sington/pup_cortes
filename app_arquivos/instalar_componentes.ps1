# Rodado pelo Setup do Pup Cortes (como administrador), depois de copiar os arquivos.
# Faz o mesmo que o 1_INSTALAR.bat: Python, ambiente (.venv), componentes,
# suporte a placa de video (detecta NVIDIA ou AMD), FFmpeg e o motor de IA local.
# Sai com codigo 0 se deu certo; qualquer outro numero = erro (o Setup avisa).
# Texto sem acentos de proposito: o PowerShell 5 le .ps1 sem BOM como ANSI.

param(
    [Parameter(Mandatory = $true)][string]$Pasta,
    [string]$Python = ""   # so para teste: usa este python em vez de procurar/instalar
)

$ErrorActionPreference = "Continue"   # erros conferidos um a um (pip e curl escrevem avisos no stderr)
$ProgressPreference = "SilentlyContinue"
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
$Host.UI.RawUI.WindowTitle = "Instalando o Pup Cortes - nao feche esta janela"

$log = Join-Path $env:TEMP "pup_cortes_instalacao.log"
try { Start-Transcript -Path $log -Force | Out-Null } catch {}

$PythonUrl = "https://www.python.org/ftp/python/3.12.10/python-3.12.10-amd64.exe"
$FfmpegUrl = "https://www.gyan.dev/ffmpeg/builds/ffmpeg-release-essentials.zip"

function Passo($texto) { Write-Host ""; Write-Host $texto -ForegroundColor Cyan }
function Falhar($texto) {
    Write-Host ""
    Write-Host "ERRO: $texto" -ForegroundColor Red
    Write-Host "O registro completo esta em: $log"
    try { Stop-Transcript | Out-Null } catch {}
    exit 1
}
function Baixar($url, $destino) {
    # curl.exe vem no Windows 10/11 e mostra o andamento
    & curl.exe -L --fail --retry 3 -o $destino $url
    if ($LASTEXITCODE -ne 0 -or -not (Test-Path $destino)) { Falhar "Nao consegui baixar $url (sem internet?)" }
}

Write-Host "============================================================"
Write-Host "  INSTALANDO OS COMPONENTES DO PUP CORTES"
Write-Host "  Pode demorar alguns minutos. Nao feche esta janela."
Write-Host "============================================================"

# ---- 1) Python 3.12 para todos os usuarios (Arquivos de Programas) ----
Passo "[1/6] Procurando o Python..."
$py = $null
if ($Python -and (Test-Path $Python)) { $py = $Python }
if (-not $py) { foreach ($v in "312", "311") {
    $c = Join-Path $env:ProgramFiles "Python$v\python.exe"
    if (Test-Path $c) { $py = $c; break }
} }
if (-not $py) {
    Write-Host "   Baixando o Python 3.12..."
    $inst = Join-Path $env:TEMP "python-3.12-pup.exe"
    Baixar $PythonUrl $inst
    Write-Host "   Instalando o Python 3.12..."
    $p = Start-Process -FilePath $inst -Wait -PassThru -ArgumentList `
        "/quiet", "InstallAllUsers=1", "PrependPath=0", "Include_test=0", "Include_launcher=1", "Shortcuts=0"
    Remove-Item $inst -ErrorAction SilentlyContinue
    $py = Join-Path $env:ProgramFiles "Python312\python.exe"
    if ($p.ExitCode -ne 0 -or -not (Test-Path $py)) { Falhar "A instalacao do Python falhou (codigo $($p.ExitCode))." }
}
Write-Host "   Python: $py"

# ---- 2) Ambiente do programa (.venv) ----
Passo "[2/6] Criando o ambiente do programa..."
$venv = Join-Path $Pasta ".venv"
$vpy = Join-Path $venv "Scripts\python.exe"
if (Test-Path $vpy) {
    & $vpy -c "import sys" 2>$null
    if ($LASTEXITCODE -ne 0) { Write-Host "   Ambiente antigo quebrado: recriando..."; & $py -m venv --clear $venv }
} else {
    & $py -m venv $venv
}
if (-not (Test-Path $vpy)) { Falhar "Nao consegui criar o ambiente do Python." }

# ---- 3) Componentes ----
Passo "[3/6] Instalando os componentes (a parte mais demorada)..."
& $vpy -m pip install --upgrade pip --disable-pip-version-check
& $vpy -m pip install --disable-pip-version-check -r (Join-Path $Pasta "requirements.txt")
if ($LASTEXITCODE -ne 0) { Falhar "A instalacao dos componentes deu erro." }

# ---- 4) Placa de video ----
Passo "[4/6] Detectando a placa de video..."
$placas = @()
try { $placas = @(Get-CimInstance Win32_VideoController | ForEach-Object { $_.Name }) } catch {}
if ($placas.Count) { Write-Host ("   Encontrada(s): " + ($placas -join " / ")) }
$nvidia = $placas | Where-Object { $_ -match "NVIDIA|GeForce|Quadro|RTX" }
$amd = $placas | Where-Object { $_ -match "AMD|Radeon" }
if ($nvidia) {
    Write-Host "   Placa NVIDIA: instalando o suporte CUDA para o Whisper..."
    & $vpy -m pip install --disable-pip-version-check nvidia-cublas-cu12 "nvidia-cudnn-cu12>=9,<10"
    if ($LASTEXITCODE -ne 0) { Write-Host "   Nao deu, mas tudo bem: o Whisper vai usar o processador." -ForegroundColor Yellow }
} else {
    if ($amd) {
        Write-Host "   Placa AMD: os videos vao ser gerados na placa (AMF)."
        Write-Host "   O Whisper (transcricao) so usa placa NVIDIA, entao ele vai usar o processador."
    } else {
        Write-Host "   Nenhuma placa NVIDIA ou AMD: tudo vai rodar no processador."
    }
    & $vpy -m pip uninstall -y -q nvidia-cublas-cu12 nvidia-cudnn-cu12 nvidia-cuda-nvrtc-cu12 2>$null | Out-Null
}

# ---- 5) FFmpeg (fica na pasta do programa, serve para todos os usuarios) ----
Passo "[5/6] Verificando o FFmpeg..."
$ffdir = Join-Path $Pasta "ffmpeg\bin"
if ((Test-Path (Join-Path $ffdir "ffmpeg.exe")) -and (Test-Path (Join-Path $ffdir "ffprobe.exe"))) {
    Write-Host "   FFmpeg ja esta na pasta do programa."
} else {
    Write-Host "   Baixando o FFmpeg (uns 120 MB)..."
    $zip = Join-Path $env:TEMP "ffmpeg-pup.zip"
    $tmp = Join-Path $env:TEMP "ffmpeg-pup"
    Baixar $FfmpegUrl $zip
    Write-Host "   Descompactando..."
    Remove-Item $tmp -Recurse -Force -ErrorAction SilentlyContinue
    try { Expand-Archive -Path $zip -DestinationPath $tmp -Force -ErrorAction Stop } catch { Falhar "Nao consegui descompactar o FFmpeg." }
    $bin = Get-ChildItem $tmp -Recurse -Filter ffmpeg.exe | Select-Object -First 1
    if (-not $bin) { Falhar "O arquivo do FFmpeg veio sem o ffmpeg.exe." }
    New-Item -ItemType Directory -Force $ffdir | Out-Null
    try { Copy-Item (Join-Path $bin.DirectoryName "ffmpeg.exe"), (Join-Path $bin.DirectoryName "ffprobe.exe") $ffdir -Force -ErrorAction Stop } catch { Falhar "Nao consegui copiar o FFmpeg." }
    Remove-Item $zip, $tmp -Recurse -Force -ErrorAction SilentlyContinue
    Write-Host "   FFmpeg instalado."
}

# ---- 6) Motor de IA local (llama.cpp Vulkan: AMD e NVIDIA, sem o LM Studio) ----
Passo "[6/6] Instalando o motor de IA local..."
& powershell.exe -NoProfile -ExecutionPolicy Bypass -File (Join-Path $PSScriptRoot "baixar_motor_ia.ps1") -Pasta $Pasta
if ($LASTEXITCODE -ne 0) { Write-Host "   Nao deu agora. Da para baixar depois no app: Ajustes > Modelo de IA local." -ForegroundColor Yellow }
New-Item -ItemType Directory -Force (Join-Path $Pasta "modelos") | Out-Null

# Deixa o Python pre-compilado (a pasta do programa e so leitura para o usuario)
& $vpy -m compileall -q -x "\\.venv" $Pasta 2>$null | Out-Null

Write-Host ""
Write-Host "============================================================" -ForegroundColor Green
Write-Host "  PRONTO! Componentes instalados." -ForegroundColor Green
Write-Host "============================================================" -ForegroundColor Green
try { Stop-Transcript | Out-Null } catch {}
exit 0
