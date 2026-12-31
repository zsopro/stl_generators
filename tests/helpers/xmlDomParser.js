/**
 * Minimális, csak olvasásra való XML DOM a Node-tesztekhez, hogy a böngészőre írt
 * validátorok (pl. js/threeMFValidator.js) futtathatók legyenek DOM nélkül is.
 * Nem helyettesíti a böngészős elfogadási tesztet: nem kezel szövegcsomópontot
 * és teljes névtérfeloldást (csak a helyi attribútumnévre esik vissza), az
 * attribútumértékekben csak az öt alap XML entitást oldja fel, és nem ellenőrzi
 * az XML helyességét.
 */
class TestXmlNode {
  constructor(name,attributes={}){this.nodeName=name;this.localName=name.split(":").pop();this.attributes=attributes;this.children=[];}
  getAttribute(name){
    if(Object.prototype.hasOwnProperty.call(this.attributes,name))return this.attributes[name];
    const local=name.split(":").pop();
    const match=Object.keys(this.attributes).find(key=>key.split(":").pop()===local);
    return match?this.attributes[match]:null;
  }
}
export class TestDOMParser {
  parseFromString(source){
    const stack=[],document={documentElement:null,querySelector:()=>null};
    for(const match of String(source).matchAll(/<([^>]+)>/g)){
      const token=match[1].trim();
      if(token.startsWith("?")||token.startsWith("!"))continue;
      if(token.startsWith("/")){stack.pop();continue;}
      const selfClosing=token.endsWith("/");
      const body=selfClosing?token.slice(0,-1).trim():token;
      const name=(body.match(/^([^\s]+)/)||[])[1];
      if(!name)continue;
      const attributes={};
      for(const attr of body.slice(name.length).matchAll(/([^\s=]+)\s*=\s*"([^"]*)"/g)){
        attributes[attr[1]]=attr[2].replace(/&lt;/g,"<").replace(/&gt;/g,">").replace(/&quot;/g,'"').replace(/&apos;/g,"'").replace(/&amp;/g,"&");
      }
      const node=new TestXmlNode(name,attributes);
      if(stack.length)stack[stack.length-1].children.push(node);
      else if(!document.documentElement)document.documentElement=node;
      if(!selfClosing)stack.push(node);
    }
    return document;
  }
}
/** A megadott függvényt ezzel a DOMParserrel futtatja, majd visszaállítja az eredetit. */
export async function withTestDomParser(run){
  const previous=Object.getOwnPropertyDescriptor(globalThis,"DOMParser");
  Object.defineProperty(globalThis,"DOMParser",{value:TestDOMParser,configurable:true,writable:true});
  try{return await run();}
  finally{
    if(previous)Object.defineProperty(globalThis,"DOMParser",previous);
    else delete globalThis.DOMParser;
  }
}
