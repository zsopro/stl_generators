import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
const read = path => readFile(new URL(path, import.meta.url), "utf8");

test("project manager matches the desktop reference structure", async () => {
 const html=await read("../projects.html"), css=await read("../css/project-manager.css");
 for(const id of ["pmSidebar","pmProjectGrid","pmDetails","pmProfileMenu","pmSearch","pmSort","pmQuickAccessDesktop","pmQuickAccessMobile"]) assert.ok(html.includes(id), "missing "+id);
 assert.ok(html.includes("class=\"pm-bottom-nav\""));
 assert.match(css,/grid-template-columns:minmax\(0,1fr\) 340px/);
 assert.match(css,/\.pm-benefits/);
});
test("mobile project manager uses drawer, stacked cards and three exclusive main tabs", async()=>{
 const html=await read("../projects.html"),css=await read("../css/project-manager.css");
 assert.match(html,/pmMenuOpen/);assert.match(html,/pmQuickAccessMobile/);assert.match(html,/data-account-page="profile"/);assert.match(html,/data-account-page="settings"/);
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

test("personal quick access is configurable and shared by desktop and mobile",async()=>{
 const html=await read("../projects.html"),js=await read("../js/projectManagerPage.js"),css=await read("../css/project-manager.css");
 assert.match(html,/id="pmQuickAccessDesktop"/);assert.match(html,/id="pmQuickAccessMobile"/);
 assert.match(html,/data-settings-category="quickAccess"/);
 assert.match(js,/stl-studio-quick-access-v1/);assert.match(js,/function activateQuickAccess\(\)/);
 assert.match(js,/function renderQuickAccessSettings\(\)/);assert.match(js,/studio\.html\?open=ai/);
 assert.match(css,/\.pm-quick-access-trigger/);
 assert.doesNotMatch(html,/pmMobileProfile/);
});
test("profile remains in the account menu while the third mobile tab is user-configurable",async()=>{
 const html=await read("../projects.html"),js=await read("../js/projectManagerPage.js");
 assert.match(html,/data-account-page="profile"/);
 assert.match(html,/data-quick-access-trigger/);
 assert.match(js,/accountPage\(b\.dataset\.accountPage\)/);
});

test("personalized tab is placed beside Projects in both navigation layouts",async()=>{
 const html=await read("../projects.html"),js=await read("../js/projectManagerPage.js"),css=await read("../css/project-manager.css");
 const desktop=html.slice(html.indexOf('<nav class="pm-primary-nav"'),html.indexOf('</nav>',html.indexOf('<nav class="pm-primary-nav"')));
 const mobile=html.slice(html.indexOf('<nav class="pm-bottom-nav"'),html.indexOf('</nav>',html.indexOf('<nav class="pm-bottom-nav"')));
 assert.match(desktop,/data-main-view="projects"[\s\S]*id="pmQuickAccessDesktop"/);
 assert.match(mobile,/data-main-view="projects"[\s\S]*id="pmQuickAccessMobile"/);
 assert.doesNotMatch(html,/pmQuickAccessDesktop[^<]*<\/nav>[\s\S]*pm-header-actions/);
 assert.match(js,/item\.classList\.toggle\("active",key==="quickAccess"\)/);
 assert.match(css,/\.pm-primary-nav \.pm-quick-access-trigger\.active/);
 assert.match(css,/\.pm-bottom-nav \.pm-quick-access-trigger\.active/);
});
test("settings opens a categorized modal and contains quick access customization",async()=>{
 const html=await read("../projects.html"),js=await read("../js/projectManagerPage.js"),css=await read("../css/project-manager.css");
 for(const category of ["appearance","navigation","quickAccess","language","workspace","storage"]){
  assert.match(html,new RegExp('data-settings-category="'+category+'"'));
  assert.match(html,new RegExp('data-settings-panel="'+category+'"'));
 }
 assert.match(js,/function openSettingsCenter\(\)/);
 assert.match(js,/function selectSettingsCategory\(key\)/);
 assert.match(js,/data-settings-category/);
 assert.match(css,/\.pm-settings-dialog/);
 assert.match(css,/\.pm-settings-sidebar>\.pm-settings-panel\.mobile-expanded/);
});
test("profile trigger retains chevron without the Fiók label",async()=>{
 const html=await read("../projects.html"),css=await read("../css/project-manager.css");
 const trigger=html.slice(html.indexOf('id="pmProfileToggle"'),html.indexOf("</button>",html.indexOf('id="pmProfileToggle"')));
 assert.match(trigger,/pm-profile-chevron/);
 assert.doesNotMatch(trigger,/Fiók/);
 assert.match(css,/\.pm-profile-chevron\{display:inline-flex!important/);
});

test("opening mobile settings resets a previously zoomed viewport",async()=>{const js=await read("../js/projectManagerPage.js");assert.match(js,/function resetMobileViewportZoom\(\)/);assert.match(js,/maximum-scale=1/);assert.match(js,/requestAnimationFrame\(\(\)=>\{viewport\.content=original;\}\)/);assert.match(js,/function openSettingsCenter\(\)\{resetMobileViewportZoom\(\)/);});

test("project manager does not misroute unsupported project types or advertise fake version history",async()=>{
 const js=await read("../js/projectManagerPage.js");
 assert.match(js,/Ehhez a projekttípushoz még nincs bekötve/);
 assert.match(js,/p.mode==="emboss"?"emboss":p.mode==="lithophane"?"lithophane":null/);
 assert.doesNotMatch(js,/p.mode==="emboss"?"emboss":"lithophane"/);
 assert.match(js,/Verziótörténet – előkészítés/);
 assert.doesNotMatch(js,/Verziók (1)/);
});
