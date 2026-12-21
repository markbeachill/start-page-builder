const {
  allowedColours,
  DEFAULT_COLUMNS,
  escapeHtml,
  cleanColour,
  cleanColourStyle,
  cleanShowTitle,
  cleanColumnCount,
  cleanSectionColumn,
  assignMissingSectionColumns,
  normaliseSectionOrder,
  ensureHtmlFilename,
  defaultProject,
  buildClassicMenuCss,
  renderClassicMenuBody,
  attachClassicMenuBehaviour,
  exportClassicStandaloneHtml,
  normaliseFriendlyProject,
  internalStateToProject,
  projectToInternalState,
  searchEngines,
  legacySearchEngines,
  MAX_SEARCH_ENGINES,
  searchEngineById,
  cleanSearchUrl,
  cleanSearchEngine,
  cleanSearch,
  searchEngineKey,
  isGoogleSearch
} = window.StartPageRenderer;
const STORAGE_KEY = "personalStartPageCreatorStage1";
const SEARCH_STORAGE_KEY = "spb-search-v1";

/*
  Search engine choices
  ---------------------
  Each page lists the engines its search box offers (project.search). The user
  also keeps their own engines and a default for new pages: in this browser's
  storage on the website, and in the app's preferences on Windows.
*/
let searchPrefs = {custom:[], default:null};
function setSearchPrefs(value){
  const custom = [];
  (value?.custom || []).forEach(ref => {
    const e = cleanSearchEngine(ref);
    if(e && typeof e === "object" && !custom.some(c => c.url === e.url)) custom.push(e);
  });
  searchPrefs = {custom, default:cleanSearch(value?.default)};
}
function loadStoredSearchPrefs(){
  try{ setSearchPrefs(JSON.parse(localStorage.getItem(SEARCH_STORAGE_KEY) || "null")); }catch(err){ setSearchPrefs(null); }
}
async function storeSearchPrefs(){
  if(Workspace.desktop) await Workspace.preferences({search:searchPrefs});
  else localStorage.setItem(SEARCH_STORAGE_KEY, JSON.stringify(searchPrefs));
}
function browserDefaultSearch(){
  const lang = typeof navigator !== "undefined" ? String(navigator.language || "").toLowerCase() : "";
  return {engines:[lang === "en-gb" ? "google-uk" : "google-com", "wikipedia"]};
}
// The search a new page starts with: the user's default, else the template's own,
// else Google for the browser's country. Google always follows the template's
// country, so UK templates get google.co.uk and US templates google.com.
function newPageSearch(template){
  const own = cleanSearch(template?.search);
  const base = searchPrefs.default || own || browserDefaultSearch();
  const ownGoogle = own?.engines.find(isGoogleSearch);
  return cleanSearch(base.engines.map(e => ownGoogle && isGoogleSearch(e) ? ownGoogle : e));
}
function newPageFromTemplate(template){
  const p = normaliseFriendlyProject(structuredClone(template));
  const search = newPageSearch(template);
  if(search) p.search = search;
  return p;
}
function engineName(ref){
  const e = typeof ref === "string" ? searchEngineById(ref) : ref;
  return e ? (e.label || e.name) : "";
}
function describeSearch(search){
  return (cleanSearch(search)?.engines || legacySearchEngines).map(engineName).join(", ");
}
function pageSearchEngines(){ return (cleanSearch(project.search) || {engines:legacySearchEngines}).engines.slice(); }
function knownSearchEngines(){
  const list = searchEngines.map(e => e.id);
  searchPrefs.custom.forEach(e => list.push(e));
  pageSearchEngines().forEach(e => { if(typeof e === "object" && !list.some(x => searchEngineKey(x) === searchEngineKey(e))) list.push(e); });
  return list;
}
function setPageSearch(engines, message){
  project.search = cleanSearch(engines) || {engines:[engines[0] || "google-com"]};
  if(message) setStatus(message);
  renderSearchSettings();
  schedulePreviewRender();
}
function renderSearchSettings(){
  const select = document.getElementById("searchEngineInput");
  const choices = document.getElementById("searchChoices");
  const help = document.getElementById("searchHelp");
  if(!select || !choices) return;
  const page = pageSearchEngines();
  const mainKey = searchEngineKey(page[0]);
  const known = knownSearchEngines();
  select.innerHTML = known.map(e => {
    const key = searchEngineKey(e);
    return `<option value="${escapeHtml(key)}"${key === mainKey ? " selected" : ""}>${escapeHtml(engineName(e))}${typeof e === "object" ? " (yours)" : ""}</option>`;
  }).join("");
  select.value = mainKey;
  const full = page.length >= MAX_SEARCH_ENGINES;
  choices.innerHTML = `<span class="search-choices-label">Also offer beside the box:</span>` + known
    .filter(e => searchEngineKey(e) !== mainKey)
    .map(e => {
      const key = searchEngineKey(e);
      const on = page.some(x => searchEngineKey(x) === key);
      const mine = typeof e === "object";
      return `<label class="search-choice"><input type="checkbox" data-search-key="${escapeHtml(key)}"${on ? " checked" : ""}${full && !on ? " disabled" : ""}> ${escapeHtml(e.name || searchEngineById(e).label)}${mine ? ` <button type="button" class="search-remove" data-remove-search="${escapeHtml(key)}" title="Remove ${escapeHtml(e.name)} from your search engines" aria-label="Remove ${escapeHtml(e.name)}">×</button>` : ""}</label>`;
    }).join("");
  if(help){
    const def = searchPrefs.default ? describeSearch(searchPrefs.default) : describeSearch(browserDefaultSearch()) + " (built-in)";
    help.textContent = `New pages start with: ${def}. Google follows the template's country: google.co.uk for UK templates, google.com for US ones. Up to ${MAX_SEARCH_ENGINES} engines per page.`;
  }
}
function findKnownEngine(key){ return knownSearchEngines().find(e => searchEngineKey(e) === key) || null; }
function onSearchEngineChange(event){
  const main = findKnownEngine(event.target.value);
  if(!main) return;
  const rest = pageSearchEngines().filter(e => searchEngineKey(e) !== searchEngineKey(main));
  setPageSearch([main, ...rest], `Search box now uses ${engineName(main)} first.`);
}
function onSearchChoiceInput(event){
  const key = event.target?.getAttribute?.("data-search-key");
  if(!key) return;
  const engine = findKnownEngine(key);
  if(!engine) return;
  let page = pageSearchEngines();
  if(event.target.checked){ if(!page.some(e => searchEngineKey(e) === key)) page.push(engine); }
  else page = page.filter(e => searchEngineKey(e) !== key);
  setPageSearch(page, event.target.checked ? `Added ${engine.name || engineName(engine)} to the search box.` : `Removed ${engine.name || engineName(engine)} from the search box.`);
}
async function onSearchChoiceClick(event){
  const key = event.target?.getAttribute?.("data-remove-search");
  if(!key) return;
  event.preventDefault();
  const engine = findKnownEngine(key);
  if(!engine || !confirm(`Remove ${engine.name} from your search engines and this page?`)) return;
  searchPrefs.custom = searchPrefs.custom.filter(e => searchEngineKey(e) !== key);
  if(searchPrefs.default) searchPrefs.default = cleanSearch(searchPrefs.default.engines.filter(e => searchEngineKey(e) !== key));
  try{ await storeSearchPrefs(); }catch(err){ setStatus("Could not save your search engines: " + err.message); }
  const page = pageSearchEngines().filter(e => searchEngineKey(e) !== key);
  setPageSearch(page.length ? page : ["google-com"], `Removed ${engine.name}.`);
}
async function addSearchEngine(){
  const name = (prompt("Name of the search engine, as it should appear beside the search box (for example Kagi)") || "").trim();
  if(!name) return;
  let url = (prompt("Search address. Search the site for TEST, copy the address from the address bar and paste it here. TEST (or %s) marks where the search words go.") || "").trim();
  if(!url) return;
  if(!url.includes("%s")) url = url.replace(/TEST/, "%s");
  url = cleanSearchUrl(url);
  if(!url){ alert("That address can't be used. It must start with https:// and contain TEST or %s where the search words go."); return; }
  const engine = {name:name.slice(0, 40), url};
  if(!searchPrefs.custom.some(e => e.url === url)) searchPrefs.custom.push(engine);
  try{ await storeSearchPrefs(); }catch(err){ setStatus("Could not save your search engines: " + err.message); }
  const page = pageSearchEngines();
  if(page.some(e => searchEngineKey(e) === searchEngineKey(engine))){ setPageSearch(page, `${engine.name} is already on this page.`); return; }
  if(page.length >= MAX_SEARCH_ENGINES){ setPageSearch(page, `Saved ${engine.name} to your search engines. This page already offers ${MAX_SEARCH_ENGINES}, so untick one to add it.`); return; }
  setPageSearch([...page, engine], `Added ${engine.name}. It is saved for your other pages too.`);
}
async function saveSearchDefault(){
  searchPrefs.default = cleanSearch(pageSearchEngines());
  try{ await storeSearchPrefs(); setStatus(`New pages will start with ${describeSearch(searchPrefs.default)}.`); }
  catch(err){ setStatus("Could not save the default: " + err.message); }
  renderSearchSettings();
}

