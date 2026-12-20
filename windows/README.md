# Start Page Builder 2.0 for Windows

Install the per-user Setup package or extract the portable ZIP. The app needs 64-bit Windows 10 or 11, .NET Framework 4.8 and a modern browser. Edge is recommended. The binaries are unsigned. Verify against SHA256SUMS.txt from the same GitHub release.

## Start with your library

Your library is a folder of start pages. It defaults to Documents / Start Page Builder. Change library remembers another trusted folder. Keep the launcher running while you edit. Close it when finished to stop the local service and clean up temporary previews.

Choose New page to start with a template, a blank page or a copy. Import page accepts previous HTML exports and JSON files. Existing portable-preview projects appear automatically when you open their original library. Save each once to generate its library HTML. Other HTML in the folder is listed separately for import as a copy.

Use Edit for sections and links. Expand Appearance to adjust title, columns and colours. Resources are reusable templates, sections, links and colour palettes. Check for new resources on the opening screen. Review tracked link changes inside Resources. Old exports without tracking remain editable.

Save writes a standalone HTML file plus editable data including excluded links. F5 previews current edits without saving. Open launches the saved file. More on a page includes rename, settings, duplicate, HTML and JSON export, previous versions and delete. Review a backup in the editor and save to restore it. Deleted files move into Deleted pages and can be reimported. Published copies are unaffected.

New libraries keep metadata in a hidden .builder folder. Existing portable libraries keep their original subfolders. Back up the entire library, including hidden files, and keep it private. Documents may be redirected to OneDrive. Uninstalling leaves library files in place.

## Publishing

Choose Publish beside a saved page to add a local file, a synced folder, USB, network or repository location. Choose a location outside the library folder. Save & publish sends to enabled locations. Automatic publishing is off by default and can be enabled per page. Review each file confirmation. Undo restores the last backed-up destination content. A new file has no earlier version.

Local Git uses Git for Windows in Program Files, a configured identity and a trusted checkout on a named branch. Push requires origin and the remote branch to match HEAD. After a failed push inspect the local commit and sync before retrying. Direct GitHub publishing requires GitHub CLI in Program Files, gh auth login and permission to update the selected branch. Maximum direct upload size is 1 MB. Public repositories expose all published links.

## Building

Run node tools/build-library.js, node tools/test-workspace.js and windows/package.ps1 in PowerShell with Inno Setup 6.3 or later. The Windows workflow builds and tests both packages and publishes the versioned release from main. For another release update the version in setup.iss, the release job and the website. Existing releases are never overwritten.
