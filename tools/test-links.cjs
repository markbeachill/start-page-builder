const assert=require('node:assert/strict');
const r=require('../docs/assets/link-report.js');
const page={id:"home",data:{title:'=2+2',filename:"index.html",sections:[{name:'<script>bad()</script>',links:[
  {label:"Music",url:"https://example.org/",colour:"red",origin:{id:"a"}},{label:"Video",url:"https://example.org/"},
  {label:"Other",url:"file:///offline",included:false}]}]}};
const list=r.inventory([page,structuredClone(page)]);
assert.equal(list.length,1);assert.equal(list[0].uses.length,4);
assert.equal(r.inventory([page],true).length,2);
const next=r.update(page.data,[list[0].uses[0]],list[0].url,"https://example.net/");
assert.equal(next.sections[0].links[0].url,"https://example.net/");
assert.deepEqual(next.sections[0].links[0].origin,{id:"a"});
assert.equal(next.sections[0].links[0].colour,"red");
assert.equal(next.sections[0].links[1].url,list[0].url);
assert.equal(page.data.sections[0].links[0].url,list[0].url);
assert.throws(()=>r.update(next,[list[0].uses[0]],list[0].url,"https://example.net/"));
const removed=r.update(page.data,list[0].uses.slice(0,2),list[0].url,null);
assert.deepEqual(removed.sections[0].links,[page.data.sections[0].links[2]]);
assert.equal(page.data.sections[0].links.length,3);
assert.throws(()=>r.update(next,[list[0].uses[0]],list[0].url,null));
assert.equal(r.group("Missing"),"Broken");
assert.equal(r.group("Restricted"),"Review");
assert.equal(r.group("Unchecked"),"Unchecked");
assert.equal(r.group("Temporary redirect"),"Redirects");
const good=r.record(null,{status:"Working",checkedAt:"2026-01-01"});
const failed=r.record(good,{status:"Missing",checkedAt:"2026-01-02"});
const again=r.record(failed,{status:"Timeout",checkedAt:"2026-01-03"});
assert.equal(again.failures,2);assert.equal(again.lastSuccess,good.checkedAt);
assert.equal(again.firstFailure,failed.checkedAt);
assert.equal(r.record(again,{status:"Working",checkedAt:"2026-01-04"}).failures,0);
list[0].result=again;
assert.ok(r.exportText(list,"csv").includes("'=2+2"));
assert.ok(!r.exportText(list,"html").includes("<script>bad()"));
assert.equal(JSON.parse(r.exportText(list,"json"))[0].occurrences,4);
console.log("Inventory, selected replacements, history and export tests passed");

const target='https://example.org/article';
function deep(page,old=null,final=target){
  return r.record(old,{url:target,final,code:200,status:'Working',checkedAt:'2026-12-21',render:JSON.stringify(page)});
}
const initial=deep({title:'Grammar Genie',heading:'Grammar Genie'});
assert.equal(initial.status,'Working');
const gone=deep({title:'Not Found - Docs',heading:'Page not found'},initial);
assert.equal(gone.status,'Possible missing page');
assert.equal(r.group(gone.status),'Review');
const quick=r.record(gone,{status:'Working',code:200,checkedAt:'2026-12-22'});
assert.equal(quick.status,gone.status);
assert.equal(deep({title:'Grammar Genie'},quick).status,'Working');
assert.equal(deep({title:'Buy a domain'},initial).status,'Title changed');
assert.equal(deep({title:'Home'},null,'https://example.org/').status,'Homepage redirect');
assert.equal(deep({password:true}).status,'Possible login');
assert.equal(deep({message:'This resource has been removed'}).status,'Possible missing page');
assert.equal(deep({empty:true}).status,'Incomplete check');
assert.equal(deep({partial:true}).status,'Incomplete check');
assert.equal(deep({heading:'Access denied'}).status,'Access check');
for(const format of ['html','csv','json'])assert.match(r.exportText([{...list[0],result:gone}],format),/Page not found/);
console.log("Deep Check evidence, persistence and exports passed");
