// Renders the Windows app's screens for the website (docs/images/windows) with sample pages.
// It loads the real app UI from docs/ in Playwright and answers the WebView2 bridge with sample data,
// so no Windows PC is needed. The output is PNG at 2x; convert and crop as needed.
// Usage: node tools/capture-windows-screens.cjs docs <output folder>   (needs: npm install playwright)
const {chromium}=require('playwright');
const fs=require('fs'),path=require('path');
const DOCS=process.argv[2], OUT=process.argv[3];
const lib=JSON.parse(fs.readFileSync(path.join(DOCS,'library.json'),'utf8'));
const byCode=c=>structuredClone(lib.items.find(i=>i.code===c).data);
const mk=(id,code,title,filename,updated,targets)=>{const d=byCode(code);d.title=title;d.filename=filename;return {id,version:"v"+id,data:d,file:filename,updated,targets:targets||{}}};
const pages=[
 mk("home","typical-uk-user","Home","home.html","2026-12-21T09:14:00",{a:{kind:"github",repo:"alex-example/start",branch:"main",path:"docs/index.html",version:"vhome",result:"Published",time:"21/12/2026 09:15"}}),
 mk("work","workplace","Work","work.html","2026-12-20T17:42:00",{b:{kind:"copy",path:"C:\\Users\\Alex\\OneDrive\\Start pages\\work.html",version:"old",result:"Published",time:"18/12/2026 08:30"}}),
 mk("family","family-home-uk","Family","family.html","2026-12-19T20:05:00",{c:{kind:"copy",path:"\\\\HOMESERVER\\Shared\\family.html",version:"vfamily",result:"Published",time:"19/12/2026 20:06"}}),
 mk("football","football-uk-uk","Football","football.html","2026-12-14T12:30:00"),
 mk("study","student-uni-uk","University","university.html","2026-12-02T10:10:00"),
];
const chromeBookmarks={roots:{bookmark_bar:{type:"folder",name:"Bookmarks bar",children:[
 {type:"folder",name:"News",children:[["BBC News","https://www.bbc.co.uk/news"],["The Guardian","https://www.theguardian.com/uk"],["Reuters","https://www.reuters.com/"]].map(([n,u])=>({type:"url",name:n,url:u}))},
 {type:"folder",name:"Shopping",children:[["Amazon","https://www.amazon.co.uk/"],["John Lewis","https://www.johnlewis.com/"],["eBay","https://www.ebay.co.uk/"]].map(([n,u])=>({type:"url",name:n,url:u}))},
 {type:"folder",name:"Recipes",children:[["BBC Good Food","https://www.bbcgoodfood.com/"],["Delia Online","https://www.deliaonline.com/"]].map(([n,u])=>({type:"url",name:n,url:u}))},
 {type:"url",name:"Gmail",url:"https://mail.google.com/"}]},other:{type:"folder",name:"Other bookmarks",children:[
 {type:"folder",name:"Travel",children:[["National Rail","https://www.nationalrail.co.uk/"],["Trainline","https://www.thetrainline.com/"],["Met Office","https://www.metoffice.gov.uk/"]].map(([n,u])=>({type:"url",name:n,url:u}))}]}}};
const b64=Buffer.from(JSON.stringify(chromeBookmarks)).toString('base64');
const responses={
 preferences:{folder:"C:\\Users\\Alex\\Documents\\Start Page Builder",search:null},
 library:lib,list:pages.map(({targets,...p})=>p),loose:[],linksLoad:{},version:"2.4.0",release:{version:"2.4.0",latest:"2.4.0"},
 personal:[],
 bookmarksScan:[{browser:"Chrome",profile:"Personal",key:"c1",kind:"chromium",modified:"21/12/2026"},{browser:"Edge",profile:"Work",key:"e1",kind:"chromium",modified:"20/12/2026"},{browser:"Firefox",profile:"default-release",key:"f1",kind:"firefox",modified:"21/12/2026"}],
 bookmarksRead:b64,
};
const targets=Object.fromEntries(pages.map(p=>[p.id,p.targets]));
(async()=>{
 const browser=await chromium.launch();
 const ctx=await browser.newContext({viewport:{width:1280,height:800},deviceScaleFactor:2});
 await ctx.route('https://start-page.invalid/**',r=>{
   const u=new URL(r.request().url());let p=u.pathname==='/'?'/builder.html':u.pathname;
   const f=path.join(DOCS,decodeURIComponent(p));
   if(!fs.existsSync(f))return r.fulfill({status:404,body:''});
   const ct=f.endsWith('.html')?'text/html':f.endsWith('.js')?'text/javascript':f.endsWith('.css')?'text/css':f.endsWith('.json')?'application/json':'application/octet-stream';
   r.fulfill({body:fs.readFileSync(f),contentType:ct});
 });
 await ctx.exposeFunction('__mock',(msg)=>{
   const m=JSON.parse(msg);let v=responses[m.op];
   if(m.op==='targets')v=targets[m.id]||{};
   if(v===undefined){v=null}
   return JSON.stringify({ticket:m.ticket,value:v});
 });
 await ctx.addInitScript(()=>{
   const ls=[];window.chrome=window.chrome||{};
   window.chrome.webview={addEventListener:(t,f)=>ls.push(f),postMessage:async m=>{const r=JSON.parse(await window.__mock(JSON.stringify(m)));setTimeout(()=>ls.forEach(f=>f({data:r})),5)}};
 });
 const page=await ctx.newPage();
 page.on('pageerror',e=>console.log('ERR',e.message));
 page.on('dialog',d=>d.dismiss());
 await page.goto('https://start-page.invalid/builder.html');
 await page.waitForSelector('.desk-page');await page.waitForTimeout(600);
 const shot=async n=>{await page.waitForTimeout(400);await page.screenshot({path:path.join(OUT,n+'.png')});console.log('shot',n)};
 const click=async t=>{const s=await page.$('dialog[open]')?'dialog[open] ':'';await page.locator(s+'button',{hasText:t}).filter({visible:true}).first().click();await page.waitForTimeout(300)};
 await shot('library');
 await click('+ New page');await page.waitForTimeout(800);await shot('gallery');
 await page.keyboard.press('Escape');await page.waitForTimeout(200);
 await click('Import bookmarks');await page.waitForTimeout(800);await shot('bookmarks-choose');
 await click('Use these');await page.waitForTimeout(500);await shot('bookmarks-check');
 await page.keyboard.press('Escape');await page.waitForTimeout(200);
 await page.locator('.desk-page').first().locator('button',{hasText:'Publish'}).click();await page.waitForTimeout(500);await shot('publish-locations');
 await page.locator('dialog[open] select').selectOption('github');await click('Add location');await page.locator('dialog[open] .location-fields input').first().fill('janebloggs/my-start-page');await shot('publish-github');
 await page.keyboard.press('Escape');await page.waitForTimeout(200);
 await page.locator('.desk-page').first().locator('button',{hasText:'Edit'}).click();await page.waitForTimeout(800);await shot('editor');
 await browser.close();
})();
