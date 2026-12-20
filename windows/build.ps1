$ErrorActionPreference = 'Stop'
Set-Location (Split-Path $PSScriptRoot)
Add-Type -AssemblyName System.IO.Compression.FileSystem
$build = Join-Path $PWD 'build'
New-Item -ItemType Directory -Force -Path $build | Out-Null
if (Test-Path "$build\site.zip") { Remove-Item -LiteralPath "$build\site.zip" }
$zip = [IO.Compression.ZipFile]::Open("$build\site.zip",[IO.Compression.ZipArchiveMode]::Create)
try {
  foreach ($path in @('builder.html','library.json','assets/site.css','assets/start-page-renderer.js','assets/builder-editor.js','assets/workspace.js','assets/desktop.js','assets/desktop.css','assets/workspace.css')) {
    [IO.Compression.ZipFileExtensions]::CreateEntryFromFile($zip, "$PWD\docs\$path",$path) | Out-Null
  }
} finally { $zip.Dispose() }
$compiler = "$env:WINDIR\Microsoft.NET\Framework64\v4.0.30319\csc.exe"
& $compiler /nologo /target:winexe /platform:x64 /optimize+ /out:build\StartPageBuilder.exe /resource:build\site.zip,site.zip /r:System.IO.Compression.dll /r:System.Web.Extensions.dll /r:System.Windows.Forms.dll /r:System.Drawing.dll windows\StartPage.cs windows\Pages.cs
if ($LASTEXITCODE) { throw 'Compilation failed' }
$test = Start-Process -FilePath "$build\StartPageBuilder.exe" -ArgumentList '--test' -Wait -PassThru -WindowStyle Hidden
if ($test.ExitCode) { throw 'Self-test failed' }
Compress-Archive -Path "$build\StartPageBuilder.exe","$PWD\windows\README.md" -DestinationPath "$build\StartPageBuilder-win-x64.zip" -Force
Get-FileHash "$build\StartPageBuilder-win-x64.zip"

if ($env:SPB_BROWSER_TEST -eq '1') {
  & $compiler /nologo /target:exe /define:UI_TEST /platform:x64 /out:build\UiTest.exe /resource:build\site.zip,site.zip /r:System.IO.Compression.dll /r:System.Web.Extensions.dll /r:System.Windows.Forms.dll /r:System.Drawing.dll windows\StartPage.cs windows\Pages.cs
  if ($LASTEXITCODE) { throw 'Test application compilation failed' }
  node tools/test-windows.cjs
  if ($LASTEXITCODE) { throw 'Browser workflow failed' }
}
