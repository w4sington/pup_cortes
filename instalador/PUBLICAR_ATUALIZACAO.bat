@echo off
chcp 65001 >nul
title Publicar a atualizacao do Pup Cortes
cd /d "%~dp0"

rem Publica o Setup_PupCortes.exe (o publico, nunca o da Loja) como Release no GitHub.
rem Os apps instalados pelo Setup veem o Release e mostram "Atualizacao disponivel".
rem Antes: GERAR_INSTALADOR.bat e o codigo enviado para o GitHub (git push).
rem Precisa do GitHub CLI logado uma vez:  gh auth login

where gh >nul 2>&1
if errorlevel 1 (
    echo Falta o GitHub CLI. Instale com:  winget install GitHub.cli
    echo e depois faca o login uma vez:    gh auth login
    pause
    exit /b 1
)
if not exist "Output\Setup_PupCortes.exe" goto falta
if not exist "Output\versao.txt" goto falta
set /p VERSAO=<"Output\versao.txt"

git -C .. fetch -q origin
for /f %%n in ('git -C .. rev-list --count origin/main..HEAD') do set "FALTA_ENVIAR=%%n"
if not "%FALTA_ENVIAR%"=="0" (
    echo Tem %FALTA_ENVIAR% commit^(s^) que ainda nao foram para o GitHub. Rode  git push  antes.
    pause
    exit /b 1
)

rem Novidades: os commits desde o ultimo Release (ou os 10 ultimos, no primeiro)
set "ULTIMA="
for /f %%t in ('gh release view --json tagName --jq .tagName 2^>nul') do set "ULTIMA=%%t"
if defined ULTIMA (
    git -C .. log --no-merges --format="- %%s" %ULTIMA%..origin/main > "Output\novidades.md"
) else (
    git -C .. log --no-merges --format="- %%s" -10 origin/main > "Output\novidades.md"
)

echo Publicando a versao %VERSAO%...
type "Output\novidades.md"
echo.
gh release create "v%VERSAO%" "Output\Setup_PupCortes.exe" --target main --title "pup_cortes %VERSAO%" --notes-file "Output\novidades.md"
if errorlevel 1 (
    echo.
    echo Deu erro ao publicar. Tire um print desta janela.
    pause
    exit /b 1
)
echo.
echo ============================================================
echo   PRONTO! Os apps instalados vao avisar da atualizacao.
echo ============================================================
pause
exit /b 0

:falta
echo Gere o instalador antes: GERAR_INSTALADOR.bat
pause
exit /b 1
