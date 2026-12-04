# Baixa o motor de IA local (llama-server do llama.cpp, versao Vulkan) para a
# pasta motor_ia do programa. Vulkan funciona com placa AMD e NVIDIA, sem o LM Studio.
# Usado pelo Setup, pelo 1_INSTALAR.bat e pelo app (Ajustes > Modelo de IA local).
# Sai com 0 se deu certo.
# Texto sem acentos de proposito: o PowerShell 5 le .ps1 sem BOM como ANSI.

param([Parameter(Mandatory = $true)][string]$Pasta)

$ProgressPreference = "SilentlyContinue"
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12

$destino = Join-Path $Pasta "motor_ia"
$zip = Join-Path $env:TEMP "llama-vulkan-pup.zip"
$tmp = Join-Path $env:TEMP "llama-vulkan-pup"

Write-Host "   Procurando a versao mais nova do motor de IA (llama.cpp Vulkan)..."
try {
    $releases = Invoke-RestMethod -Uri "https://api.github.com/repos/ggml-org/llama.cpp/releases?per_page=15" `
        -Headers @{ "User-Agent" = "pup-cortes-instalador" } -ErrorAction Stop
} catch {
    Write-Host "   Nao consegui falar com o GitHub (sem internet?)." -ForegroundColor Red
    exit 1
}
$arquivo = $null
foreach ($r in $releases) {
    $arquivo = $r.assets | Where-Object { $_.name -like "llama-*-bin-win-vulkan-x64.zip" } | Select-Object -First 1
    if ($arquivo) { $versao = $r.tag_name; break }
}
if (-not $arquivo) { Write-Host "   Nao achei o motor Vulkan para Windows." -ForegroundColor Red; exit 1 }

$atual = Join-Path $destino "versao.txt"
if ((Test-Path (Join-Path $destino "llama-server.exe")) -and (Test-Path $atual) -and
    ((Get-Content $atual -Raw).Trim() -eq $versao)) {
    Write-Host "   O motor de IA ja esta na versao mais nova ($versao)."
    exit 0
}

# Com um modelo carregado, o motor esta aberto e o Windows nao deixa trocar: fica o atual
$aberto = Get-Process llama-server -ErrorAction SilentlyContinue |
    Where-Object { $_.Path -and $_.Path.StartsWith($destino, [StringComparison]::OrdinalIgnoreCase) }
if ($aberto -and (Test-Path (Join-Path $destino "llama-server.exe"))) {
    Write-Host "   O motor de IA esta em uso (modelo carregado): fica a versao atual."
    Write-Host "   Para atualizar depois: app > Ajustes > Atualizar o motor de IA."
    exit 0
}

Write-Host "   Baixando o motor de IA $versao (uns $([int]($arquivo.size / 1MB)) MB)..."
& curl.exe -L --fail --retry 3 -o $zip $arquivo.browser_download_url
if ($LASTEXITCODE -ne 0 -or -not (Test-Path $zip)) { Write-Host "   O download falhou." -ForegroundColor Red; exit 1 }

Remove-Item $tmp -Recurse -Force -ErrorAction SilentlyContinue
try { Expand-Archive -Path $zip -DestinationPath $tmp -Force -ErrorAction Stop }
catch { Write-Host "   Nao consegui descompactar o motor de IA." -ForegroundColor Red; exit 1 }
$exe = Get-ChildItem $tmp -Recurse -Filter llama-server.exe | Select-Object -First 1
if (-not $exe) { Write-Host "   O arquivo veio sem o llama-server.exe." -ForegroundColor Red; exit 1 }

# Troca a versao antiga (o motor precisa estar desligado: o app desliga antes de atualizar)
New-Item -ItemType Directory -Force $destino | Out-Null
Get-ChildItem $destino -Force | Remove-Item -Recurse -Force -ErrorAction SilentlyContinue
try { Copy-Item (Join-Path $exe.DirectoryName "*") $destino -Recurse -Force -ErrorAction Stop }
catch { Write-Host "   Nao consegui copiar o motor (ele esta aberto?)." -ForegroundColor Red; exit 1 }
Set-Content -Path $atual -Value $versao -Encoding ASCII
Remove-Item $zip, $tmp -Recurse -Force -ErrorAction SilentlyContinue
Write-Host "   Motor de IA $versao instalado."
exit 0
