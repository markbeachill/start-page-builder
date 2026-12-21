// Only embedded in the disposable test host. Native folder selection uses a fixed test folder.
(async()=>{
  const pause=()=>new Promise(resolve=>setTimeout(resolve,35));
  const get=s=>document.querySelector(s);
  const click=async text=>{
    const scope=get("dialog[open]")||document;
    const button=Array.from(scope.querySelectorAll("button")).find(b=>b.textContent===text&&b.getClientRects().length);
    if(!button||button.disabled)throw Error("Unavailable: "+text);
    button.click();
    do{await pause()}while(document.body.getAttribute("aria-busy")==="true");
  };
  function fill(selector,value){
    const input=get(selector);input.value=value;input.dispatchEvent(new Event("input",{bubbles:true}));
  }
  await click("+ New page");await click("Use template");
  fill("#titleInput","First save");
  await click("Preview in browser");await click("Save");
  await click("Resources");await click("Add");await click("Undo");await click("Redo");await click("Save");
  await click("← My pages");await click("Publish");await click("Add location");
  await click("Browse…");fill(".location-fields input:not([readonly])","index (1).html");
  await click("Save location");
  await click("Edit location");
  if(!get(".exact-path").textContent.endsWith("index (1).html"))throw Error("Wrong path in edit dialogue");
  fill(".location-fields input:not([readonly])","index.html");
  if(!get(".exact-path").textContent.endsWith("index.html"))throw Error("No exact path");
  await click("Save location");await click("Publish selected");
  if(!get("#records").textContent.includes("Published"))throw Error(get("#records").textContent);
  await click("Done");await click("Edit");fill("#titleInput","Second save");
  await click("Save");await click("← My pages");await click("Publish");await click("Publish selected");
  if(!get("#records").textContent.includes("Published"))throw Error(get("#records").textContent);
  await click("Done");await click("More…");await click("Backups");await click("Review in editor");
  await click("← My pages");await click("Discard");
  window.testResult="pass";
})().catch(error=>window.testResult=String(error));