// Checks the static website pages: shared navigation, the Windows app section menu,
// local links and images, and that What's new covers the app version in windows/DesktopHost.cs.
const assert=require("node:assert/strict");
const fs=require("fs"),path=require("path");
const docs=path.join(__dirname,"..","docs");
const pages=fs.readdirSync(docs).filter(f=>f.endsWith(".html"));
const windowsPages=["windows.html","windows-library.html","windows-bookmarks.html","windows-github.html","windows-install.html","windows-whats-new.html"];
let checked=0;
for(const file of pages){
  const html=fs.readFileSync(path.join(docs,file),"utf8");
  const nav=html.match(/<nav class="site-nav">[\s\S]*?<\/nav>/);
  assert.ok(nav,file+": missing site navigation");
  assert.match(nav[0],/href="windows\.html"/,file+": site navigation has no Windows app link");
  for(const [,attr,ref] of html.matchAll(/\b(href|src)="([^"]+)"/g)){
    if(/^(https?:|mailto:|#|data:|javascript:)/.test(ref)||ref.includes("${"))continue;
    const target=decodeURIComponent(ref.split(/[?#]/)[0]);
    if(!target)continue;
    assert.ok(fs.existsSync(path.join(docs,target)),file+": "+attr+" points to missing "+ref);
    checked++;
  }
  for(const [img] of html.matchAll(/<img\b[^>]*>/g))assert.match(img,/\balt="[^"]+"/,file+": image without alt text");
}
for(const file of windowsPages){
  const html=fs.readFileSync(path.join(docs,file),"utf8");
  const menu=html.match(/<nav class="sub-nav"[\s\S]*?<\/nav>/);
  assert.ok(menu,file+": missing Windows app menu");
  for(const other of windowsPages)assert.ok(menu[0].includes('href="'+other+'"'),file+": menu has no link to "+other);
  assert.ok(menu[0].includes('href="'+file+'" aria-current="page"'),file+": menu does not mark the current page");
}
const version=fs.readFileSync(path.join(__dirname,"..","windows","DesktopHost.cs"),"utf8").match(/const string Version="([\d.]+)"/)[1];
const news=fs.readFileSync(path.join(docs,"windows-whats-new.html"),"utf8");
assert.ok(news.includes('id="v'+version+'"'),"windows-whats-new.html: add a section for Windows "+version);
assert.ok(fs.readFileSync(path.join(docs,"windows.html"),"utf8").includes('id="version">'),"windows.html: missing version label");
console.log("Site pages passed: "+pages.length+" pages, "+checked+" local links, What’s new covers "+version);
