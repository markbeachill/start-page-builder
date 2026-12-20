const Workspace = (()=>{
  const el=id=>document.getElementById(id);
  const clone=structuredClone;
  const desktop=location.hostname==="127.0.0.1" && /^#[a-f0-9]{64}$/.test(location.hash);
  const token=desktop?location.hash.slice(1):"";
  const uid=()=>crypto.randomUUID().replaceAll("-","");
  const storage="spb-personal-v1";
  let id="",version="",baseline="",library,personal=[],busy=false;
  const box=document.createElement("dialog");
  box.className="spb-manager";
  document.body.append(box);
  const act=(fn)=>async()=>{
    if(busy)return;
    busy=true;
    try{await fn()}catch(e){alert(e.message)}finally{busy=false}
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
    box.innerHTML='<header><h2></h2><button aria-label="Close">Close</button></header><div id="bar"></div><div id="records"></div>';
    box.querySelector("h2").textContent=title;
    box.querySelector("button").onclick=()=>box.close();
    if(!box.open)box.showModal();
    return el("bar");
  }
  async function call(op,params={}){
    if(!desktop)throw Error("Open the Windows application to use local folders.");
    const res=await fetch("/api",{method:"POST",headers:{"X-Builder":token,"Content-Type":"application/json"},body:JSON.stringify({op,id,...params})});
    if(!res.ok)throw Error("Reopen the Windows application.");
    const data=await res.json();
    if(data.error)throw Error(data.error);
    return data.value;
  }
  function detach(){id=version=baseline="";document.title="Start Page Builder"}
  function changed(){return JSON.stringify(project)!==baseline}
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
  async function save(copy=false){
    const next=copy||!id?uid():id;
    const data=clone(project);
    if(copy){
      const name=prompt("Name for this copy",data.title+" copy");
      if(!name)return;data.title=name;
    }
    const newVersion=await call("save",{data,id:next,version:copy?"":version});
    if(copy){project=data;renderAll()}
    version=newVersion;id=next;baseline=JSON.stringify(data);
    document.title=data.title+" · Start Page Builder";
    setStatus("Saved project • "+data.title);
  }
  async function menus(){
    const bar=page("My menus");
    button("Save current",async()=>{await save();await menus()},bar);
    button("Save a copy",async()=>{await save(true);await menus()},bar,true);
    button("New blank menu",()=>{if(confirm("Replace the editor contents?")){detach();project=clone(templateFiles.blank);refresh()}},bar,true);
    button("Open folders",()=>call("folders"),bar,true);
    const list=await call("list");
    if(!list.length)row("No saved menus yet","Save the current menu to give it its own project and destinations.");
    for(const m of list.sort((a,b)=>b.updated.localeCompare(a.updated))){
      const dest=Object.values(await call("targets",{id:m.id}));
      const info=dest.length+" destinations • "+m.updated.replace("T"," ")+" • "+(dest.length?dest.every(d=>d.version===m.version)?"Deployed":"Check deployment":"Draft");
      const r=row(m.data.title+(id===m.id?" · open":""),info);
      function open(){
        if(changed()&&!confirm("Replace the current editor contents? Save first to keep changes."))return false;
        id=m.id;version=m.version;project=normaliseFriendlyProject(m.data);
        baseline=JSON.stringify(project);document.title=project.title+" · Start Page Builder";refresh();return true;
      }
      button("Open",open,r);
      button("Deploy…",async()=>{if(open())await destinations()},r,true);
    }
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
      case "Templates":if(!confirm("Replace the current menu?"))return;detach();project=normaliseFriendlyProject(d);break;
      case "Sections":project.sections.push({...d,column:null});break;
      case "Themes":project.colours=cleanColourStyle(d.colours);break;
      case "Links":{
        const s=project.sections[Number(el("into").value)];
        if(!s)throw Error("Add a section first.");s.links.push(d);break;
      }
    }
    project=normaliseFriendlyProject(project);refresh();setStatus("Applied "+item.name);
  }
  function browse(){
    const bar=page("Library");
    bar.innerHTML='<select id="kind" aria-label="Type"><option>Sections</option><option>Links</option><option>Templates</option><option>Themes</option><option>My library</option></select><input type="search" id="filter" placeholder="Search names, sites or templates" aria-label="Search library"><label id="intoLabel">Add links to <select id="into"></select></label>';
    project.sections.forEach((s,i)=>el("into").add(new Option(s.name,i)));
    button("Save to my library",keep,bar,true);
    button("Review link changes",review,bar,true);
    if(desktop)button("Check for updates",async()=>{
      const next=await call("update");
      if(next.revision===library.revision)return alert("Library is current.");
      if(!confirm("Replace official content with revision "+next.revision+"? Personal items and projects stay unchanged."))return;
      const old=library;
      try{install(next);await call("install",{data:next})}catch(e){install(old);throw e}
      review();
    },bar);
    const items=allRecords();
    function draw(){
      const k=el("kind").value,q=el("filter").value.toLowerCase();
      el("intoLabel").hidden=k!=="Links"&&k!=="My library";
      const matches=items.filter(x=>(k==="My library"?x.personal:x.type===k)&&(x.name+" "+x.note).toLowerCase().includes(q));
      el("records").replaceChildren();
      row(matches.length+" results","Library "+library.revision+" • "+(desktop?"Local folders":"Personal items saved in this browser"));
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
    const bar=page("Save to my library");
    button("Back",browse,bar,true);
    function choice(type,name,data,note){
      const r=row(name,type+" • "+note);
      button("Save",async()=>{
        const label=prompt("Library name",name);if(!label)return;
        const item={type,name:label,data:clone(data),personal:true,note};
        if(desktop)await call("keep",{type,data:item});
        else localStorage.setItem(storage,JSON.stringify([...personal,item]));
        personal.push(item);browse();el("kind").value="My library";el("kind").onchange();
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
    button("Library",browse,bar,true);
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
      if(desktop)await save();else localStorage.setItem("spb-before-update",JSON.stringify(project));
      selected.forEach(apply=>apply());refresh();if(desktop)await save();
    },bar);
  }
  async function destinations(){
    if(!id||changed()){
      if(!confirm("Save this menu before managing destinations?"))return;
      await save();
    }
    const targets=await call("targets"),bar=page("Deploy • "+project.title);
    bar.innerHTML='<select id="method" aria-label="Destination type"><option value="copy">File / OneDrive / network / USB</option><option value="commit">Local Git • commit only</option><option value="push">Local Git • commit and push</option><option value="github">GitHub • direct via gh</option></select>';
    button("Add destination",async()=>{
      const kind=el("method").value,params={kind};
      if(kind==="github"){
        params.repo=prompt("GitHub owner/repository (requires gh auth login)");if(!params.repo)return;
        params.branch=prompt("Existing branch","main");if(!params.branch)return;
        params.path=prompt("HTML path in repository","docs/index.html");if(!params.path)return;
      }
      await call("add",params);await destinations();
    },bar);
    const entries=Object.entries(targets),checks=[];
    if(!entries.length)row("Choose an existing location or a new HTML file","Adding a destination does not write anything there. Each changed file needs confirmation when you deploy.");
    async function send(keys,op="deploy"){
      if(!keys.length)return alert("Select one or more destinations.");
      const html=exportClassicStandaloneHtml(getCurrentState());
      for(const key of keys){
        try{await call(op,{key,html,version})}catch(e){alert(targets[key].path+" • "+e.message)}
      }
      await destinations();
    }
    if(entries.length){
      button("Deploy selected",()=>send(checks.filter(c=>c.checked).map(c=>c.value)),bar);
      button("Deploy all",()=>send(entries.map(([k])=>k)),bar,true);
      button("History folder",()=>call("folders"),bar,true);
    }
    for(const [key,d] of entries){
      const r=row((d.repo?d.repo+" / ":"")+d.path,d.kind+" "+(d.branch||"")+" • "+(d.result||"Never deployed")+" "+(d.time||"")+(d.version===version?" • saved version":" • pending"));
      const c=document.createElement("input");c.type="checkbox";c.value=key;c.setAttribute("aria-label",d.path);checks.push(c);r.prepend(c);
      button("Deploy",()=>send([key]),r);
      if(d.backup)button("Undo",()=>send([key],"rollback"),r,true);
      button("Forget",async()=>{if(confirm("Forget this destination? The file stays in place.")){await call("remove",{key});await destinations()}},r,true);
    }
  }
  async function start(){
    if(desktop){
      document.querySelector(".site-nav").hidden=true;
      document.querySelector(".site-nav").style.display="none";
      window.addEventListener("beforeunload",e=>{if(changed()){e.preventDefault();e.returnValue=""}});
    }
    const actions=el("workspaceActions");
    if(desktop){
      button("My menus",menus,actions);
      button("Save project",()=>save(),actions);
    }
    button("Library",browse,actions);
    if(desktop)button("Deploy…",destinations,actions);
    else {
      const a=document.createElement("a");a.href="windows.html";a.textContent="Windows app";actions.append(a);
    }
    try{
      if(desktop)install(await call("library"));
      else install(await (await fetch("library.json",{cache:"no-cache"})).json());
    }catch(e){
      if(!desktop)throw e;
      install(await (await fetch("library.json")).json());alert("Using bundled library. "+e.message);
    }
    initialiseEvents();await loadTemplate(false);baseline=JSON.stringify(project);
    personal=desktop?await call("personal"):JSON.parse(localStorage.getItem(storage)||"[]");
  }
  return {start,detach};
})();
Workspace.start().catch(e=>setStatus("Unable to load workspace: "+e.message));
