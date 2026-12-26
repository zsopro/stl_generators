/** Hozzáférhető DOM-alapú QAE Mesh Quality panel; nem módosít hálót és nem kér jóváhagyást. */
const LABELS={pass:"Rendben",warning:"Figyelmeztetés",blocked:"Blokkoló hiba",incomplete:"Nem teljes értékelés",improved:"Javult",regressed:"Romlott",mixed:"Vegyes változás",unchanged:"Változatlan",incomparable:"Nem összehasonlítható"};
function counts(result){const out={critical:0,high:0,medium:0,low:0,info:0,unknown:0};for(const f of result?.findings??[])Object.hasOwn(out,f.severity)?out[f.severity]++:out.unknown++;return out;}
export function buildMeshQualityDiagnosticViewModel(assessment){
 if(!assessment?.before||!assessment?.after||!assessment?.comparison)throw new TypeError("Érvényes QAE Mesh Repair értékelési eredmény szükséges.");
 const b=assessment.before,a=assessment.after,c=assessment.comparison;
 const extraAssessments=[];
 if(assessment.detailBefore&&assessment.detailAfter)extraAssessments.push({id:"detail",label:"Részletes geometriai vizsgálat",comparison:assessment.detailComparison?.status??"incomplete",before:assessment.detailBefore,after:assessment.detailAfter});
 if(assessment.orientationBefore&&assessment.orientationAfter)extraAssessments.push({id:"orientation",label:"Normálvektorok és felületi orientáció",comparison:assessment.orientationComparison?.status??"incomplete",before:assessment.orientationBefore,after:assessment.orientationAfter});
 if(assessment.selfIntersectionBefore&&assessment.selfIntersectionAfter)extraAssessments.push({id:"self-intersection",label:"3D önmetszés-vizsgálat",comparison:assessment.selfIntersectionComparison?.status??"incomplete",before:assessment.selfIntersectionBefore,after:assessment.selfIntersectionAfter});
 if(assessment.wallThicknessBefore&&assessment.wallThicknessAfter)extraAssessments.push({id:"wall-thickness",label:"Falvastagság-mintavétel",comparison:assessment.wallThicknessComparison?.status??"incomplete",before:assessment.wallThicknessBefore,after:assessment.wallThicknessAfter});
 if(assessment.printabilityBefore&&assessment.printabilityAfter)extraAssessments.push({id:"printability",label:"Nyomtathatósági elővizsgálat",comparison:assessment.printabilityComparison?.status??"incomplete",before:assessment.printabilityBefore,after:assessment.printabilityAfter});
 return Object.freeze({title:"Mesh Quality Assessment",status:c.status,statusLabel:LABELS[c.status]??"Ismeretlen állapot",before:Object.freeze({status:b.status,statusLabel:LABELS[b.status]??b.status,metrics:b.metrics,findings:b.findings,findingCounts:counts(b)}),after:Object.freeze({status:a.status,statusLabel:LABELS[a.status]??a.status,metrics:a.metrics,findings:a.findings,findingCounts:counts(a)}),changes:c.changes,extraAssessments:Object.freeze(extraAssessments),limitations:[...new Set([...(b.limitations??[]),...(a.limitations??[]),...extraAssessments.flatMap(x=>[...(x.before.limitations??[]),...(x.after.limitations??[])])])],score:null,scoreLabel:"Nem számított – nincs kalibrált értékelési profil"});
}
function el(doc,tag,cls,value){const n=doc.createElement(tag);if(cls)n.className=cls;if(value!==undefined)n.textContent=String(value);return n;}
const METRIC_LABELS={vertexCount:"Csúcsok",triangleCount:"Háromszögek",edgeCount:"Élek",boundaryEdgeCount:"Határélek",boundaryLoopCount:"Határhurkok",nonManifoldEdgeCount:"Nem-manifold élek",windingConflictCount:"Irányütközések",degenerateFaceCount:"Degenerált lapok",duplicateFaceCount:"Duplikált lapok",unusedVertexCount:"Nem használt csúcsok",connectedComponentCount:"Összefüggő komponensek",triangleAreaMin:"Min. háromszögterület",triangleAreaMedian:"Háromszögterület medián",triangleAreaP95:"Háromszögterület P95",triangleAspectRatioMedian:"Aspect ratio medián",triangleAspectRatioP95:"Aspect ratio P95",triangleAspectRatioMax:"Max. aspect ratio",triangleMinAngleMedianDegrees:"Minimális szög medián (°)",triangleMinAngleMinDegrees:"Legkisebb szög (°)",edgeLengthMin:"Min. élhossz",edgeLengthMedian:"Élhossz medián",edgeLengthP95:"Élhossz P95",edgeLengthMax:"Max. élhossz",sliverTriangleCount:"Sliver háromszögek",lowMinimumAngleTriangleCount:"Kis szögű háromszögek",zeroNormalCount:"Nulla normálvektor",adjacentNormalAngleMeanDegrees:"Szomszédos normálszög átlaga (°)",adjacentNormalAngleP95Degrees:"Normálszög P95 (°)",sharpNormalTransitionCount:"Éles normálátmenetek",signedVolumeInInputUnits3:"Előjeles térfogat (bemeneti egység³)",sampledVertices:"Mintavételezett csúcsok",validThicknessSamples:"Érvényes falvastagság-minták",minThickness:"Min. falvastagság",p05Thickness:"Falvastagság P05",medianThickness:"Falvastagság medián",p95Thickness:"Falvastagság P95",maxThickness:"Max. falvastagság",belowThresholdCount:"Küszöb alatti minták",threshold:"Falvastagság-küszöb",triangleTests:"Háromszögvizsgálatok"};
function metrics(doc,parent,data={}){const dl=el(doc,"dl","qae-mesh-metrics");for(const [key,label] of Object.entries(METRIC_LABELS))if(typeof data[key]==="number"&&Number.isFinite(data[key]))dl.append(el(doc,"dt","",label),el(doc,"dd","",Number(data[key].toFixed(5))));parent.append(dl);}
function findings(doc,parent,items=[]){const ul=el(doc,"ul","qae-mesh-findings");for(const f of items){const li=el(doc,"li","qae-mesh-finding");li.append(el(doc,"strong","",(f.severity??"unknown")+" · "+(f.message??f.id)),el(doc,"span","","Érintett elemek: "+(Number.isFinite(f.count)?f.count:"nem ismert")));ul.append(li);}if(!items.length)ul.append(el(doc,"li","","A vizsgált profil nem talált rögzített hibát."));parent.append(ul);}
export function renderMeshQualityDiagnosticPanel(container,assessment){
 if(!container||typeof container.replaceChildren!=="function")throw new TypeError("A diagnosztikai panel célkonténere érvénytelen.");const m=buildMeshQualityDiagnosticViewModel(assessment),doc=container.ownerDocument,root=el(doc,"section","qae-mesh-quality-panel");root.setAttribute("aria-labelledby","qae-mesh-quality-title");const h=el(doc,"h3","","Mesh Quality Assessment");h.id="qae-mesh-quality-title";root.append(h,el(doc,"p","qae-mesh-quality-status","Összehasonlítás: "+m.statusLabel));const cols=el(doc,"div","qae-mesh-quality-columns");
 for(const [key,label] of [["before","Javítás előtt"],["after","Javítás után"]]){const v=m[key],card=el(doc,"section","qae-mesh-quality-card");card.append(el(doc,"h4","",label),el(doc,"p","","Állapot: "+v.statusLabel));metrics(doc,card,v.metrics);card.append(el(doc,"h5","","Megállapítások"));findings(doc,card,v.findings);cols.append(card);}root.append(cols);
 if(m.extraAssessments.length){
  const extra=el(doc,"section","qae-mesh-quality-extra");
  extra.append(el(doc,"h4","","Kiegészítő vizsgálatok"));
  for(const item of m.extraAssessments){
   const card=el(doc,"section","qae-mesh-quality-card");
   card.append(el(doc,"h5","",item.label),el(doc,"p","","Összehasonlítás: "+(LABELS[item.comparison]??item.comparison)));
   const row=el(doc,"div","qae-mesh-quality-columns");
   for(const [key,label] of [["before","Előtte"],["after","Utána"]]){
    const side=el(doc,"section","");
    side.append(el(doc,"h6","",label));
    metrics(doc,side,item[key].metrics);
    findings(doc,side,item[key].findings);
    row.append(side);
   }
   card.append(row);
   extra.append(card);
  }
  root.append(extra);
 }
 const ch=el(doc,"section","qae-mesh-quality-changes");ch.append(el(doc,"h4","","A javítás hatása"));for(const [key,label] of [["resolved","Megszűnt"],["introduced","Új"],["reduced","Csökkent"],["increased","Növekedett"],["severityChanged","Súlyosságváltozás"]])if(m.changes?.[key]?.length)ch.append(el(doc,"p","",label+": "+m.changes[key].length));root.append(ch,el(doc,"p","qae-mesh-quality-score",m.scoreLabel));if(m.limitations.length){const ul=el(doc,"ul","qae-mesh-quality-limitations");for(const item of m.limitations)ul.append(el(doc,"li","",item));root.append(el(doc,"h4","","Az értékelés korlátai"),ul);}root.append(el(doc,"p","qae-mesh-quality-note","A QAE diagnosztika tájékoztató jellegű; nem helyettesíti az Intelligent Mesh Repair független verifierét, és nem ad nyomtathatósági engedélyt."));container.replaceChildren(root);return m;
}