/*
  Builder UI state
  ----------------
  Rendering and project conversion live in assets/start-page-renderer.js.
*/
let editorCollapsed = false;
function applyEditorCollapseState(){
  const container = document.getElementById("sectionList");
  if(!container) return;
  container.classList.toggle("editor-collapsed", editorCollapsed);
  const expandButton = document.getElementById("expandEditorBtn");
  const collapseButton = document.getElementById("collapseEditorBtn");
  if(expandButton) expandButton.disabled = !editorCollapsed;
  if(collapseButton) collapseButton.disabled = editorCollapsed || !project.sections.length;
}
function setEditorCollapsed(collapsed){
  editorCollapsed = Boolean(collapsed);
  applyEditorCollapseState();
  setStatus(editorCollapsed ? "Editor sections collapsed. Section controls remain visible for easier reordering." : "Editor sections expanded.");
}
function setProjectColumnCount(value){
  const next = cleanColumnCount(value);
  project.columns = next;
  (project.sections || []).forEach(section => {
    const current = Number.parseInt(section.column, 10);
    section.column = current >= 1 ? Math.min(current, next) : null;
  });
  normaliseSectionOrder(project);
}
function findSectionIndexInColumn(sectionIndex, direction){
  const section = project.sections[sectionIndex];
  if(!section) return -1;
  const column = cleanSectionColumn(section.column, project.columns);
  if(!column) return -1;
  if(direction < 0){
    for(let i = sectionIndex - 1; i >= 0; i--){
      if(cleanSectionColumn(project.sections[i]?.column, project.columns) === column) return i;
    }
  }else{
    for(let i = sectionIndex + 1; i < project.sections.length; i++){
      if(cleanSectionColumn(project.sections[i]?.column, project.columns) === column) return i;
    }
  }
  return -1;
}
function moveSectionWithinColumn(sectionIndex, direction){
  const targetIndex = findSectionIndexInColumn(sectionIndex, direction);
  if(targetIndex === -1) return false;
  [project.sections[sectionIndex], project.sections[targetIndex]] = [project.sections[targetIndex], project.sections[sectionIndex]];
  return true;
}
function moveSectionSideways(sectionIndex, direction){
  const section = project.sections[sectionIndex];
  if(!section) return false;
  const columnCount = cleanColumnCount(project.columns);
  const current = cleanSectionColumn(section.column, columnCount) || 1;
  const next = current + direction;
  if(next < 1 || next > columnCount) return false;

  // Move left/right changes the column and places the section at the bottom
  // of the destination column. The user can then use ↑/↓ for fine ordering.
  const [moved] = project.sections.splice(sectionIndex, 1);
  moved.column = next;
  let insertIndex = -1;
  project.sections.forEach((candidate, i) => {
    if(cleanSectionColumn(candidate.column, columnCount) === next) insertIndex = i + 1;
  });
  if(insertIndex === -1){
    insertIndex = project.sections.findIndex(candidate => (cleanSectionColumn(candidate.column, columnCount) || columnCount) > next);
    if(insertIndex === -1) insertIndex = project.sections.length;
  }
  project.sections.splice(insertIndex, 0, moved);
  return true;
}
function deriveHtmlFilenameFromFile(name){
  const base = String(name || "start-page.html").split(/[\\/]/).pop().trim() || "start-page.html";
  return ensureHtmlFilename(base.replace(/\.(json|md|markdown|csv|txt)$/i, ".html"));
}
function isGenericFilename(name){
  const cleaned = ensureHtmlFilename(name || "start-page.html").toLowerCase();
  return !cleaned || cleaned === "start-page.html" || cleaned === "personal-start-page.html";
}
/* Project data and conversion */
let project = defaultProject();
let renderQueued = false;
let renderQueuedMode = "all";
function getCurrentState(){ return projectToInternalState(project); }
function downloadBlob(content, filename, type){
  if(Workspace.desktop)return Workspace.exportFile(content,filename).catch(e=>alert(e.message));
  const blob = new Blob([content], {type});
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.download = filename;
  document.body.appendChild(a); a.click(); a.remove(); URL.revokeObjectURL(url);
}
function setStatus(message){ document.getElementById("status").textContent = message; }
function hasBrowserSave(){
  try{ return !!localStorage.getItem(STORAGE_KEY); }
  catch(err){ return false; }
}
function updateRestoreButton(){
  const btn = document.getElementById("restoreSavedBtn");
  if(btn) btn.hidden = !hasBrowserSave();
}
function saveToBrowser(){
  if(Workspace.desktop){Workspace.track();return}
  try{ localStorage.setItem(STORAGE_KEY, JSON.stringify(project)); updateRestoreButton(); }
  catch(err){ console.warn("Could not save locally", err); }
}
function loadFromBrowser(){
  try{
    const raw = localStorage.getItem(STORAGE_KEY);
    if(!raw) return null;
    return normaliseFriendlyProject(JSON.parse(raw));
  }catch(err){ console.warn("Could not load local save", err); return null; }
}
function colourOptions(selected){
  return allowedColours.map(c => `<option value="${c}" ${c === selected ? "selected" : ""}>${c}</option>`).join("");
}
function scheduleRender(save=true, mode="all"){
  normaliseSectionOrder(project);
  if(save) saveToBrowser();
  // If any queued update needs a full editor rebuild, keep the queued mode as "all".
  // Otherwise preview-only updates must not rebuild the editor, because that destroys
  // the focused input while the user is typing.
  if(mode === "all") renderQueuedMode = "all";
  else if(!renderQueued) renderQueuedMode = "preview";
  if(renderQueued) return;
  renderQueued = true;
  requestAnimationFrame(() => {
    const modeToRun = renderQueuedMode;
    renderQueued = false;
    renderQueuedMode = "all";
    if(modeToRun === "preview") renderPreview();
    else renderAll();
  });
}
function schedulePreviewRender(save=true){ scheduleRender(save, "preview"); }
function bindInput(id, key){
  const el = document.getElementById(id);
  el.value = project[key] || "";
  el.addEventListener("input", () => { project[key] = key === "filename" ? ensureHtmlFilename(el.value) : el.value; schedulePreviewRender(); });
}
function renderSettings(){
  document.getElementById("titleInput").value = project.title || "";
  document.getElementById("filenameInput").value = project.filename || "start-page.html";
  document.getElementById("descriptionInput").value = project.description || "";
  document.getElementById("columnsInput").value = String(cleanColumnCount(project.columns));
  document.getElementById("coloursInput").value = cleanColourStyle(project.colours || "primary");
  document.getElementById("showTitleInput").checked = cleanShowTitle(project.showTitle);
  renderSearchSettings();
  document.getElementById("templateDescription").innerHTML = "Tick <strong>Use</strong> to include a section in your preview and exported start page. Sections are grouped by column in the editor. Use <strong>←</strong>/<strong>→</strong> to move sections between columns and <strong>↑</strong>/<strong>↓</strong> to reorder within the current column. Drag link handles to reorder links or move them between expanded sections.";
}
function renderEditor(){
  const container = document.getElementById("sectionList");
  if(!project.sections.length){
    container.innerHTML = `<div class="section-card"><div class="links"><div class="empty-links">No sections yet. Use “Add section” to start.</div></div></div>`;
    applyEditorCollapseState();
    return;
  }
  normaliseSectionOrder(project);
  const columnCount = cleanColumnCount(project.columns);
  const sectionCardHtml = (section, si) => {
    const included = section.included !== false;
    const linkCount = (section.links || []).length;
    const linkLabel = linkCount === 1 ? "1 link" : `${linkCount} links`;
    const sectionColumn = cleanSectionColumn(section.column, project.columns) || 1;
    const canMoveUp = findSectionIndexInColumn(si, -1) !== -1;
    const canMoveDown = findSectionIndexInColumn(si, 1) !== -1;
    const canMoveLeft = sectionColumn > 1;
    const canMoveRight = sectionColumn < columnCount;
    const linkRows = (section.links || []).map((link, li) => `
      <div class="link-row" data-section-index="${si}" data-link-index="${li}">
        <span class="drag-handle" draggable="true" title="Drag to reorder this link" aria-label="Drag to reorder this link">↕</span>
        <input type="text" value="${escapeHtml(link.label || "")}" data-action="link-label" aria-label="Link label">
        <input type="url" value="${escapeHtml(link.url || "")}" data-action="link-url" aria-label="Link URL">
        <select data-action="link-colour" aria-label="Link colour">${colourOptions(cleanColour(link.colour || section.colour))}</select>
        <div class="link-actions">
          <button type="button" class="mini secondary" data-action="move-link-up" ${li === 0 ? "disabled" : ""}>↑</button>
          <button type="button" class="mini secondary" data-action="move-link-down" ${li === (section.links || []).length - 1 ? "disabled" : ""}>↓</button>
          <button type="button" class="mini danger" data-action="delete-link">Remove</button>
        </div>
      </div>
    `).join("") || `<div class="empty-links">No links in this section yet.</div>`;
    return `
      <article class="section-card ${included ? "" : "excluded"}" data-section-index="${si}">
        <div class="section-head">
          <span class="section-drag-handle" draggable="true" title="Drag to reorder this section within column ${sectionColumn}" aria-label="Drag to reorder this section within column ${sectionColumn}">☰</span>
          <label class="toggle-line"><input type="checkbox" data-action="toggle-section" ${included ? "checked" : ""}> Use</label>
          <div class="section-title">
            <input type="text" value="${escapeHtml(section.name || "")}" data-action="section-name" aria-label="Section name">
            <select data-action="section-colour" aria-label="Section colour">${colourOptions(cleanColour(section.colour || "blue"))}</select>
          </div>
          <span class="section-count">${escapeHtml(linkLabel)} · Col ${sectionColumn}</span>
          <div class="section-controls">
            <button type="button" class="mini secondary" data-action="move-section-up" title="Move this section up within column ${sectionColumn}" ${canMoveUp ? "" : "disabled"}>↑</button>
            <button type="button" class="mini secondary" data-action="move-section-down" title="Move this section down within column ${sectionColumn}" ${canMoveDown ? "" : "disabled"}>↓</button>
            <button type="button" class="mini secondary" data-action="move-section-left" title="Move this section one column left" ${canMoveLeft ? "" : "disabled"}>←</button>
            <button type="button" class="mini secondary" data-action="move-section-right" title="Move this section one column right" ${canMoveRight ? "" : "disabled"}>→</button>
            <button type="button" class="mini secondary" data-action="duplicate-section">Copy</button>
            <button type="button" class="mini danger" data-action="delete-section">Delete</button>
          </div>
        </div>
        ${included ? "" : `<div class="empty-links">This section is kept in the editor but is not currently used in the preview/export.</div>`}
        <div class="links">${linkRows}</div>
        <div class="section-foot"><button type="button" class="mini secondary" data-action="add-link">+ Add link</button></div>
      </article>`;
  };

  const parts = [];
  for(let column = 1; column <= columnCount; column++){
    const sectionsInColumn = project.sections
      .map((section, si) => ({section, si}))
      .filter(entry => (cleanSectionColumn(entry.section.column, project.columns) || 1) === column);
    const label = sectionsInColumn.length === 1 ? "1 section" : `${sectionsInColumn.length} sections`;
    parts.push(`<div class="editor-column-heading">Column ${column} · ${label}</div>`);
    if(sectionsInColumn.length){
      sectionsInColumn.forEach(entry => parts.push(sectionCardHtml(entry.section, entry.si)));
    }else{
      parts.push(`<div class="editor-column-empty">No sections in column ${column}. Use ←/→ on a section to move it here.</div>`);
    }
  }
  container.innerHTML = parts.join("");
  applyEditorCollapseState();
}
function renderPreview(){
  const state = getCurrentState();
  document.getElementById("classicMenuCss").textContent = buildClassicMenuCss(state.settings);
  const preview = document.getElementById("preview");
  const includedSections = project.sections.filter(s => s.included !== false);
  const linkCount = includedSections.reduce((sum, s) => sum + (s.links || []).filter(l => l.included !== false).length, 0);
  if(project.sections.length && !includedSections.length){
    preview.innerHTML = `<div class="empty-preview"><strong>No sections are currently used.</strong><br>Tick <strong>Use</strong> beside a section, or choose <strong>Use all</strong>, to show it in the preview and exported menu.</div>`;
  }else{
    preview.innerHTML = renderClassicMenuBody(JSON.parse(JSON.stringify(state.menu)), state.settings, {autofocusSearch:false});
    attachClassicMenuBehaviour(preview, {focusSearch:false});
  }
  document.getElementById("previewMeta").textContent = `${includedSections.length} sections · ${linkCount} links · ${cleanColumnCount(state.settings.columns)} columns`;
}
function renderAll(){ renderSettings(); renderEditor(); renderPreview(); }
function onSectionListInput(event){
  const card = event.target.closest(".section-card");
  if(!card) return;
  const si = Number(card.dataset.sectionIndex);
  const section = project.sections[si];
  if(!section) return;
  const action = event.target.dataset.action;
  if(action === "section-name") section.name = event.target.value;
  if(action === "section-colour"){
    const oldColour = section.colour;
    section.colour = cleanColour(event.target.value);
    (section.links || []).forEach(link => { if(!link.colour || link.colour === oldColour) link.colour = section.colour; });
  }
  if(action === "toggle-section") section.included = event.target.checked;
  const row = event.target.closest(".link-row");
  if(row){
    const li = Number(row.dataset.linkIndex);
    const link = section.links?.[li];
    if(link){
      if(action === "link-label") link.label = event.target.value;
      if(action === "link-url") link.url = event.target.value;
      if(action === "link-colour") link.colour = cleanColour(event.target.value);
    }
  }
  const needsFullRender = action === "section-colour" || action === "toggle-section";
  scheduleRender(true, needsFullRender ? "all" : "preview");
}
function onSectionListClick(event){
  const action = event.target.dataset.action;
  if(!action) return;
  // Only structural buttons should trigger a full editor rebuild.
  // Text inputs/selects also have data-action attributes for the input handler;
  // handling their click here destroys the focused field and makes the cursor jump out.
  if(event.target.tagName !== "BUTTON") return;
  const card = event.target.closest(".section-card");
  if(!card) return;
  const si = Number(card.dataset.sectionIndex);
  const section = project.sections[si];
  if(!section) return;
  if(action === "delete-section"){
    if(confirm(`Delete section “${section.name || "Section"}”?`)) project.sections.splice(si, 1);
  }else if(action === "duplicate-section"){
    project.sections.splice(si + 1, 0, JSON.parse(JSON.stringify({...section, name:(section.name || "Section") + " copy"})));
  }else if(action === "move-section-up"){
    moveSectionWithinColumn(si, -1);
  }else if(action === "move-section-down"){
    moveSectionWithinColumn(si, 1);
  }else if(action === "move-section-left"){
    if(moveSectionSideways(si, -1)) setStatus(`Moved “${section.name || "Section"}” to column ${section.column}.`);
  }else if(action === "move-section-right"){
    if(moveSectionSideways(si, 1)) setStatus(`Moved “${section.name || "Section"}” to column ${section.column}.`);
  }else if(action === "add-link"){
    section.links = section.links || [];
    section.links.push({label:"New link", url:"https://", colour:cleanColour(section.colour || "blue"), included:true});
  }else if(action === "move-link-up" || action === "move-link-down"){
    const row = event.target.closest(".link-row");
    if(row){
      const li = Number(row.dataset.linkIndex);
      const next = action === "move-link-up" ? li - 1 : li + 1;
      if(next >= 0 && next < section.links.length){
        [section.links[li], section.links[next]] = [section.links[next], section.links[li]];
      }
    }
  }else if(action === "delete-link"){
    const row = event.target.closest(".link-row");
    if(row){ section.links.splice(Number(row.dataset.linkIndex), 1); }
  }
  scheduleRender();
}
let draggedLink = null;
let draggedSection = null;
function clearLinkDropIndicators(){
  document.querySelectorAll(".link-row.drag-over").forEach(el => el.classList.remove("drag-over"));
  document.querySelectorAll(".links.link-drop-over").forEach(el => el.classList.remove("link-drop-over"));
}
function getLinkDropTarget(event){
  // A link can be dropped onto another link row, or onto the link area of a
  // section. Dropping onto the empty area appends the link to that section.
  const row = event.target.closest(".link-row");
  if(row){
    const targetSectionIndex = Number(row.dataset.sectionIndex);
    const targetLinkIndex = Number(row.dataset.linkIndex);
    if(Number.isNaN(targetSectionIndex) || Number.isNaN(targetLinkIndex)) return null;
    const rect = row.getBoundingClientRect();
    const after = event.clientY > rect.top + rect.height / 2;
    return {targetSectionIndex, targetLinkIndex, after, row, linksEl:row.closest(".links")};
  }
  const linksEl = event.target.closest(".links");
  if(linksEl){
    const card = linksEl.closest(".section-card");
    if(!card || card.dataset.sectionIndex === undefined) return null;
    const targetSectionIndex = Number(card.dataset.sectionIndex);
    if(Number.isNaN(targetSectionIndex)) return null;
    const targetSection = project.sections[targetSectionIndex];
    const linkCount = (targetSection?.links || []).length;
    return {targetSectionIndex, targetLinkIndex:linkCount, after:false, row:null, linksEl};
  }
  return null;
}
function moveDraggedLinkToTarget(target){
  if(!draggedLink || !target) return false;
  const sourceSection = project.sections[draggedLink.sectionIndex];
  const targetSection = project.sections[target.targetSectionIndex];
  if(!sourceSection || !targetSection || !Array.isArray(sourceSection.links)) return false;
  targetSection.links = targetSection.links || [];
  const fromSectionIndex = draggedLink.sectionIndex;
  const toSectionIndex = target.targetSectionIndex;
  const fromLinkIndex = draggedLink.linkIndex;
  let toLinkIndex = target.targetLinkIndex;
  if(target.row && target.after) toLinkIndex += 1;
  if(fromLinkIndex < 0 || fromLinkIndex >= sourceSection.links.length) return false;

  const [item] = sourceSection.links.splice(fromLinkIndex, 1);
  if(fromSectionIndex === toSectionIndex && fromLinkIndex < toLinkIndex) toLinkIndex -= 1;
  if(toLinkIndex < 0) toLinkIndex = 0;
  if(toLinkIndex > targetSection.links.length) toLinkIndex = targetSection.links.length;
  targetSection.links.splice(toLinkIndex, 0, item);
  return true;
}
function onEditorDragStart(event){
  // Sections can only be dragged by their section handle. This avoids the
  // focus problems that happen when ordinary text fields become draggable.
  const sectionHandle = event.target.closest(".section-drag-handle");
  if(sectionHandle){
    const card = sectionHandle.closest(".section-card");
    if(!card || card.dataset.sectionIndex === undefined) return;
    draggedSection = { sectionIndex:Number(card.dataset.sectionIndex) };
    draggedLink = null;
    card.classList.add("section-dragging");
    event.dataTransfer.effectAllowed = "move";
    event.dataTransfer.setData("text/plain", `section:${draggedSection.sectionIndex}`);
    return;
  }

  // Links can only be dragged by their link handle. They can be reordered in
  // the same section or moved into another expanded section.
  const handle = event.target.closest(".drag-handle");
  if(!handle) return;
  const row = handle.closest(".link-row");
  if(!row) return;
  draggedLink = { sectionIndex:Number(row.dataset.sectionIndex), linkIndex:Number(row.dataset.linkIndex) };
  draggedSection = null;
  event.dataTransfer.effectAllowed = "move";
  event.dataTransfer.setData("text/plain", `${draggedLink.sectionIndex}:${draggedLink.linkIndex}`);
}
function onEditorDragOver(event){
  if(draggedSection){
    const card = event.target.closest(".section-card");
    if(!card || card.dataset.sectionIndex === undefined) return;
    const targetIndex = Number(card.dataset.sectionIndex);
    const sourceColumn = cleanSectionColumn(project.sections[draggedSection.sectionIndex]?.column, project.columns);
    const targetColumn = cleanSectionColumn(project.sections[targetIndex]?.column, project.columns);
    if(sourceColumn !== targetColumn) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = "move";
    document.querySelectorAll(".section-card.section-drag-over").forEach(el => {
      if(el !== card) el.classList.remove("section-drag-over");
    });
    if(!card.classList.contains("section-dragging")) card.classList.add("section-drag-over");
    return;
  }

  if(!draggedLink) return;
  const target = getLinkDropTarget(event);
  if(!target) return;
  event.preventDefault();
  event.dataTransfer.dropEffect = "move";
  clearLinkDropIndicators();
  if(target.row) target.row.classList.add("drag-over");
  if(target.linksEl) target.linksEl.classList.add("link-drop-over");
}
function onEditorDragLeave(event){
  const row = event.target.closest(".link-row");
  if(row) row.classList.remove("drag-over");
  const linksEl = event.target.closest(".links");
  if(linksEl && !linksEl.contains(event.relatedTarget)) linksEl.classList.remove("link-drop-over");
}
function onEditorDrop(event){
  if(draggedSection){
    const card = event.target.closest(".section-card");
    if(!card || card.dataset.sectionIndex === undefined) return;
    const from = draggedSection.sectionIndex;
    let to = Number(card.dataset.sectionIndex);
    const sourceColumn = cleanSectionColumn(project.sections[from]?.column, project.columns);
    const targetColumn = cleanSectionColumn(project.sections[to]?.column, project.columns);
    if(sourceColumn !== targetColumn) return;
    event.preventDefault();
    if(Number.isNaN(from) || Number.isNaN(to) || from === to) return;
    const rect = card.getBoundingClientRect();
    const after = event.clientY > rect.top + rect.height / 2;
    if(after) to += 1;
    const [section] = project.sections.splice(from, 1);
    if(from < to) to -= 1;
    if(to < 0) to = 0;
    if(to > project.sections.length) to = project.sections.length;
    project.sections.splice(to, 0, section);
    draggedSection = null;
    setStatus("Section moved.");
    scheduleRender();
    return;
  }

  if(!draggedLink) return;
  const target = getLinkDropTarget(event);
  if(!target) return;
  event.preventDefault();
  const sourceSectionName = project.sections[draggedLink.sectionIndex]?.name || "section";
  const targetSectionName = project.sections[target.targetSectionIndex]?.name || "section";
  if(moveDraggedLinkToTarget(target)){
    draggedLink = null;
    clearLinkDropIndicators();
    if(sourceSectionName !== targetSectionName) setStatus(`Link moved from “${sourceSectionName}” to “${targetSectionName}”.`);
    else setStatus("Link moved.");
    scheduleRender();
  }
}
function onEditorDragEnd(){
  clearLinkDropIndicators();
  document.querySelectorAll(".section-card.section-drag-over,.section-card.section-dragging").forEach(el => el.classList.remove("section-drag-over","section-dragging"));
  draggedLink = null;
  draggedSection = null;
}
const templateFiles = Object.create(null);
function getTemplateFromUrl(){
  const params = new URLSearchParams(location.search);
  return params.get("template") || "typical-uk-user";
}
async function loadSelectedTemplate(saveAfterLoad=true){
  const key = document.getElementById("templateSelect")?.value || getTemplateFromUrl();
  const hadBrowserSave = hasBrowserSave();
  try{
    const template = templateFiles[key] || templateFiles["typical-uk-user"];
    project = newPageFromTemplate(template);
    Workspace.detach();
    if(saveAfterLoad) saveToBrowser();
    renderAll();
    updateRestoreButton();
    if(!saveAfterLoad && hadBrowserSave){
      setStatus("Started from the selected template. A previous draft is available if you need it.");
    }else{
      setStatus("Loaded template: " + (project.title || key));
    }
  }catch(err){ setStatus("Could not load template. Use a local web server, not file://."); console.error(err); }
}
function loadTemplate(saveAfterLoad=true){ return loadSelectedTemplate(saveAfterLoad); }
function restoreBrowserSave(){
  const saved = loadFromBrowser();
  if(saved){ Workspace.detach(); project = saved; renderAll(); setStatus("Restored previous draft."); }
  else { setStatus("No previous draft found."); updateRestoreButton(); }
}
function importJsonFile(file){
  const reader = new FileReader();
  reader.onload = e => {
    try{
      const parsed = JSON.parse(e.target.result);
      let imported;
      if(parsed.settings && parsed.menu) imported = internalStateToProject(parsed);
      else if(parsed.sections) imported = normaliseFriendlyProject(parsed);
      else if(Array.isArray(parsed)) imported = normaliseFriendlyProject({title:"Imported links", sections:parsed});
      else throw new Error("Unrecognised JSON format. Use a menu config, an older builder config, or a template JSON with a sections array.");
      const hasExplicitFilename = !!(parsed.filename || parsed.settings?.menuFilename);
      if(!hasExplicitFilename) imported.filename = deriveHtmlFilenameFromFile(file?.name || imported.filename);
      Workspace.detach(); project = imported;
      Workspace.imported(); saveToBrowser(); renderAll(); setStatus("Loaded menu config: " + (file?.name || project.filename));
    }catch(err){ alert("Could not load menu config: " + err.message); }
  };
  reader.readAsText(file);
}

