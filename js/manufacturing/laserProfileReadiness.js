/** Compares a laser machine profile with the settings reported by the real controller.
 * Values are never guessed: without a GRBL "$$" listing the controller part is reported as unverified.
 */
const issue=(code,message,severity="error")=>({code,message,severity,sourceId:null});
export function parseGrblSettings(text){
 const settings={};
 for(const match of String(text??"").matchAll(/^\s*\$(\d+)\s*=\s*(-?(?:\d+\.?\d*|\.\d+))/gm))settings[match[1]]=Number(match[2]);
 return settings;
}
export function assessLaserProfileReadiness(machineProfile,{grblSettingsText=""}={}){
 const errors=[],warnings=[],post=machineProfile?.postprocessor;
 const report=(verified=false)=>({ready:errors.length===0,controllerVerified:verified&&errors.length===0,errors,warnings});
 if(machineProfile?.type!=="laser"){errors.push(issue("profile.machine-type","Lézer gépprofil szükséges."));return report();}
 if(!post){errors.push(issue("profile.postprocessor-missing","A gépprofilban nincs vezérlő és S-maximum megadva, ezért G-code nem készíthető."));return report();}
 warnings.push(issue("profile.y-axis","A G-code a dokumentum koordinátáit írja ki: az Y lefelé nő. Bal alsó nullpontú gépen a minta tükrözve készülne; a tengelyirányt az útvonalas szárazpróbán ellenőrizd.","warning"));
 if(post.id==="marlin-laser-v1"){
  warnings.push(issue("profile.marlin-unverified","A Marlin S-tartománya fordítási beállítás (CUTTER_POWER_UNIT), innen nem ellenőrizhető. Egyeztesd a firmware konfigurációjával.","warning"));
  if(![100,255].includes(post.sMax))warnings.push(issue("profile.marlin-s-range","Az S-maximum "+post.sMax+", a Marlin szokásos értéke 255 (PWM) vagy 100 (százalék).","warning"));
  return report();
 }
 const s=parseGrblSettings(grblSettingsText);
 if(!Object.keys(s).length){warnings.push(issue("profile.grbl-unverified","A vezérlő beállításai nincsenek összevetve. Illeszd be a gép $$ listáját.","warning"));return report();}
 for(const id of ["30","32","110","111","130","131"])if(s[id]===undefined)errors.push(issue("profile.grbl-setting-missing","A beillesztett listából hiányzik a $"+id+" beállítás."));
 if(s[30]!==undefined&&s[30]!==post.sMax)errors.push(issue("profile.s-max-mismatch","Az S-maximum ("+post.sMax+") eltér a vezérlő $30 értékétől ("+s[30]+"), így a tényleges teljesítmény hibás lenne."));
 if(s[32]!==undefined&&s[32]!==1){
  if(post.dynamicLaserMode)errors.push(issue("profile.laser-mode-off","A profil dinamikus módot (M4) használ, de a vezérlőn a lézermód ki van kapcsolva ($32=0)."));
  else warnings.push(issue("profile.laser-mode-off","A vezérlőn a lézermód ki van kapcsolva ($32=0), a lézer álló fejnél is éghet.","warning"));
 }
 const area=machineProfile.workAreaMm;
 if(s[130]<area.width)errors.push(issue("profile.work-width","A profil szélessége ("+area.width+" mm) nagyobb a vezérlő X útjánál ($130="+s[130]+")."));
 if(s[131]<area.height)errors.push(issue("profile.work-height","A profil magassága ("+area.height+" mm) nagyobb a vezérlő Y útjánál ($131="+s[131]+")."));
 const rate=Math.min(s[110]??Infinity,s[111]??Infinity);
 if(rate<machineProfile.maxSpeedMmPerMin)warnings.push(issue("profile.speed-limit","A profil max. sebessége ("+machineProfile.maxSpeedMmPerMin+") nagyobb a vezérlő tengelykorlátjánál ("+rate+"). A gép lassabban haladna, és az anyag több energiát kapna.","warning"));
 if(rate<machineProfile.rapidSpeedMmPerMin)warnings.push(issue("profile.rapid-limit","A gyorsjárat ("+machineProfile.rapidSpeedMmPerMin+") nagyobb a vezérlő tengelykorlátjánál ("+rate+"), az időbecslés pontatlan lesz.","warning"));
 if(s[20]===0)warnings.push(issue("profile.soft-limits-off","A szoftveres véghatár ki van kapcsolva ($20=0).","warning"));
 if(s[22]===0)warnings.push(issue("profile.homing-off","A homing ki van kapcsolva ($22=0), a nullpontot kézzel kell beállítani.","warning"));
 return report(true);
}
