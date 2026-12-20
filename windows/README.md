# Start Page Builder for Windows

Extract the entire ZIP and run StartPageBuilder.exe on 64-bit Windows 10 or 11 with .NET Framework 4.8 and Edge. This is a portable, unsigned build. Verify the published ZIP checksum before opening. No administrator privileges or account are needed for ordinary file copies.

Keep the launcher running. It serves the bundled editor on a random IPv4 loopback port until you close the launcher. Use My menus → Save current, then Deploy → Add destination. Select an HTML filename in a local, synced, USB or mapped network folder. Adding a destination only records it. Tick one or more destinations and deploy. Check each confirmation. Undo restores the last backed-up contents. New files have no previous version. File replacement requires a filesystem supporting Windows ReplaceFile.

Under Documents / Start Page Builder, Projects holds editable JSON, My Library holds personal items, Library holds the installed catalogue, and Deployment contains private destinations and per-project logs. Backups are content-addressed copies. Back up this whole folder and keep it private. Documents may be redirected to OneDrive. Use Save project before closing or switching. Browser drafts are specific to the current session. Save a copy starts with no destinations.

Library → Check for updates downloads the official JSON catalogue over HTTPS. Review link changes before applying them. Old HTML exports have no tracking IDs. Imported pages remain editable. Keep the project for future tracked changes. No automatic uploads or background deployment.

Local Git requires Git for Windows in Program Files. Use a trusted checkout on a named branch. Set your Git identity first. Push requires origin and the remote branch to match local HEAD. If a push fails after commit, inspect the local commit and sync manually before retrying. Direct GitHub publishing requires GitHub CLI in Program Files, authenticated with gh auth login, and permission to update the chosen branch. This uses the GitHub Contents API and supports HTML up to 1 MB. Do not put secrets in menus. Publishing to a public repo exposes the exported links.

Developers can run node tools/build-library.js then windows/build.ps1 from PowerShell. Set SPB_GIT_TEST=1 to include isolated Git tests. No signing certificate is bundled.
