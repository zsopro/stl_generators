import {normalizeDocument} from "./document.js?v=m06-vector-v8"
export function serializeProject(document){return JSON.stringify(document,null,2);}
export function parseProject(source){let data;try{data=typeof source==="string"?JSON.parse(source):source;}catch(error){throw new Error("A projektfájl nem érvényes JSON: "+error.message);}return normalizeDocument(data);}
