@echo off
chcp 65001 >nul
title Instalador - Cortes Automaticos
cd /d "%~dp0"

echo ============================================================
echo   INSTALANDO O GERADOR DE CORTES AUTOMATICOS
echo ============================================================
echo.

rem ---- Procura o Python (de preferencia 3.12) ----
set "PY="
py -3.12 --version >nul 2>&1 && set "PY=py -3.12"
if not defined PY (
    py -3.11 --version >nul 2>&1 && set "PY=py -3.11"
)
if not defined PY (
    py -3 --version >nul 2>&1 && set "PY=py -3"
)
if not defined PY (
    python --version >nul 2>&1 && set "PY=python"
)

if not defined PY (
    echo Python nao encontrado. Instalando o Python 3.12...
    winget install -e --id Python.Python.3.12 --accept-source-agreements --accept-package-agreements
    echo.
    echo ------------------------------------------------------------
    echo  Python instalado. FECHE esta janela e abra o
    echo  1_INSTALAR.bat de novo para continuar.
    echo ------------------------------------------------------------
    pause
    exit /b 0
)
echo Python encontrado: %PY%
echo.

echo [1/5] Criando o ambiente do programa...
if not exist ".venv\Scripts\python.exe" %PY% -m venv .venv
if not exist ".venv\Scripts\python.exe" goto erro
set "VPY=.venv\Scripts\python.exe"

echo.
echo [2/5] Instalando os componentes (pode demorar alguns minutos)...
"%VPY%" -m pip install --upgrade pip
"%VPY%" -m pip install -r requirements.txt
if errorlevel 1 goto erro

echo.
echo [3/5] Detectando a placa de video...
set "PLACAS="
for /f "usebackq delims=" %%P in (`powershell -NoProfile -Command "(Get-CimInstance Win32_VideoController).Name -join ' / '"`) do set "PLACAS=%%P"
if defined PLACAS (echo    Placa^(s^) encontrada^(s^): %PLACAS%) else (echo    Nao consegui ler o nome da placa de video.)

echo %PLACAS% | findstr /i "NVIDIA GeForce Quadro RTX" >nul
if not errorlevel 1 goto placa_nvidia
echo %PLACAS% | findstr /i "AMD Radeon" >nul
if not errorlevel 1 goto placa_amd
goto placa_outra

:placa_nvidia
echo    Placa NVIDIA: instalando o suporte CUDA para o Whisper...
"%VPY%" -m pip install nvidia-cublas-cu12 "nvidia-cudnn-cu12>=9,<10"
if errorlevel 1 echo    Nao deu, mas tudo bem: o Whisper vai usar o processador.
goto placa_fim

:placa_amd
echo    Placa AMD: os videos vao ser gerados na placa ^(AMF^).
echo    O Whisper ^(transcricao^) so usa placa NVIDIA, entao ele vai usar o processador.
echo    Removendo o suporte NVIDIA, se tiver sido instalado antes ^(nao serve para AMD^)...
"%VPY%" -m pip uninstall -y -q nvidia-cublas-cu12 nvidia-cudnn-cu12 nvidia-cuda-nvrtc-cu12 >nul 2>&1
goto placa_fim

:placa_outra
echo    Nenhuma placa NVIDIA ou AMD encontrada: tudo vai rodar no processador.

:placa_fim

echo.
echo [4/5] Verificando o FFmpeg...
where ffmpeg >nul 2>&1
if errorlevel 1 (
    if exist "ffmpeg\bin\ffmpeg.exe" (
        echo    FFmpeg encontrado na pasta do programa.
    ) else (
        echo    Instalando o FFmpeg...
        winget install -e --id Gyan.FFmpeg --accept-source-agreements --accept-package-agreements
    )
) else (
    echo    FFmpeg ja esta instalado.
)

echo.
echo [5/5] Instalando o motor de IA local (llama.cpp Vulkan, sem o LM Studio)...
powershell -NoProfile -ExecutionPolicy Bypass -File "app_arquivos\baixar_motor_ia.ps1" -Pasta "%CD%"
if errorlevel 1 echo    Nao deu agora. Da para baixar depois no app: Ajustes ^> Modelo de IA local.
if not exist "modelos" mkdir modelos

if not exist "entrada" mkdir entrada
if not exist "saida" mkdir saida
if not exist "configuracoes.ini" copy /y "configuracoes.exemplo.ini" "configuracoes.ini" >nul

echo.
echo ============================================================
echo   PRONTO! Instalacao concluida.
echo   Agora coloque os videos na pasta "entrada" e abra o
echo   2_GERAR_CORTES.bat  (ou arraste o video em cima dele).
echo ============================================================
pause
exit /b 0

:erro
echo.
echo ============================================================
echo   Deu erro na instalacao. Tire um print desta janela
echo   e mande para o Claude que ele te ajuda.
echo ============================================================
pause
exit /b 1
