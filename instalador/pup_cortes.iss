; Instalador do Pup Cortes (Inno Setup 6).
;
; Gerar: instalador\GERAR_INSTALADOR.bat
;   - Setup_PupCortes.exe       versao normal (a do GitHub)
;   - Setup_PupCortes_Loja.exe  + integracao com o site/WhatsApp da loja (arquivos particulares)
;
; O que ele faz:
;   - copia o programa para C:\Program Files\Pup Cortes;
;   - roda o app_arquivos\instalar_componentes.ps1 (Python, .venv, componentes,
;     placa de video NVIDIA/AMD, FFmpeg e o motor de IA local llama.cpp Vulkan);
;   - os modelos de IA (.gguf) ficam em C:\Program Files\Pup Cortes\modelos (sem o LM Studio);
;   - o configuracoes.ini fica junto do programa, liberado para gravacao;
;   - videos, cortes e logs ficam em Documentos\Pup Cortes (o arquivo instalado.txt
;     avisa o cortes.py disso).

; A versao (ex.: 2026.12.04.1530) vem do GERAR_INSTALADOR.bat; o app compara ela com o
; ultimo Release do GitHub (tag v<versao>) para avisar que tem atualizacao.
#ifndef Versao
  #define Versao GetDateTimeString('yyyy.mm.dd.hhnn', '', '')
#endif
#define Nome "Pup Cortes"
#define Src ".."

