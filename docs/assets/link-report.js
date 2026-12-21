// Shared by WebView2 and the public catalogue report. No network or filesystem calls.
const LinkReport=(()=>{
  const skipped=["Local file","Skipped","Non-public","Unsupported","Ignored"];
  const successful=["Working","Slow","Moved","Temporary redirect"];
  function group(status){
    if(!status||status==="Unchecked")return "Unchecked";
    if(status==="Working")return "Working";
    if(["Missing","Invalid URL"].includes(status))return "Broken";
    if(["Moved","Temporary redirect"].includes(status))return "Redirects";
    return skipped.includes(status)?"Skipped":"Review";
  }
  function inventory(pages,includeExcluded=false){
    const map=new Map();
    for(const page of pages)page.data.sections.forEach((section,si)=>{
      section.links.forEach((link,li)=>{
        const excluded=section.included===false||link.included===false;
        if(!includeExcluded&&excluded)return;
        const url=String(link.url||"");
        if(!map.has(url))map.set(url,{url,uses:[]});
        map.get(url).uses.push({page,si,li,excluded,section:section.name,label:link.label});
      });
    });
    return [...map.values()];
  }
  function record(old,result){
    const ok=successful.includes(result.status);
    const failures=ok?0:skipped.includes(result.status)?old?.failures||0:(old?.failures||0)+1;
    return {...result,failures,lastSuccess:ok?result.checkedAt:old?.lastSuccess,
      firstFailure:failures?old?.firstFailure||result.checkedAt:null,
      history:[...(old?.history||[]),[result.checkedAt,result.status,result.code,result.ms]].slice(-10)};
  }
  function rows(items){
    return items.map(({url,uses,result:r})=>({
      url,status:r?.status||"Unchecked",http:r?.code||"",final:r?.final||"",milliseconds:r?.ms??"",
      checked:r?.checkedAt||"",lastSuccess:r?.lastSuccess||"",firstFailure:r?.firstFailure||"",
      failures:r?.failures||0,occurrences:uses.length,locations:uses.map(u=>
        [u.page.data.title,u.page.data.filename,u.section,u.label,u.excluded?"excluded":""].filter(Boolean).join(" / ")).join(" | ")
    }));
  }
  const esc=s=>String(s).replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;").replaceAll('"',"&quot;");
  function cell(value){
    const s=String(value);
    return '"'+(/^\s*[=+@-]|^[\t\r\n]/.test(s)?"'":"")+s.replaceAll('"','""')+'"';
  }
  function exportText(items,type){
    const data=rows(items),headers=Object.keys(data[0]||{url:"",status:""});
    if(type==="json")return JSON.stringify(data,null,2);
    if(type==="csv")return "\uFEFF"+[headers,...data.map(r=>Object.values(r))].map(r=>r.map(cell).join(",")).join("\r\n");
    const link=url=>/^https?:\/\//i.test(url)?'<a rel="noreferrer noopener" target="_blank" href="'+esc(url)+'">'+esc(url)+'</a>':esc(url);
    return '<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Link report</title>'+
      '<style>body{font:15px/1.5 system-ui;color:#18394b;margin:4%}table{border-collapse:collapse;width:100%}td,th{padding:12px;vertical-align:top;text-align:left;border-bottom:1px solid #dbe5ec;overflow-wrap:anywhere}th{background:#143349;color:white;cursor:pointer}input,select{padding:9px;margin:0 10px 15px 0}a{color:#006858}small{display:block}summary{cursor:pointer}</style>'+
      '<h1>Link report</h1><p>'+data.length+' unique addresses · '+new Date().toISOString().slice(0,10)+' · Restricted, slow or unreachable addresses need manual review.</p>'+
      '<input id="search" placeholder="Find a page or address" aria-label="Search"><select id="status" aria-label="Filter"><option value="">All results</option>'+
      [...new Set(data.map(r=>r.status))].sort().map(s=>'<option>'+esc(s)+'</option>').join("")+'</select>'+
      '<table><thead><tr><th>Result</th><th>Address and destination</th><th>Locations</th><th>Checked (UTC)</th></tr></thead><tbody>'+
      data.map(r=>'<tr data-status="'+esc(r.status)+'"><td>'+esc(r.status)+' '+esc(r.http)+'<small>'+(r.milliseconds!==""?r.milliseconds+' ms':'')+'</small></td><td>'+link(r.url)+(r.final&&r.final!==r.url?'<br>→ '+link(r.final):'')+'</td><td><details><summary>'+r.occurrences+' uses</summary>'+esc(r.locations)+'</details></td><td>'+esc(r.checked)+'<small>Failures in a row '+r.failures+'</small></td></tr>').join("")+
      '</tbody></table><script>const q=document.querySelector("#search"),s=document.querySelector("#status"),b=document.querySelector("tbody");function filter(){for(const r of b.rows)r.hidden=(s.value&&r.dataset.status!==s.value)||!r.textContent.toLowerCase().includes(q.value.toLowerCase())}q.oninput=s.onchange=filter;document.querySelectorAll("th").forEach((t,i)=>{let dir=1;t.onclick=()=>{b.append(...Array.from(b.rows).sort((x,y)=>dir*x.cells[i].textContent.localeCompare(y.cells[i].textContent,undefined,{numeric:true})));dir=-dir}})</script></html>';
  }
  function update(data,uses,from,to){
    const copy=structuredClone(data);
    for(const u of [...uses].sort((a,b)=>b.li-a.li)){
      const link=copy.sections[u.si]?.links[u.li];
      if(!link||link.url!==from)throw Error("Page changed. Reopen Link Manager.");
      if(to===null)copy.sections[u.si].links.splice(u.li,1);
      else link.url=to;
    }
    return copy;
  }
  return {group,inventory,record,rows,exportText,update};
})();
if(typeof module!=="undefined")module.exports=LinkReport;
