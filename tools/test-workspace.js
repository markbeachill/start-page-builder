// Exercise both storage modes without a browser dependency.
const fs=require("node:fs"),vm=require("node:vm"),assert=require("node:assert/strict");
const library=JSON.parse(fs.readFileSync("docs/library.json"));
const html=fs.readFileSync("docs/builder.html","utf8");
const scripts=["start-page-renderer","builder-editor","workspace"].map(s=>fs.readFileSync("docs/assets/"+s+".js","utf8"));
class Element {
  constructor(){this.children=[];this.style={};this.classList={toggle(){},add(){},remove(){}};this.dataset={};this.value=""}
  addEventListener(event,fn){this["on"+event]=fn}
  querySelectorAll(){return []}
  querySelector(){return new Element()}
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
  document.createElement=()=>new Element();document.body=new Element();
  const ctx=vm.createContext({console,document,structuredClone,crypto,URLSearchParams,Option:Element,
    location:{hostname:desktop?"127.0.0.1":"example.org",hash:desktop?"#"+"c".repeat(64):"",search:"?template=workplace"},
    localStorage:{getItem:()=>null,setItem(){}},requestAnimationFrame:fn=>fn(),setTimeout,
    confirm:()=>true,alert:m=>{throw Error(m)},addEventListener(){},
    fetch:async(url,options)=>{
      if(url==="library.json")return {json:async()=>library};
      const body=JSON.parse(options.body);calls.push(body);
      return {ok:true,json:async()=>({value:({library,personal:[],targets:{},save:"saved"})[body.op]})};
    }});
  ctx.window=ctx;
  for(const script of scripts)vm.runInContext(script,ctx);
  await new Promise(r=>setImmediate(r));
  const run=s=>vm.runInContext(s,ctx);
  assert.equal(run("Object.keys(templateFiles).length"),45,nodes.status?.textContent);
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
    await nodes.workspaceActions.children.find(b=>b.textContent==="Save project").onclick();
    await nodes.workspaceActions.children.find(b=>b.textContent==="Deploy…").onclick();
    assert.equal(calls.at(-1).op,"targets");
    assert.equal(calls.at(-1).id,calls.at(-2).id);
  }
  assert.ok(html.includes('id="workspaceActions"'));
  console.log(desktop?"Desktop":"Web","passed");
}
test(false).then(()=>test(true)).catch(e=>{console.error(e);process.exitCode=1});
