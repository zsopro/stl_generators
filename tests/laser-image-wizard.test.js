import test from "node:test";
import assert from "node:assert/strict";
import {getImageWizardOptions,validateMachineHints} from "../js/laserImageWizard.js";
test("fénykép mód alapértelmezett ditheringje megmarad",()=>{assert.equal(getImageWizardOptions({mode:"photo",dither:"floyd-steinberg"}).dither,"floyd-steinberg");});
test("grafikai mód a Floyd–Steinberget küszöbértékre cseréli",()=>{assert.equal(getImageWizardOptions({mode:"graphic",dither:"floyd-steinberg"}).dither,"threshold");});
test("felbontás és tónusértékek normalizált állapotból kerülnek át",()=>{const o=getImageWizardOptions({maxSide:"2400",brightness:"12",contrast:"-5",gamma:"1.2",dither:"bayer"});assert.deepEqual([o.maxSide,o.brightness,o.contrast,o.gamma,o.dither],[2400,12,-5,1.2,"bayer"]);});
test("gépparaméter-javaslatok csak érvényes tartományban fogadhatók el",()=>{assert.deepEqual(validateMachineHints("3000","25"),{speed:3000,power:25});assert.deepEqual(validateMachineHints("",""),{speed:null,power:null});assert.throws(()=>validateMachineHints("0","25"));assert.throws(()=>validateMachineHints("3000","101"));});
