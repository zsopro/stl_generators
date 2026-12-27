const interpretationSchema = {
  type: "object", additionalProperties: false,
  properties: {
    summary: { type: "string" },
    claims: { type: "array", items: {
      type: "object", additionalProperties: false,
      properties: {
        type: { type: "string", enum: ["fact", "inference", "recommendation"] },
        text: { type: "string" },
        evidenceFindingIds: { type: "array", items: { type: "string" } },
        confidence: { type: "number" },
        uncertainty: { type: ["string", "null"] }
      },
      required: ["type", "text", "evidenceFindingIds", "confidence", "uncertainty"]
    }}
  },
  required: ["summary", "claims"]
};

function safeAssessment(value) {
  if (!value || typeof value.assessmentId !== "string" || !Array.isArray(value.findings) || value.findings.length > 100) return null;
  return {
    assessmentId: value.assessmentId.slice(0,160),
    domain: String(value.domain || "unknown").slice(0,160),
    profile: value.profile && typeof value.profile === "object" ? { id:String(value.profile.id||"").slice(0,160), version:Number.isSafeInteger(value.profile.version)?value.profile.version:null } : null,
    status: String(value.status || "incomplete"),
    metrics: value.metrics && typeof value.metrics === "object" ? value.metrics : {},
    findings: value.findings.map(item=>({id:String(item?.id||"").slice(0,160),severity:String(item?.severity||"unknown"),category:String(item?.category||"unknown"),count:Number.isFinite(item?.count)?item.count:null,message:String(item?.message||"").slice(0,1200)})),
    coverage: value.coverage && typeof value.coverage === "object" ? {complete:value.coverage.complete===true,performed:Array.isArray(value.coverage.performed)?value.coverage.performed.slice(0,100):[],skipped:Array.isArray(value.coverage.skipped)?value.coverage.skipped.slice(0,100):[],unsupported:Array.isArray(value.coverage.unsupported)?value.coverage.unsupported.slice(0,100):[]} : {complete:false,performed:[],skipped:[],unsupported:[]},
    limitations: Array.isArray(value.limitations)?value.limitations.slice(0,50).map(item=>String(item).slice(0,500)):[]
  };
}

export default async function handler(req,res) {
  if(req.method!=="POST")return res.status(405).json({error:"POST required."});
  const apiKey=process.env.OPENAI_API_KEY,model=process.env.OPENAI_QAE_MODEL;
  if(!apiKey||!model)return res.status(503).json({error:"The server must configure OPENAI_API_KEY and OPENAI_QAE_MODEL."});
  const assessment=safeAssessment(req.body?.assessment);
  if(!assessment)return res.status(400).json({error:"A valid QAE assessment with at most 100 findings is required."});
  const locale=req.body?.locale==="en-US"?"en-US":"hu-HU";
  const system=locale==="hu-HU"
    ?"Te a QAE mérési eredményeinek magyarázója vagy. Kizárólag a megadott assessment és finding adatokból dolgozz. Ne találj ki hibát, mérést, okot vagy bizonyítékot. Minden állítás csak létező finding ID-kra hivatkozhat. A fact csak közvetlenül alátámasztott tény lehet. Az inference uncertainty mezője kötelező és nevezze meg a bizonytalanságot. A recommendation javaslat, nem végrehajtási utasítás. Hiányos coverage esetén ezt mondd ki, és soha ne állíts teljes megfelelést. Magyarul válaszolj."
    :"Explain the QAE measurements using only the supplied assessment and findings. Never invent a defect, metric, cause, or evidence. Every claim must cite existing finding IDs. Facts must be directly supported. Inferences must state uncertainty. Recommendations are suggestions, never execution instructions. Explicitly disclose incomplete coverage and never claim full compliance when coverage is incomplete.";
  const response=await fetch("https://api.openai.com/v1/responses",{method:"POST",headers:{authorization:`Bearer ${apiKey}`,"content-type":"application/json"},body:JSON.stringify({
    model,store:false,max_output_tokens:1400,
    input:[{role:"system",content:[{type:"input_text",text:system}]},{role:"user",content:[{type:"input_text",text:JSON.stringify(assessment)}]}],
    text:{format:{type:"json_schema",name:"qae_interpretation",strict:true,schema:interpretationSchema}}
  })});
  const payload=await response.json().catch(()=>({}));
  if(!response.ok)return res.status(502).json({error:payload?.error?.message||"OpenAI Responses API request failed."});
  if(payload.status==="incomplete")return res.status(502).json({error:"OpenAI returned an incomplete interpretation."});
  const outputText=payload.output_text||(payload.output||[]).flatMap(item=>item.content||[]).filter(item=>item.type==="output_text"&&typeof item.text==="string").map(item=>item.text).join("");
  if(!outputText)return res.status(502).json({error:"OpenAI returned no structured text."});
  let interpretation;try{interpretation=JSON.parse(outputText);}catch{return res.status(502).json({error:"OpenAI returned malformed structured output."});}
  return res.status(200).json({...interpretation,model,generatedAt:new Date().toISOString()});
}