function colourFromClass(el, suffix){
  const classes = Array.from(el.classList || []);
  for(const cls of classes){
    if(cls.endsWith(suffix)){
      const base = cls.slice(0, -suffix.length).replace(/^spb-/, "");
      return cleanColour(base);
    }
  }
  return "blue";
}
function detectColumnCountFromHtml(doc){
  const bodyValue = doc.body?.getAttribute("data-spb-columns") || doc.body?.getAttribute("data-columns") || "";
  if(String(bodyValue).trim()) return cleanColumnCount(bodyValue);
  const cssText = Array.from(doc.querySelectorAll("style")).map(el => el.textContent || "").join("\n");
  const cssMatch = cssText.match(/--spb-columns\s*:\s*(\d+)/) || cssText.match(/--columns\s*:\s*(\d+)/);
  if(cssMatch) return cleanColumnCount(cssMatch[1]);
  const count = doc.querySelectorAll(".spb-col, .col").length;
  return cleanColumnCount(count);
}
function detectColourStyleFromHtml(doc){
  const bodyValue = String(doc.body?.getAttribute("data-spb-colours") || doc.body?.getAttribute("data-colours") || doc.body?.getAttribute("data-colors") || "").trim().toLowerCase();
  if(bodyValue) return cleanColourStyle(bodyValue);
  const cssText = Array.from(doc.querySelectorAll("style")).map(el => el.textContent || "").join("\n").toLowerCase();
  if(cssText.includes("#8bbcff") || cssText.includes("#8fd6a3") || cssText.includes("#f3aa8f") || cssText.includes("#c69ad6") || cssText.includes("#e88f96")) return "pastel";
  return "primary";
}
function detectShowTitleFromHtml(doc){
  const attr = String(doc.body?.getAttribute("data-spb-show-title") || doc.body?.getAttribute("data-show-title") || "").trim().toLowerCase();
  if(attr === "false" || attr === "0" || attr === "no") return false;
  if(attr === "true" || attr === "1" || attr === "yes") return true;
  return true;
}
function detectTitleFromHtml(doc){
  const visibleTitle = (doc.querySelector(".spb-menu-title, .menu-title")?.textContent || "").trim();
  const docTitle = (doc.title || "").trim();
  return visibleTitle || docTitle || "Imported Start Page";
}
function getEmbeddedProjectFromHtml(doc){
  const node = doc.querySelector('script#spb-menu-config[type="application/json"], script#spb-menu-config');
  if(!node) return null;
  const raw = (node.textContent || "").trim();
  if(!raw) return null;
  try{
    const parsed = JSON.parse(raw);
    if(parsed && (parsed.sections || parsed.settings || parsed.menu)) return parsed;
  }catch(err){
    throw new Error("Embedded menu config could not be read: " + err.message);
  }
  return null;
}

