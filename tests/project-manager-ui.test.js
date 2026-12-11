import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
const read = path => readFile(new URL(path, import.meta.url), "utf8");

test("project manager matches the desktop reference structure", async () => {
 const html=await read("../projects.html"), css=await read("../css/project-manager.css");
 for(const id of ["pmSidebar","pmProjectGrid","pmDetails","pmProfileMenu","pmSearch","pmSort","pmMobileProfile"]) assert.ok(html.includes(id), "missing "+id);
 assert.ok(html.includes("class=\"pm-bottom-nav\""));
 assert.match(css,/grid-template-columns:minmax\(0,1fr\) 340px/);
 assert.match(css,/\.pm-benefits/);
});
test("mobile project manager uses drawer, stacked cards and fixed five-item navigation", async()=>{
 const html=await read("../projects.html"),css=await read("../css/project-manager.css");
 assert.match(html,/pmMenuOpen/);assert.match(html,/pmMobileProfile/);
 assert.match(css,/\.pm-bottom-nav\{position:fixed/);
 assert.match(css,/@media\(max-width:950px\)/);
 assert.match(css,/@media\(max-width:520px\)/);
});
test("project manager uses existing local IndexedDB project repository",async()=>{
 const js=await read("../js/projectManagerPage.js");
 for(const fn of ["listProjects","loadProject","deleteProject"]) assert.ok(js.includes(fn));
 assert.match(js,/stl-studio-project-favorites-v1/);
});
test("selected local project can be handed back to its Studio editor",async()=>{
 const page=await read("../js/projectManagerPage.js"),shell=await read("../js/appShell.js");
 assert.match(page,/projectId=/);
 assert.match(shell,/requestedProjectId/);
 assert.match(shell,/this\.openProject\(requestedProjectId\)/);
});
test("account destinations clearly disclose unavailable backend services",async()=>{
 const html=await read("../projects.html"),js=await read("../js/projectManagerPage.js");
 for(const key of ["profile","settings","storage","subscription","security"]) assert.ok(html.includes('data-account-page="'+key+'"'));
 assert.match(js,/Felhőszinkron/);assert.match(js,/nincs csatlakoztatva/);
});
