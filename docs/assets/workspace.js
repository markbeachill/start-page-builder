const Workspace = (()=>{
  const el=id=>document.getElementById(id);
  const clone=structuredClone;
  const desktop=location.origin==="https://start-page.invalid"&&!!window.chrome?.webview;
  const requests=new Map();
  if(desktop)window.chrome.webview.addEventListener("message",({data})=>{
    const resolve=requests.get(data.ticket);
    if(resolve){requests.delete(data.ticket);resolve(data)}
  });
  const uid=()=>crypto.randomUUID().replaceAll("-","");
  const storage="spb-personal-v1";
  let folder="",library,personal=[],busy=false;
  const box=document.createElement("dialog");
  box.className="spb-manager";
  document.body.append(box);
  const act=(fn)=>async()=>{
    if(busy)return;
    busy=true;
    if(desktop)document.body.setAttribute("aria-busy","true");
    try{await fn()}catch(e){alert(e.message)}finally{
      busy=false;
      if(desktop)document.body.setAttribute("aria-busy","false");
    }
  };
  function button(label,fn,parent,secondary=false){
    const b=document.createElement("button");
    b.type="button";b.textContent=label;b.onclick=act(fn);
    if(secondary)b.className="secondary";
    parent.append(b);return b;
  }
  function row(title,note,parent=el("records")){
    const r=document.createElement("div");r.className="spb-record";
    const t=document.createElement("div");t.textContent=title;
    const n=document.createElement("small");n.textContent=note||"";
    t.append(n);r.append(t);parent.append(r);return r;
  }
  function page(title){
    box.className="spb-manager";
    box.innerHTML='<header><h2></h2><button aria-label="Close">Close</button></header><div id="bar"></div><div id="records"></div>';
    box.querySelector("h2").textContent=title;
    box.querySelector("button").onclick=()=>box.close();
    if(!box.open)box.showModal();
    return el("bar");
  }
  async function call(op,params={}){
    if(!desktop)throw Error("Open the Windows application to use local folders.");
    const ticket=uid();
    const data=await new Promise((resolve,reject)=>{
      requests.set(ticket,resolve);
      try{window.chrome.webview.postMessage({op,ticket,...(folder?{folder}:{}),...params})}
      catch(e){requests.delete(ticket);reject(e)}
    });
    if(data.error)throw Error(data.error);
    if(op==="preferences")folder=data.value.folder;
    return data.value;
  }
  function detach(){}
  function refresh(){saveToBrowser();renderAll();box.close()}
  function install(data){
    if(data.format!==1||!Array.isArray(data.items)||!data.items.length||!Array.isArray(data.themes))throw Error("Invalid library format");
    const ids=new Set();
    for(const t of data.items){
      if(!/^[\w-]+$/.test(t.code)||ids.has(t.code))throw Error("Invalid template code");
      ids.add(t.code);
      for(const s of t.data.sections){
        if(!s.id||ids.has(s.id))throw Error("Invalid section ID");
        ids.add(s.id);
        for(const l of s.links){
          if(!l.id||ids.has(l.id)||!/^https?:\/\//i.test(l.url))throw Error("Invalid library link");
          ids.add(l.id);
        }
      }
      normaliseFriendlyProject(t.data);
    }
    if(!ids.has("typical-uk-user"))throw Error("Missing default template");
    library=data;
    const select=el("templateSelect"),previous=select.value;
    select.replaceChildren();
    Object.keys(templateFiles).forEach(k=>delete templateFiles[k]);
    const groups=new Map();
    for(const t of data.items){
      const p=clone(t.data);
      for(const s of p.sections){
        s.origin={id:s.id,links:s.links.map(l=>l.id)};
        for(const l of s.links)l.origin={id:l.id,label:l.label,url:l.url};
      }
      templateFiles[t.code]=normaliseFriendlyProject(p);
      if(!groups.has(t.group)){
        const group=document.createElement("optgroup");group.label=t.group;groups.set(t.group,group);select.append(group);
      }
      groups.get(t.group).append(new Option(t.title,t.code));
    }
    if(templateFiles[previous])select.value=previous;
  }
  function allRecords(){
    const rows=[];
    for(const t of library.items){
      const p=templateFiles[t.code];
      rows.push({type:"Templates",name:t.title,data:p,note:t.group});
      for(const s of p.sections){
        rows.push({type:"Sections",name:s.name,data:s,note:t.title+" • "+s.links.length+" links"});
        for(const l of s.links)rows.push({type:"Links",name:l.label,data:l,note:t.title+" • "+l.url});
      }
    }
    return rows.concat(library.themes.map(data=>({type:"Themes",name:data.name,data,note:"Official palette"})),personal);
  }
  function use(item){
    const d=clone(item.data);
    switch(item.type){
      case "Templates":if(!confirm("Replace the current menu?"))return;{const name=project.filename;project=normaliseFriendlyProject(d);if(desktop)project.filename=name}break;
      case "Sections":project.sections.push({...d,column:null});break;
      case "Themes":project.colours=cleanColourStyle(d.colours);break;
      case "Links":{
        const s=project.sections[Number(el("into").value)];
        if(!s)throw Error("Add a section first.");s.links.push(d);break;
      }
    }
    project=normaliseFriendlyProject(project);refresh();setStatus("Applied "+item.name);
  }
  async function resourceStatus(){
    const next=await call("update");
    return {current:library.revision,next,newer:next.revision!==library.revision};
  }
  async function installResources(next){
    const old=library;
    try{install(next);await call("install",{data:next})}catch(e){install(old);throw e}
  }
  async function update(showReview=false){
    const next=await call("update");
    if(next.revision===library.revision)return alert("Resources are up to date.");
    if(!confirm("Install resources "+next.revision+"? Your pages and personal resources will stay unchanged."))return;
    const old=library;
    try{install(next);await call("install",{data:next})}catch(e){install(old);throw e}
    if(showReview)review();else alert("Resources updated. Review link changes when editing a page.");
  }
  function browse(){
    const bar=page("Resources");
    bar.innerHTML='<select id="kind" aria-label="Type"><option>Sections</option><option>Links</option><option>Templates</option><option>Themes</option><option>My resources</option></select><input type="search" id="filter" placeholder="Search names, sites or templates" aria-label="Search resources"><label id="intoLabel">Add links to <select id="into"></select></label>';
    project.sections.forEach((s,i)=>el("into").add(new Option(s.name,i)));
    button("Save to my resources",keep,bar,true);
    button("Review link changes",review,bar,true);
    if(desktop)button("Check for updates",()=>Desktop.updates(),bar);
    const items=allRecords();
    function draw(){
      const k=el("kind").value,q=el("filter").value.toLowerCase();
      el("intoLabel").hidden=k!=="Links"&&k!=="My resources";
      const matches=items.filter(x=>(k==="My resources"?x.personal:x.type===k)&&(x.name+" "+x.note).toLowerCase().includes(q));
      el("records").replaceChildren();
      row(matches.length+" results","Resources "+library.revision+" • "+(desktop?"Local folders":"Personal items saved in this browser"));
      let offset=0;
      function more(){
        for(const t of matches.slice(offset,offset+60)){
          const r=row(t.name,(t.personal?"My "+t.type+" • ":"")+t.note);
          button(t.type==="Templates"?"Open":t.type==="Themes"?"Apply":"Add",()=>use(t),r);
        }
        offset+=60;
        if(offset<matches.length){const next=button("Show more",()=>{next.remove();more()},el("records"),true)}
      }
      more();
    }
    el("kind").onchange=el("filter").oninput=draw;draw();el("filter").focus();
  }
  function keep(){
    const bar=page("Save to my resources");
    button("Back",browse,bar,true);
    function choice(type,name,data,note){
      const r=row(name,type+" • "+note);
      button("Save",async()=>{
        const label=prompt("Library name",name);if(!label)return;
        const item={type,name:label,data:clone(data),personal:true,note};
        if(desktop)await call("keep",{type,data:item});
        else localStorage.setItem(storage,JSON.stringify([...personal,item]));
        personal.push(item);browse();el("kind").value="My resources";el("kind").onchange();
      },r);
    }
    choice("Templates",project.title,project,"Complete menu");
    choice("Themes",project.colours,{colours:project.colours},"Colour palette");
    for(const s of project.sections){
      choice("Sections",s.name,s,s.links.length+" links");
      for(const l of s.links)choice("Links",l.label,l,l.url);
    }
  }
  function review(){
    const bar=page("Review official links");
    button("Resources",browse,bar,true);
    const sections=new Map(),links=new Map(),selected=[];
    for(const p of Object.values(templateFiles))for(const s of p.sections){
      sections.set(s.origin.id,s);for(const l of s.links)links.set(l.origin.id,l);
    }
    function offer(label,note,apply){
      const r=row(label,note),check=document.createElement("input");
      check.type="checkbox";check.setAttribute("aria-label",label);r.prepend(check);
      selected.push(()=>{if(check.checked)apply()});
    }
    for(const s of project.sections){
      const current=sections.get(s.origin?.id);
      if(current)for(const l of current.links){
        if(!s.origin.links.includes(l.origin.id)&&!s.links.some(x=>x.origin?.id===l.origin.id))
          offer("Add "+l.label,s.name+" • "+l.url,()=>{s.links.push(clone(l));s.origin.links.push(l.origin.id)});
      }
      for(const l of s.links){
        if(!l.origin)continue;
        const next=links.get(l.origin.id);
        if(!next){offer("Remove discontinued link? "+l.label,s.name+" • "+l.url,()=>s.links.splice(s.links.indexOf(l),1));continue}
        for(const field of ["url","label"])if(next[field]!==l.origin[field]&&l[field]!==next[field]){
          if(l[field]!==l.origin[field])row("Personal edit preserved • "+l.label,"Official "+field+": "+next[field]);
          else offer(s.name+" • "+l.label,l[field]+" → "+next[field],()=>{l[field]=l.origin[field]=next[field]});
        }
      }
    }
    if(!selected.length)row("No outstanding changes","Only links added from a tracked library can be compared.");
    else button("Apply selected",async()=>{
      if(desktop)await Desktop.save(false);else localStorage.setItem("spb-before-update",JSON.stringify(project));
      selected.forEach(apply=>apply());refresh();if(desktop)await Desktop.save(false);
    },bar);
  }
  async function start(){
    const actions=el("workspaceActions");
    if(desktop)document.documentElement.classList.add("windows");
    else {
      button("Resources",browse,actions);
      button("Preview in browser",()=>{
        const url=URL.createObjectURL(new Blob([exportClassicStandaloneHtml(getCurrentState())],{type:"text/html"}));
        window.open(url,"_blank","noopener,noreferrer");setTimeout(()=>URL.revokeObjectURL(url),120000);
      },actions,true);
      const a=document.createElement("a");a.href="windows.html";a.textContent="Windows app";actions.append(a);
    }
    try{
      if(desktop)install(await call("library"));
      else install(await (await fetch("library.json",{cache:"no-cache"})).json());
    }catch(e){
      if(!desktop)throw e;
      install(await (await fetch("library.json")).json());alert("Using bundled library. "+e.message);
    }
    if(desktop)setSearchPrefs((await call("preferences")).search);else loadStoredSearchPrefs();
    initialiseEvents();
    if(!desktop)await loadTemplate(false);
    personal=desktop?await call("personal"):JSON.parse(localStorage.getItem(storage)||"[]");
    if(desktop)await Desktop.start({el,act,box,button,page,row,call,browse,uid,update,resourceStatus,installResources,resources:()=>library.items.map(t=>({id:t.code,data:templateFiles[t.code]}))});
  }
    return {start,detach,desktop,preferences:params=>call("preferences",params),exportFile:(content,filename)=>call("export",{content,filename}),track:()=>{if(desktop)Desktop.track()},imported:()=>{if(desktop)Desktop.imported()}};
})();
Workspace.start().catch(e=>{setStatus("Unable to load workspace: "+e.message);if(Workspace.desktop)alert(e.message)});
