import test from "node:test";
import assert from "node:assert/strict";
import {assessLaserProfileReadiness,parseGrblSettings} from "../js/manufacturing/laserProfileReadiness.js";
const profile=(postprocessor={id:"grbl-laser-v1",sMax:1000,dynamicLaserMode:true})=>({type:"laser",workAreaMm:{width:400,height:300},maxSpeedMmPerMin:6000,rapidSpeedMmPerMin:6000,postprocessor});
const settings=(change={})=>Object.entries({20:1,22:1,30:1000,32:1,110:6000,111:6000,130:400,131:300,...change}).map(([k,v])=>`$${k}=${v}`).join("\r\n");
const codes=items=>items.map(item=>item.code);
test("GRBL settings listing is parsed with comments and CRLF",()=>{
 assert.deepEqual(parseGrblSettings("Grbl 1.1f\r\n$30=1000. (rpm max)\r\n$32=1\r\nok"),{30:1000,32:1});
});
test("matching controller settings verify the profile",()=>{
 const report=assessLaserProfileReadiness(profile(),{grblSettingsText:settings()});
 assert.equal(report.controllerVerified,true);assert.deepEqual(codes(report.warnings),["profile.y-axis"]);
});
test("mismatched S range, laser mode and travel block the profile",()=>{
 const report=assessLaserProfileReadiness(profile(),{grblSettingsText:settings({30:255,32:0,130:300})});
 assert.equal(report.ready,false);
 assert.deepEqual(codes(report.errors),["profile.s-max-mismatch","profile.laser-mode-off","profile.work-width"]);
});
test("missing controller data is never reported as verified",()=>{
 assert.equal(assessLaserProfileReadiness(profile(null)).ready,false);
 const noListing=assessLaserProfileReadiness(profile());assert.equal(noListing.ready,true);assert.equal(noListing.controllerVerified,false);
 assert.equal(assessLaserProfileReadiness(profile(),{grblSettingsText:"$30=1000"}).ready,false);
 const marlin=assessLaserProfileReadiness(profile({id:"marlin-laser-v1",sMax:1000}));
 assert.equal(marlin.controllerVerified,false);assert.ok(codes(marlin.warnings).includes("profile.marlin-s-range"));
});