function importHtmlStartPage(file){
  readTextFile(file, html => {
    try{
      const doc = new DOMParser().parseFromString(html, "text/html");
      const embeddedProject = getEmbeddedProjectFromHtml(doc);
      if(embeddedProject){
        Workspace.detach(); project = normaliseFriendlyProject(embeddedProject);
        project.filename = ensureHtmlFilename(file?.name || project.filename || "start-page.html");
        Workspace.imported(); saveToBrowser(); renderAll(); setStatus("Loaded existing start page from embedded config: " + (file?.name || project.filename));
        return;
      }
      const columns = Array.from(doc.querySelectorAll(".spb-col, .col"));
      if(!columns.length) throw new Error("No classic start page columns were found.");
      const detectedColumns = detectColumnCountFromHtml(doc);
      const detectedColours = detectColourStyleFromHtml(doc);
      const detectedShowTitle = detectShowTitleFromHtml(doc);
      const sections = [];
      columns.forEach((col, colIndex) => {
        let current = null;
        Array.from(col.children).forEach(el => {
          const header = el.matches(".spb-hdr-para, .hdr-para") ? el.querySelector(".spb-hdr, .hdr, [data-spb-section-header=\"true\"], [data-section-header=\"true\"]") : (el.matches(".spb-hdr, .hdr, [data-spb-section-header=\"true\"], [data-section-header=\"true\"]") ? el : null);
          if(header){
            current = {name:(header.textContent || "Section").trim(), colour:colourFromClass(header, "-hdr"), included:true, column:colIndex + 1, links:[]};
            sections.push(current);
            return;
          }
          if(el.matches("a.spb-btn, a.btn")){
            if(!current){ current = {name:"Links", colour:colourFromClass(el, "-btn"), included:true, column:colIndex + 1, links:[]}; sections.push(current); }
            current.links.push({label:(el.textContent || "Link").trim(), url:el.getAttribute("href") || "#", colour:colourFromClass(el, "-btn") || current.colour, included:true});
          }
        });
      });
      if(!sections.length) throw new Error("No sections or links were found in that start page.");
      Workspace.detach(); project = normaliseFriendlyProject({title:detectTitleFromHtml(doc), description:"Loaded from an existing start page.", filename:ensureHtmlFilename(file.name || "start-page.html"), columns:detectedColumns, colours:detectedColours, showTitle:detectedShowTitle, sections});
      Workspace.imported(); saveToBrowser(); renderAll(); setStatus("Loaded existing start page: " + (file?.name || project.filename));
    }catch(err){ alert("Could not load existing start page: " + err.message); }
  });
}

