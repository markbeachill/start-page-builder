// Exercise both storage modes without a browser dependency.
const fs=require("node:fs"),vm=require("node:vm"),assert=require("node:assert/strict");
const library=JSON.parse(fs.readFileSync("docs/library.json"));
const html=fs.readFileSync("docs/builder.html","utf8");
const scripts=["start-page-renderer","builder-editor","link-report","link-manager","desktop","workspace"].map(s=>fs.readFileSync("docs/assets/"+s+".js","utf8"));
class Element {
  constructor(){this.children=[];this.style={setProperty(){}};this.classList={toggle(){},add(){},remove(){}};this.dataset={};this.value=""}
  addEventListener(event,fn){this["on"+event]=fn}
  querySelectorAll(){return []}
  querySelector(){return new Element()}
  before(){}
  insertBefore(){}
  add(e){this.append(e)}
  setAttribute(){}
  focus(){}
  append(...items){this.children.push(...items)}
  replaceChildren(){this.children=[]}
  showModal(){this.open=true}
  close(){this.open=false}
}
async function test(desktop){
  const nodes={},calls=[],document=new Element();
  document.getElementById=k=>nodes[k]??=new Element();
  document.createElement=()=>new Element();document.body=new Element();document.documentElement=new Element();
  const ctx=vm.createContext({console,document,setInterval:()=>{},structuredClone,crypto,URLSearchParams,Option:Element,
    location:{origin:desktop?"https://start-page.invalid":"https://example.org",search:"?template=workplace"},
    localStorage:{getItem:()=>null,setItem(){}},requestAnimationFrame:fn=>fn(),setTimeout,
    prompt:()=> "Sample.html",confirm:()=>true,alert:m=>{throw Error(m)},addEventListener(){},
    fetch:async()=>({json:async()=>library}),
    chrome:{webview:{
      addEventListener(_,fn){this.receive=fn},
      postMessage(body){
        calls.push(body);
        this.receive({data:{ticket:body.ticket,value:({library,update:library,version:"2.2.3",release:{version:"2.2.3",latest:"2.2.3"},preferences:{folder:"Sample"},loose:[],list:[],personal:[],targets:{},save:"saved"})[body.op]}});
      }
    }}});
  ctx.window=ctx;
  for(const script of scripts)vm.runInContext(script,ctx);
  await new Promise(r=>setImmediate(r));
  const run=s=>vm.runInContext(s,ctx);
  assert.equal(run("Object.keys(templateFiles).length"),45,nodes.status?.textContent);
  if(desktop){
    // Home lists loose pages, then quietly checks for a newer app release.
    assert.deepEqual(calls.slice(-2).map(c=>c.op),["loose","release"]);
    assert.ok(!nodes.preview?.innerHTML);
    run("project=structuredClone(templateFiles.workplace);Desktop.imported()");
  }
  assert.ok(nodes.preview.innerHTML.includes("spb-btn"),nodes.status.textContent);
  for(const t of library.items){
    nodes.templateSelect.value=t.code;await run("loadTemplate(false)");
    assert.equal(run("project.sections.length"),t.data.sections.length);
    const output=run("exportClassicStandaloneHtml(getCurrentState())");
    assert.ok(output.includes("spb-menu-config"));
    assert.ok(!output.includes('"origin":'));
  }
  assert.ok(run("project.sections[0].links[0].origin.id"));
  nodes.addSectionBtn.onclick();
  if(desktop){
    const click=label=>nodes.workspaceActions.children.find(b=>b.textContent===label).onclick();
    await click("Preview in browser");
    assert.equal(calls.at(-1).op,"preview");
    assert.ok(!calls.some(c=>c.op==="save"));
    await click("Save");
    assert.equal(calls.at(-1).op,"save");
    assert.ok(calls.at(-1).html.includes("spb-menu-config"));
    assert.ok(calls.at(-1).data.sections[0].origin);
    await click("Save & publish");
    assert.equal(calls.at(-1).op,"targets");
    assert.equal(calls.at(-1).id,calls.find(c=>c.op==="save").id);
  }
  assert.ok(html.includes('id="workspaceActions"'));
  console.log(desktop?"Desktop":"Web","passed");
}
test(false).then(()=>test(true)).catch(e=>{console.error(e);process.exitCode=1});
