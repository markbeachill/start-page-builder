// Exercise the packaged resources and file API against a disposable library.
const {spawn}=require("node:child_process");
const {once}=require("node:events");
const {createInterface}=require("node:readline");
const {chromium}=require("playwright-core");
const assert=require("node:assert/strict");
async function main(){
  const child=spawn("build/UiTest.exe",[],{stdio:["ignore","pipe","inherit"]});
  let browser;
  try{
    const lines=createInterface({input:child.stdout});
    const [url]=await Promise.race([once(lines,"line"),once(child,"exit").then(()=>{throw Error("Launcher stopped")})]);
    browser=await chromium.launch({channel:"msedge"});
    const page=await browser.newPage();
    const errors=[];
    page.on("pageerror",e=>errors.push(e.message));
    page.on("dialog",d=>{
      if(d.type()==="alert")errors.push(d.message());
      return d.accept(d.type()==="prompt"?"Example.html":undefined);
    });
    page.setDefaultTimeout(10000);
    const ready=async()=>{
      await page.locator('body[aria-busy="false"]').waitFor();
      assert.deepEqual(errors,[]);
    };
    const click=async name=>{
      await page.getByRole("button",{name,exact:true}).click();
      await ready();
    };
    await page.goto(url);
    await page.getByRole("heading",{name:"My Start Pages"}).waitFor();
    await click("+ New page");await click("Use template");
    await page.getByText("Appearance",{exact:true}).click();
    await page.locator("#titleInput").fill("Test page");
    await click("Preview in browser");
    await page.waitForLoadState("networkidle");
    await click("Save");
    await page.getByText("Saved • Example.html",{exact:true}).waitFor();
    await click("Resources");
    await page.getByRole("dialog").getByRole("button",{name:"Add",exact:true}).first().click();
    await ready();await click("Undo");await click("Redo");await click("Save");
    await page.waitForLoadState("networkidle");
    await click("← My pages");await page.getByRole("heading",{name:"My Start Pages"}).waitFor();await click("Edit");
    assert.equal(await page.locator("#titleInput").inputValue(),"Test page");
    await click("← My pages");await click("Publish");
    await page.getByRole("button",{name:"Add location"}).waitFor();
    await click("Done");await click("More…");await click("Backups");
    await click("Review in editor");await click("← My pages");
    await click("Discard");
    assert.deepEqual(errors,[]);
    console.log("Windows page lifecycle passed");
  }finally{if(browser)await browser.close();child.kill()}
}
main().catch(e=>{console.error(e);process.exitCode=1});