[Setup]
AppId={{C1FE27AA-9923-4763-8463-0CC2F239F516}
AppName={#Nome}
AppVersion={#Versao}
AppVerName={#Nome} {#Versao}
AppPublisher=Next Level PC
DefaultDirName={autopf}\{#Nome}
DefaultGroupName={#Nome}
DisableProgramGroupPage=yes
PrivilegesRequired=admin
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible
MinVersion=10.0
WizardStyle=modern
SetupIconFile={#Src}\app_arquivos\icone.ico
UninstallDisplayIcon={app}\pup_cortes.exe
UninstallDisplayName={#Nome}
Compression=lzma2/max
SolidCompression=yes
OutputDir=Output
#ifdef Loja
OutputBaseFilename=Setup_PupCortes_Loja
#else
OutputBaseFilename=Setup_PupCortes
#endif
UsedUserAreasWarning=no
CloseApplications=yes

[Languages]
Name: "ptbr"; MessagesFile: "compiler:Languages\BrazilianPortuguese.isl"

[Tasks]
Name: "desktopicon"; Description: "Criar atalho na área de trabalho"; GroupDescription: "Atalhos:"
#ifdef Loja
Name: "vigia"; Description: "Abrir o vigia do WhatsApp junto com o Windows"; GroupDescription: "WhatsApp da loja:"
#endif

[Dirs]
; O .venv fica liberado para o programa se atualizar sozinho (botão de atualizar o baixador de vídeos)
Name: "{app}\.venv"; Permissions: users-modify
; Motor de IA (o app atualiza sozinho) e modelos .gguf (o usuario poe os arquivos aqui)
Name: "{app}\motor_ia"; Permissions: users-modify
Name: "{app}\modelos"; Permissions: users-modify; Flags: uninsneveruninstall
Name: "{userdocs}\{#Nome}\entrada"; Flags: uninsneveruninstall
Name: "{userdocs}\{#Nome}\saida"; Flags: uninsneveruninstall

[Files]
Source: "{#Src}\app_cortes.pyw"; DestDir: "{app}"; Flags: ignoreversion
Source: "{#Src}\app_web.py"; DestDir: "{app}"; Flags: ignoreversion
; A janela nova (HTML), aberta pelo app_web.py
Source: "{#Src}\interface\*"; DestDir: "{app}\interface"; Flags: ignoreversion recursesubdirs
Source: "{#Src}\cortes.py"; DestDir: "{app}"; Flags: ignoreversion
Source: "{#Src}\controle.py"; DestDir: "{app}"; Flags: ignoreversion
Source: "{#Src}\formatar.py"; DestDir: "{app}"; Flags: ignoreversion
Source: "{#Src}\gameplay.py"; DestDir: "{app}"; Flags: ignoreversion
Source: "{#Src}\requirements.txt"; DestDir: "{app}"; Flags: ignoreversion
Source: "{#Src}\pup_cortes.exe"; DestDir: "{app}"; Flags: ignoreversion
Source: "{#Src}\2_GERAR_CORTES.bat"; DestDir: "{app}"; Flags: ignoreversion
Source: "{#Src}\3_GERAR_CAPAS.bat"; DestDir: "{app}"; Flags: ignoreversion
Source: "{#Src}\LEIA-ME.txt"; DestDir: "{app}"; Flags: ignoreversion
Source: "{#Src}\configuracoes.exemplo.ini"; DestDir: "{app}"; Flags: ignoreversion
; As configurações ficam junto do programa. Numa reinstalação/atualização elas são mantidas.
Source: "{#Src}\configuracoes.exemplo.ini"; DestDir: "{app}"; DestName: "configuracoes.ini"; Flags: onlyifdoesntexist; Permissions: users-modify
Source: "instalado.txt"; DestDir: "{app}"; Flags: ignoreversion
Source: "LEIA-ME_MODELOS.txt"; DestDir: "{app}\modelos"; Flags: ignoreversion
Source: "{#Src}\app_arquivos\*"; DestDir: "{app}\app_arquivos"; Excludes: "criar_exe.bat,*.cs,__pycache__"; Flags: ignoreversion recursesubdirs
#ifdef Loja
Source: "{#Src}\whatsapp_cortes.py"; DestDir: "{app}"; Flags: ignoreversion
Source: "{#Src}\vigia_whatsapp.py"; DestDir: "{app}"; Flags: ignoreversion
Source: "{#Src}\vigia_bandeja.pyw"; DestDir: "{app}"; Flags: ignoreversion
Source: "{#Src}\redes.py"; DestDir: "{app}"; Flags: ignoreversion
Source: "{#Src}\LEIA-ME_SITE.txt"; DestDir: "{app}"; Flags: ignoreversion
#endif

[Icons]
Name: "{autoprograms}\{#Nome}"; Filename: "{app}\pup_cortes.exe"; WorkingDir: "{app}"
Name: "{autoprograms}\{#Nome} - pasta dos vídeos"; Filename: "{userdocs}\{#Nome}"
Name: "{autoprograms}\{#Nome} - pasta dos modelos de IA"; Filename: "{app}\modelos"
Name: "{autodesktop}\{#Nome}"; Filename: "{app}\pup_cortes.exe"; WorkingDir: "{app}"; Tasks: desktopicon
#ifdef Loja
Name: "{autoprograms}\{#Nome} - ligar o vigia do WhatsApp"; Filename: "{app}\.venv\Scripts\pythonw.exe"; Parameters: """{app}\vigia_bandeja.pyw"""; WorkingDir: "{app}"; IconFilename: "{app}\app_arquivos\icone.ico"
Name: "{userstartup}\Vigia dos Cortes"; Filename: "{app}\.venv\Scripts\pythonw.exe"; Parameters: """{app}\vigia_bandeja.pyw"""; WorkingDir: "{app}"; IconFilename: "{app}\app_arquivos\icone.ico"; Tasks: vigia
#endif

[Run]
Filename: "{app}\pup_cortes.exe"; Description: "Abrir o {#Nome} agora"; Flags: nowait postinstall skipifsilent runasoriginaluser

[UninstallRun]
; Fecha o app e o vigia (rodam no pythonw do .venv) antes de apagar os arquivos
Filename: "powershell.exe"; Parameters: "-NoProfile -Command ""Get-Process pythonw,python -ErrorAction SilentlyContinue | Where-Object {{ $_.Path -like '{app}\*' } | Stop-Process -Force"""; Flags: runhidden; RunOnceId: "FecharApp"

[UninstallDelete]
Type: filesandordirs; Name: "{app}\.venv"
Type: filesandordirs; Name: "{app}\ffmpeg"
Type: filesandordirs; Name: "{app}\motor_ia"
Type: filesandordirs; Name: "{app}\__pycache__"
Type: filesandordirs; Name: "{app}\app_arquivos"
Type: files; Name: "{app}\configuracoes.ini"
Type: files; Name: "{app}\versao.txt"
Type: dirifempty; Name: "{app}"

[Messages]
ptbr.FinishedLabel=O {#Nome} foi instalado.%n%nColoque os vídeos em Documentos\{#Nome}\entrada (tem um atalho no Menu Iniciar) ou escolha o vídeo dentro do app.

[Code]
function InstalarComponentes(): Boolean;
var
  Codigo: Integer;
  Params: String;
begin
  Params := '-NoProfile -ExecutionPolicy Bypass -File "' +
            ExpandConstant('{app}\app_arquivos\instalar_componentes.ps1') +
            '" -Pasta "' + ExpandConstant('{app}') + '"';
  Result := Exec('powershell.exe', Params, '', SW_SHOW, ewWaitUntilTerminated, Codigo) and (Codigo = 0);
end;

procedure CurStepChanged(CurStep: TSetupStep);
begin
  if CurStep = ssPostInstall then
  begin
    SaveStringToFile(ExpandConstant('{app}\versao.txt'), '{#Versao}', False);
    WizardForm.StatusLabel.Caption := 'Instalando os componentes (Python, IA e FFmpeg). Acompanhe na janela preta...';
    while not InstalarComponentes() do
    begin
      if MsgBox('Deu erro ao instalar os componentes do programa.' + #13#10 +
                'Confira a internet e tente de novo.' + #13#10#13#10 +
                'O registro do erro fica em: ' + GetTempDir() + 'pup_cortes_instalacao.log' + #13#10#13#10 +
                'Tentar de novo?', mbError, MB_YESNO) = IDNO then
      begin
        MsgBox('O programa foi copiado, mas ainda não funciona.' + #13#10 +
               'Rode o instalador de novo quando tiver internet.', mbInformation, MB_OK);
        Break;
      end;
    end;
  end;
end;
