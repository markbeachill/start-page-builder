const fs = require("node:fs");
const {createHash} = require("node:crypto");
const {htmlFromProject} = require("../docs/assets/start-page-renderer");
const read = p => JSON.parse(fs.readFileSync("docs/" + p, "utf8").replace(/^\uFEFF/,""));
const featured = {
  "typical-uk-user":"Typical UK User", "typical-us-consumer":"Typical US User",
  workplace:"Workplace", "software-developer":"Software Developer", blank:"Blank"
};
const catalog = [
  ...Object.entries(featured).map(([code,title])=>({code,title,section:"Featured",template:"templates/"+code+".json"})),
  ...read("templates/catalog.json").filter(t=>t.available)
];
const ids = new Set();
function unique(id){
  if(ids.has(id)) throw Error("Duplicate library ID: "+id);
  ids.add(id);
  return id;
}
function slug(name){return name.toLowerCase().replace(/[^a-z0-9]+/g,"-")}
const items = catalog.map(({code,title,section,country,template})=>{
  if(!/^templates\/[\w-]+\.json$/.test(template)) throw Error(template);
  const data=read(template);
  unique(code);
  for(const s of data.sections){
    const base=code+"/"+(s.id||slug(s.name));
    s.id=unique(base);
    const counts=new Map();
    for(const l of s.links){
      if(!/^https?:\/\//i.test(l.url)) throw Error("Invalid URL in "+code+": "+l.url);
      const key=l.id||slug(l.label);
      const n=(counts.get(key)||0)+1;
      counts.set(key,n);
      l.id=unique(base+"/"+key+(n>1?"-"+n:""));
    }
  }
  if(!htmlFromProject(data).includes("spb-menu-config")) throw Error(code);
  return {code,title:title+(country?" ("+country+")":""),group:section,data};
});
const themes=[{name:"Classic",colours:"primary"},{name:"Pastel",colours:"pastel"}];
const revision=createHash("sha256").update(JSON.stringify({items,themes})).digest("hex").slice(0,16);
const body=JSON.stringify({format:1,revision,items,themes})+"\n";
const file="docs/library.json";
if(process.argv.includes("--check")){
  if(fs.readFileSync(file,"utf8").trim()!==body.trim()) throw Error("Run node tools/build-library.js");
}else fs.writeFileSync(file,body);
console.log(items.length+" templates, "+ids.size+" records, revision "+revision);
