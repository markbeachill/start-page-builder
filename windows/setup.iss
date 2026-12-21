[Setup]
AppId={{0A747933-721E-488A-A61A-11B557A3D118}
AppName=Start Page Builder
AppVersion=2.3.0
AppPublisher=Start Page Builder
AppPublisherURL=https://github.com/markbeachill/start-page-builder
DefaultDirName={localappdata}\Programs\Start Page Builder
PrivilegesRequired=lowest
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible
DisableProgramGroupPage=yes
DisableDirPage=no
OutputDir=..\build
OutputBaseFilename=StartPageBuilder-Setup-2.3.0
SetupIconFile=app.ico
UninstallDisplayIcon={app}\StartPageBuilder.exe
Compression=lzma2
SolidCompression=yes
WizardStyle=modern
MinVersion=10.0
[Tasks]
Name: "desktopicon"; Description: "Create a desktop shortcut"; Flags: unchecked
[Files]
Source: "..\build\portable\StartPageBuilder.exe"; DestDir: "{app}"; Flags: ignoreversion
Source: "..\build\portable\*.dll"; DestDir: "{app}"; Flags: ignoreversion
Source: "..\build\portable\WebView2-LICENSE.txt"; DestDir: "{app}"; Flags: ignoreversion
Source: "README.md"; DestDir: "{app}"; Flags: ignoreversion
[Icons]
Name: "{autoprograms}\Start Page Builder"; Filename: "{app}\StartPageBuilder.exe"
Name: "{autodesktop}\Start Page Builder"; Filename: "{app}\StartPageBuilder.exe"; Tasks: desktopicon
[Run]
Filename: "{app}\StartPageBuilder.exe"; Description: "Open Start Page Builder"; Flags: nowait postinstall skipifsilent