function readTextFile(file, callback){
  const reader = new FileReader();
  reader.onload = e => callback(String(e.target.result || ""));
  reader.readAsText(file);
}
function countProjectLinks(obj){
  return (obj.sections || []).reduce((total, section) => total + (section.links || []).length, 0);
}
function extractMarkedListBlock(text){
  const source = String(text || "");
  const startRe = /START\s+OF\s+LIST/ig;
  const endRe = /END\s+OF\s+(?:LIST|:IST)/ig;
  const starts = Array.from(source.matchAll(startRe));
  const ends = Array.from(source.matchAll(endRe));
  if(!starts.length && !ends.length) return {text:source, usedMarkers:false, note:""};

  // Prefer the last complete START/END block, because it is usually the final version from the AI conversation.
  for(let i=starts.length-1; i>=0; i--){
    const start = starts[i];
    const end = ends.find(e => e.index > start.index + start[0].length);
    if(end){
      return {
        text:source.slice(start.index + start[0].length, end.index).trim(),
        usedMarkers:true,
        note:"Imported the marked START OF LIST / END OF LIST block."
      };
    }
  }

  // Partial marker support: be forgiving when the user copies only one marker.
  if(starts.length){
    const start = starts[starts.length-1];
    return {
      text:source.slice(start.index + start[0].length).trim(),
      usedMarkers:true,
      note:"Imported text after START OF LIST. END OF LIST was not found."
    };
  }
  const end = ends[ends.length-1];
  return {
    text:source.slice(0, end.index).trim(),
    usedMarkers:true,
    note:"Imported text before END OF LIST. START OF LIST was not found."
  };
}
function detectListType(text){
  const sample = String(text || "").trim();
  if(/^\s*section\s*,\s*label\s*,\s*url/im.test(sample)) return "csv";
  if(/^[#]{1,2}\s+/m.test(sample) || /^\s*[-*]\s*\[[^\]]+\]\([^)]+\)/m.test(sample)) return "markdown";
  if(/^\s*\[[^\]]+\]\s*$/m.test(sample) || /\|\s*https?:\/\//i.test(sample)) return "text";
  return "markdown";
}
function parseListByType(text, type){
  const marked = extractMarkedListBlock(text);
  const source = marked.text;
  const chosen = type === "auto" ? detectListType(source) : type;
  if(chosen === "csv") return {project:parseCsvMenu(source), type:"CSV", markerNote:marked.note};
  if(chosen === "text") return {project:parsePlainTextMenu(source), type:"plain text", markerNote:marked.note};
  return {project:parseMarkdownMenu(source), type:"Markdown", markerNote:marked.note};
}
function importPastedList(){
  const input = document.getElementById("pasteListText");
  const typeInput = document.getElementById("pasteListType");
  const raw = input ? input.value : "";
  if(!raw.trim()){ alert("Paste a Markdown, CSV or plain-text link list first."); return; }
  const extracted = extractMarkedListBlock(raw);
  if(!extracted.text.trim()){ alert("The marked list block was empty. Paste links between START OF LIST and END OF LIST."); return; }
  const parsed = parseListByType(extracted.text, typeInput ? typeInput.value : "auto");
  const links = countProjectLinks(parsed.project);
  if(!links){
    alert("No links were found. Paste a Markdown list such as:\n\n## Search\n* [Google](https://www.google.com/)");
    return;
  }
  importProjectObject(parsed.project, "pasted " + parsed.type + " list");
  setStatus((extracted.note ? extracted.note + " " : "") + "Pasted list imported. You can now edit and save your start page.");
}
function parseMarkdownMenu(text){
  const lines = text.split(/\r?\n/);
  const out = {format:"personal-start-page-creator-v1", title:"Imported Markdown Menu", description:"Imported from Markdown.", filename:"start-page.html", columns:DEFAULT_COLUMNS, colours:"primary", showTitle:true, sections:[]};
  let current = null;
  for(const raw of lines){
    const line = raw.trim();
    if(!line) continue;
    const h1 = line.match(/^#\s+(.+)/);
    if(h1 && !line.startsWith("##")){ out.title = h1[1].trim(); continue; }
    const h2 = line.match(/^##\s+(.+)/);
    if(h2){ current = {name:h2[1].trim(), colour:"blue", included:true, links:[]}; out.sections.push(current); continue; }
    const link = line.match(/^[-*]\s*\[([^\]]+)\]\(([^)]+)\)/);
    if(link){ if(!current){ current={name:"Links", colour:"blue", included:true, links:[]}; out.sections.push(current); } current.links.push({label:link[1].trim(), url:link[2].trim(), colour:current.colour, included:true}); }
  }
  return normaliseFriendlyProject(out);
}
function splitCsvLine(line){
  const cells=[]; let cell=""; let quoted=false;
  for(let i=0;i<line.length;i++){
    const ch=line[i];
    if(ch==='"' && line[i+1]==='"'){ cell+='"'; i++; }
    else if(ch==='"'){ quoted=!quoted; }
    else if(ch===',' && !quoted){ cells.push(cell.trim()); cell=""; }
    else cell+=ch;
  }
  cells.push(cell.trim()); return cells;
}
function parseCsvMenu(text){
  const rows = text.split(/\r?\n/).map(l=>l.trim()).filter(Boolean).map(splitCsvLine);
  if(!rows.length) return defaultProject();
  const header = rows[0].map(h=>h.toLowerCase());
  const idx = name => header.indexOf(name);
  const si=idx("section"), li=idx("label"), ui=idx("url"), ci=idx("colour")>=0?idx("colour"):idx("color");
  const out={format:"personal-start-page-creator-v1",title:"Imported CSV Menu",description:"Imported from CSV.",filename:"start-page.html",columns:DEFAULT_COLUMNS,colours:"primary",showTitle:true,sections:[]};
  const byName=new Map();
  for(const row of rows.slice(1)){
    const sectionName = row[si>=0?si:0] || "Links";
    const label = row[li>=0?li:1] || "";
    const url = row[ui>=0?ui:2] || "";
    if(!label && !url) continue;
    const colour = cleanColour(row[ci] || "blue");
    if(!byName.has(sectionName)){ const sec={name:sectionName, colour, included:true, links:[]}; byName.set(sectionName, sec); out.sections.push(sec); }
    const sec=byName.get(sectionName);
    sec.links.push({label, url, colour:cleanColour(row[ci] || sec.colour), included:true});
  }
  return normaliseFriendlyProject(out);
}
function parsePlainTextMenu(text){
  const out={format:"personal-start-page-creator-v1",title:"Imported Text Menu",description:"Imported from plain text.",filename:"start-page.html",columns:DEFAULT_COLUMNS,colours:"primary",showTitle:true,sections:[]};
  let current=null;
  const ensureCurrent = () => {
    if(!current){ current={name:"Imported Links",colour:"blue",included:true,links:[]}; out.sections.push(current); }
    return current;
  };
  for(const raw of text.split(/\r?\n/)){
    const line=raw.trim(); if(!line) continue;
    const sec=line.match(/^\[([^\]]+)\]$/);
    if(sec){ current={name:sec[1].trim(), colour:"blue", included:true, links:[]}; out.sections.push(current); continue; }
    const parts=line.split("|");
    if(parts.length>=2){
      const section = ensureCurrent();
      section.links.push({label:parts[0].trim() || "Link", url:parts.slice(1).join("|").trim(), colour:section.colour, included:true});
      continue;
    }
    const mdLike = line.match(/^[-*]?\s*([^|<>]+?)\s+(https?:\/\/\S+)$/i);
    const bareUrl = line.match(/^(https?:\/\/\S+)$/i);
    if(mdLike || bareUrl){
      const section = ensureCurrent();
      const url = bareUrl ? bareUrl[1] : mdLike[2];
      let label = bareUrl ? url.replace(/^https?:\/\//i, "").replace(/\/$/, "") : mdLike[1].replace(/^[-*]\s*/, "").trim();
      section.links.push({label:label || "Link", url, colour:section.colour, included:true});
    }
  }
  return normaliseFriendlyProject(out);
}
function importProjectObject(obj, label, sourceFileName){
  if(Workspace.desktop&&!confirm("Replace this page’s content with the imported list? You can undo this change."))return;
  const imported = normaliseFriendlyProject(obj);
  if(sourceFileName && isGenericFilename(project.filename) && isGenericFilename(imported.filename)){
    imported.filename = deriveHtmlFilenameFromFile(sourceFileName);
  }else if(sourceFileName && !isGenericFilename(project.filename) && isGenericFilename(imported.filename)){
    imported.filename = ensureHtmlFilename(project.filename);
  }
  if(Workspace.desktop)imported.filename=project.filename;
  // Lists carry links only, so keep this page's search box (or the default for new pages).
  const search = cleanSearch(project.search) || newPageSearch(null);
  if(search) imported.search = search;
  Workspace.detach(); project = imported;
  saveToBrowser(); renderAll(); setStatus("Imported " + label + (sourceFileName ? ": " + sourceFileName : "") + ".");
}
function exportMarkdown(){
  const lines=["# "+(project.title||"My Start Page"), ""];
  project.sections.filter(s=>s.included!==false).forEach(sec=>{ lines.push("## "+(sec.name||"Links")); (sec.links||[]).filter(l=>l.included!==false).forEach(l=>lines.push(`- [${l.label||"Link"}](${l.url||"#"})`)); lines.push(""); });
  return lines.join("\n");
}
function exportPlainText(){
  const lines=[project.title||"My Start Page", "=".repeat(40), ""];
  project.sections.filter(s=>s.included!==false).forEach(sec=>{ lines.push("["+(sec.name||"Links")+"]"); (sec.links||[]).filter(l=>l.included!==false).forEach(l=>lines.push((l.label||"Link")+" | "+(l.url||"#"))); lines.push(""); });
  return lines.join("\n");
}
function initialiseEvents(){
  document.getElementById("titleInput").addEventListener("input", e => { project.title = e.target.value; schedulePreviewRender(); });
  document.getElementById("filenameInput").addEventListener("input", e => { project.filename = e.target.value; schedulePreviewRender(); });
  document.getElementById("descriptionInput").addEventListener("input", e => { project.description = e.target.value; schedulePreviewRender(); });
  document.getElementById("columnsInput").addEventListener("change", e => { setProjectColumnCount(e.target.value); setStatus(`Layout set to ${project.columns} columns. Sections outside the new range were moved into the last column.`); scheduleRender(); });
  document.getElementById("coloursInput").addEventListener("change", e => { project.colours = cleanColourStyle(e.target.value); setStatus(`Colours set to ${project.colours === "pastel" ? "Pastel" : "Primary"}.`); schedulePreviewRender(); });
  document.getElementById("showTitleInput").addEventListener("change", e => { project.showTitle = e.target.checked; setStatus(project.showTitle ? "Title will be shown beside search." : "Title hidden from search row."); schedulePreviewRender(); });
  document.getElementById("searchEngineInput").addEventListener("change", onSearchEngineChange);
  document.getElementById("searchChoices").addEventListener("change", onSearchChoiceInput);
  document.getElementById("searchChoices").addEventListener("click", event => { onSearchChoiceClick(event).catch(err => setStatus(err.message)); });
  document.getElementById("addSearchEngineBtn").addEventListener("click", () => { addSearchEngine().catch(err => setStatus(err.message)); });
  document.getElementById("saveSearchDefaultBtn").addEventListener("click", () => { saveSearchDefault().catch(err => setStatus(err.message)); });
  document.getElementById("sectionList").addEventListener("input", onSectionListInput);
  document.getElementById("sectionList").addEventListener("change", onSectionListInput);
  document.getElementById("sectionList").addEventListener("click", onSectionListClick);
  document.getElementById("sectionList").addEventListener("dragstart", onEditorDragStart);
  document.getElementById("sectionList").addEventListener("dragover", onEditorDragOver);
  document.getElementById("sectionList").addEventListener("dragleave", onEditorDragLeave);
  document.getElementById("sectionList").addEventListener("drop", onEditorDrop);
  document.getElementById("sectionList").addEventListener("dragend", onEditorDragEnd);
  document.getElementById("addSectionBtn").addEventListener("click", () => {
    project.sections.push({name:"New section", colour:"blue", included:true, column:null, links:[{label:"New link", url:"https://", colour:"blue", included:true}]});
    assignMissingSectionColumns(project);
    scheduleRender();
  });
  document.getElementById("includeAllBtn").addEventListener("click", () => { project.sections.forEach(s => s.included = true); setStatus("All sections are now used."); scheduleRender(); });
  document.getElementById("excludeAllBtn").addEventListener("click", () => { project.sections.forEach(s => s.included = false); setStatus("No sections are currently used. Tick Use beside sections to add them back."); scheduleRender(); });
  document.getElementById("expandEditorBtn").addEventListener("click", () => setEditorCollapsed(false));
  document.getElementById("collapseEditorBtn").addEventListener("click", () => setEditorCollapsed(true));
  const templateFromUrl = getTemplateFromUrl();
  if(templateFiles[templateFromUrl]) document.getElementById("templateSelect").value = templateFromUrl;
  document.getElementById("templateSelect").addEventListener("change", () => setStatus("Template selected. Click Build with selected to replace the current menu."));
  document.getElementById("loadTemplateBtn").addEventListener("click", () => {
    if(confirm("Use the selected template? This replaces the current menu in this browser.")) loadTemplate(true);
  });
  document.getElementById("exportHtmlBtn").addEventListener("click", () => {
    const state = getCurrentState();
    downloadBlob(exportClassicStandaloneHtml(state), ensureHtmlFilename(project.filename || state.settings.menuFilename), "text/html");
    setStatus("Saved start page.");
  });
  document.getElementById("exportConfigBtn").addEventListener("click", () => {
    const filename = ensureHtmlFilename(project.filename || "start-page.html").replace(/\.html?$/i,"-menu-config.json");
    downloadBlob(JSON.stringify(project,null,2), filename, "application/json");
    setStatus("Saved menu config.");
  });
  document.getElementById("importConfigInput").addEventListener("change", event => { const file = event.target.files[0]; if(file) importJsonFile(file); event.target.value = ""; });
  document.getElementById("importHtmlInput").addEventListener("change", event => { const file = event.target.files[0]; if(file) importHtmlStartPage(file); event.target.value = ""; });
  document.getElementById("importListInput").addEventListener("change", event => {
    const file=event.target.files[0];
    const type=document.getElementById("importListType").value;
    if(file) readTextFile(file, text => {
      const parsed = parseListByType(text, type);
      importProjectObject(parsed.project, parsed.type + " list", file.name);
    });
    event.target.value="";
  });
  document.getElementById("showPastePanelBtn").addEventListener("click", () => {
    const panel = document.getElementById("pasteListDetails");
    const box = document.getElementById("pasteListText");
    if(panel) panel.open = true;
    if(box){ box.scrollIntoView({block:"center", behavior:"smooth"}); box.focus(); }
  });
  document.getElementById("importPastedListBtn").addEventListener("click", importPastedList);
  document.getElementById("clearPastedListBtn").addEventListener("click", () => {
    const box = document.getElementById("pasteListText");
    if(box){ box.value = ""; box.focus(); }
  });
  document.getElementById("exportListBtn").addEventListener("click", () => {
    const type=document.getElementById("exportListType").value;
    if(type === "text") { downloadBlob(exportPlainText(), "start-page.txt", "text/plain"); setStatus("Exported plain text list."); }
    else { downloadBlob(exportMarkdown(), "start-page.md", "text/markdown"); setStatus("Exported Markdown list."); }
  });
  document.getElementById("restoreSavedBtn").addEventListener("click", restoreBrowserSave);
  document.getElementById("clearSavedBtn").addEventListener("click", () => {
    if(confirm("Clear the previous draft saved in this browser? The current screen will stay as it is.")){
      localStorage.removeItem(STORAGE_KEY); updateRestoreButton(); setStatus("Previous draft cleared.");
    }
  });
  updateRestoreButton();
}
