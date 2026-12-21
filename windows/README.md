# Start Page Builder 2.4.0 for Windows

Extract the downloaded build ZIP. Close the previous version before upgrading. Run StartPageBuilder-Setup-2.4.0.exe to upgrade, or extract the inner StartPageBuilder-win-x64.zip into a fresh folder and run StartPageBuilder.exe alongside the bundled DLLs. The installer and portable app are unsigned. Check the package hashes against SHA256SUMS.txt. Requirements are 64-bit Windows 10 or 11, .NET Framework 4.8 and Microsoft Edge WebView2 Runtime. If missing, install the Evergreen Runtime from https://developer.microsoft.com/microsoft-edge/webview2/.

The editor and My Start Pages now run in one window. No local web server or launcher is needed. Closing the window ends the app. Existing libraries, backups and settings are retained. The default library is Documents / Start Page Builder. Keep a backup of the complete library including hidden files.

## Import bookmarks

Choose Import bookmarks on My Start Pages, From bookmarks in New page, or Import links → Add bookmarks in the editor. The wizard has four steps:

1. Choose bookmarks. The app lists Chrome, Edge, Brave, Opera, Vivaldi and Chromium profiles with their bookmark counts, and Firefox profiles through Firefox's newest automatic bookmark backup. Choose file accepts any browser's exported bookmarks HTML file or a Firefox JSON backup.
2. Check the list. Untick folders or links. Labels come from the tidied web address or from the bookmark names. Test links checks the addresses from this PC with the Link Manager's method, and Untick broken links removes the missing ones.
3. Edit. Rename sections and links, correct addresses or remove items.
4. Import. Create a new page, add to the page open in the editor, or add to a saved page. Each folder becomes a section; a folder joins a section with the same name, and links already on the page are skipped, so importing again only adds new bookmarks. Review the result in the editor and save.

Bookmark files are opened read-only and are not uploaded. The app never changes a browser's bookmarks. Firefox's automatic backup can be up to a day old; export from Firefox for the latest bookmarks.

## Link Manager

Exclude confidential links before checking. Windows runs curl.exe directly and addresses may appear in local process logs.

Click a page title to open the saved HTML in your browser. Use Edit to make changes. Pages without saved HTML open in preview.

Click a web address in Link Manager to open it directly. Remove lets you choose which copies to remove from personal pages. Confirm the selection and use Undo corrections to restore the latest change. In the editor, use Undo before saving. Official templates stay unchanged.

Choose Link Manager on My Start Pages for the complete saved library, use Check links beneath a page name for a single page, or select More → Check links in the editor to include unsaved changes. Choose pages to limit the scope. Official resources can be inspected without changing the installed templates.

Select Check selected pages to start. Public websites receive requests from your PC. The app uses Windows curl.exe without browser login details and skips local files, IP literals, nonstandard ports, private addresses, and some sensitive URLs. Exclude confidential links before scanning. Do not check links that trigger actions. Direct public IPv4 access is required. DNS errors, access restrictions, certificate errors and timeouts need review and may reflect a network policy. A successful response does not prove the page contains what you expected.

### Deep Check

Choose Details → Deep Check for one address, or Deep Check results for all matches in the current filters. This optional check runs one link at a time. Stop keeps completed results. Scheduled and catalogue checks use the fast method.

Deep Check runs page scripts in a separate InPrivate WebView2 control without the editor bridge. It allows limited same-origin GET requests for scripts, styles and data. External scripts, frames, downloads, permissions and sign-in flows are blocked. Large, slow, non-HTML or complex sites may need manual review. Only check sites you trust. Browser requests can be visible in local process logs.

Review shows possible missing pages, login screens, access checks, homepage redirects and major changes since an earlier successful Deep Check. English error phrases are hints. Check the evidence and open the page before changing it. Titles, headings and findings are stored locally and included in reports. A fast check cannot clear a content warning. Run Deep Check again to reassess it.

Use Details to inspect destinations and check history or open a link manually. Ignore an address for the next run, 30 days, indefinitely or by hostname. Select Replace or Review move to test a proposed address and tick individual occurrences. No changes are applied without approval. Saved corrections create backups and leave published copies untouched, including for automatic publishing. Undo corrections reverses the last group during this session, skipping pages since edited. For older changes use More → Backups. Changes to the current editor are unsaved and use editor Undo.

Export results writes the filtered view to HTML, CSV or JSON. The HTML report is sortable and searchable. Reports and the local LinkManager.json cache may contain private URLs. Settings controls the timeout, one retry, inclusion of excluded links and optional daily, weekly or monthly checks while My Start Pages is open. Scheduling is off initially. There is no background service.

## Publish from My Start Pages

1. Click Publish beside your page. Check any existing paths. If a previous location ends in a name like index (1).html, choose Edit location and enter index.html if that is the intended destination. No existing files are renamed automatically.
2. To add a file location choose Add location, Browse, then choose a folder and review the filename and complete path. Save location does not write the page yet.
3. Tick the location, then choose Publish selected. Check the full path and confirm the first replacement. Later file publications reuse the exact path without another prompt unless the file was changed, removed, or the association was changed. External changes require confirmation. Unchanged output is skipped.
4. Use Undo in the location list to restore the previous contents. No previous version exists for a newly created file. Git and GitHub publication still ask before sending changes.

Save updates the local library HTML and editable settings, including excluded links. F5 previews current edits without saving. Open launches the saved file. More includes rename, settings, duplication, independent HTML and JSON exports, backups and deletion. Deleted pages can be reimported. New libraries keep metadata in .builder. Earlier portable libraries retain their existing subfolders. Documents may be redirected to OneDrive.

Local Git uses Git for Windows in Program Files, a configured identity and a trusted checkout on a named branch. Push requires origin and the remote branch to match HEAD. After a failed push inspect the local commit and sync before retrying. Direct GitHub publishing requires GitHub CLI in Program Files, gh auth login and permission to update the selected branch. Maximum direct upload size is 1 MB. Public repositories expose all published links.

## Build

Run node tools/build-library.js --check and node tools/test-workspace.js, then windows/package.ps1 on Windows with NuGet CLI and Inno Setup 6.3 or newer. Set SPB_BROWSER_TEST=1 for the disposable WebView2 integration test. Branch builds create download artifacts only. Release publication requires a manual main-branch workflow run.
