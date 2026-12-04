@echo off
chcp 65001 >nul
title Gerar o instalador do Pup Cortes
cd /d "%~dp0"

set "ISCC=%LOCALAPPDATA%\Programs\Inno Setup 6\ISCC.exe"
if not exist "%ISCC%" set "ISCC=%ProgramFiles(x86)%\Inno Setup 6\ISCC.exe"
if not exist "%ISCC%" set "ISCC=%ProgramFiles%\Inno Setup 6\ISCC.exe"
if not exist "%ISCC%" (
    echo Inno Setup nao encontrado. Instale com:
    echo   winget install -e --id JRSoftware.InnoSetup
    pause
    exit /b 1
)

echo [1/3] Gerando o pup_cortes.exe...
call "..\app_arquivos\criar_exe.bat" || goto erro
cd /d "%~dp0"

echo.
echo [2/3] Gerando o Setup_PupCortes.exe (versao normal)...
"%ISCC%" /Q pup_cortes.iss || goto erro

echo.
echo [3/3] Gerando o Setup_PupCortes_Loja.exe (com o WhatsApp/site da loja)...
if exist "..\vigia_bandeja.pyw" (
    "%ISCC%" /Q /DLoja pup_cortes.iss || goto erro
) else (
    echo    Pulado: os arquivos da loja nao estao nesta pasta.
)

echo.
echo ============================================================
echo   PRONTO! Os instaladores estao em instalador\Output
echo ============================================================
explorer "%~dp0Output"
pause
exit /b 0

:erro
echo.
echo Deu erro ao gerar o instalador.
pause
exit /b 1
