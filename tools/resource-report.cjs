const R=require("../docs/assets/link-report");
const fs=require("node:fs");
const pages=require("../docs/library.json").items.map(t=>({id:t.code,data:t.data}));
const inventory=R.inventory(pages,true);
const mode=process.argv[2];
fs.mkdirSync("build",{recursive:true});
if(mode==="prepare"||mode==="sample"){
  const urls=inventory.map(x=>x.url);
  fs.writeFileSync("build/resource-urls.json",JSON.stringify(mode==="sample"?[urls[0],"https://github.com/","https://127.0.0.1/","file:///missing.html"]:urls));
}else{
  const rows=require("../build/resource-results.json");
  const byUrl=new Map(rows.map(r=>[r.url,r]));
  const sample=mode==="verify-sample";
  if(sample){
    if(byUrl.get("https://127.0.0.1/")?.status!=="Non-public"||byUrl.get("file:///missing.html")?.status!=="Local file")throw Error("Skipped links policy failed");
    console.log(rows.map(r=>[r.status,r.code,r.ms]));
    if(!rows.some(r=>r.code>0))throw Error("No public server replied to either sample request.");
  }
  const selected=inventory.filter(item=>byUrl.has(item.url));
  if(!sample&&selected.length!==inventory.length)throw Error("Incomplete inventory");
  const groups={};
  for(const item of selected){
    item.result=byUrl.get(item.url);
    const group=R.group(item.result.status);groups[group]=(groups[group]||0)+1;
  }
  fs.mkdirSync("build/reports",{recursive:true});
  for(const type of ["html","csv","json"])fs.writeFileSync("build/reports/Resource-links."+type,R.exportText(selected,type));
  const summary=["## Public resource check",selected.length+" unique addresses",...Object.entries(groups).map(([k,n])=>"- "+k+" — "+n),"Download the reports to review results. No template has been changed."].join("\n\n");
  console.log(summary);
  if(process.env.GITHUB_STEP_SUMMARY)fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY,summary+"\n");
}
