# Start Page Builder 2.1.0 for Windows

Extract the downloaded build ZIP. Close both windows of the old 2.0 app, including its launcher. Run StartPageBuilder-Setup-2.1.0.exe to upgrade, or extract the inner StartPageBuilder-win-x64.zip into a fresh folder and run StartPageBuilder.exe alongside the bundled DLLs. The installer and portable app are unsigned. Check the package hashes against SHA256SUMS.txt. Requirements are 64-bit Windows 10 or 11, .NET Framework 4.8 and Microsoft Edge WebView2 Runtime. If missing, install the Evergreen Runtime from https://developer.microsoft.com/microsoft-edge/webview2/.

The editor and My Start Pages now run in one window. No local web server or launcher is needed. Closing the window ends the app. Existing libraries, backups and settings are retained. The default library is Documents / Start Page Builder. Keep a backup of the complete library including hidden files.

## Publish from My Start Pages

1. Click Publish beside your page. Check any existing paths. If a previous location ends in a name like index (1).html, choose Edit location and enter index.html if that is the intended destination. No existing files are renamed automatically.
2. To add a file location choose Add location, Browse, then choose a folder and review the filename and complete path. Save location does not write the page yet.
3. Tick the location, then choose Publish selected. Check the full path and confirm the first replacement. Later file publications reuse the exact path without another prompt unless the file was changed, removed, or the association was changed. External changes require confirmation. Unchanged output is skipped.
4. Use Undo in the location list to restore the previous contents. No previous version exists for a newly created file. Git and GitHub publication still ask before sending changes.

Save updates the local library HTML and editable settings, including excluded links. F5 previews current edits without saving. Open launches the saved file. More includes rename, settings, duplication, independent HTML and JSON exports, backups and deletion. Deleted pages can be reimported. New libraries keep metadata in .builder. Earlier portable libraries retain their existing subfolders. Documents may be redirected to OneDrive.

Local Git uses Git for Windows in Program Files, a configured identity and a trusted checkout on a named branch. Push requires origin and the remote branch to match HEAD. After a failed push inspect the local commit and sync before retrying. Direct GitHub publishing requires GitHub CLI in Program Files, gh auth login and permission to update the selected branch. Maximum direct upload size is 1 MB. Public repositories expose all published links.

## Build

Run node tools/build-library.js --check and node tools/test-workspace.js, then windows/package.ps1 on Windows with NuGet CLI and Inno Setup 6.3 or newer. Set SPB_BROWSER_TEST=1 for the disposable WebView2 integration test. Branch builds create download artifacts only. Release publication requires a manual main-branch workflow run.
