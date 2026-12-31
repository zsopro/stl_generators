/** Közös DXF szövegkódolás: az R2000 fájl kódlapfüggő, ezért a nem ASCII jelek \U+XXXX alakban utaznak. */
export function encodeDxfText(value){
 return String(value??"").replace(/[\r\n]+/g," ").replace(/[^\x20-\x7e]/g,unit=>"\\U+"+unit.charCodeAt(0).toString(16).toUpperCase().padStart(4,"0"));
}
export function decodeDxfText(value){
 return String(value??"").replace(/\\U\+([\da-f]{4})/gi,(_,code)=>String.fromCharCode(parseInt(code,16)));
}
/** Nyers fájltartalom → szöveg: UTF-8, különben a fejléc $DWGCODEPAGE kódlapja. */
export function decodeDxfBytes(buffer){
 const bytes=buffer instanceof Uint8Array?buffer:new Uint8Array(buffer);
 if(new TextDecoder("latin1").decode(bytes.subarray(0,22)).startsWith("AutoCAD Binary DXF"))throw new SyntaxError("Bináris DXF fájl nem támogatott. Mentsd el a rajzot ASCII DXF formátumban, majd próbáld újra.");
 try{return new TextDecoder("utf-8",{fatal:true}).decode(bytes);}
 catch{
  const page=new TextDecoder("latin1").decode(bytes.subarray(0,65536)).match(/\$DWGCODEPAGE\s+3\s+ANSI_(125\d|874)/i)?.[1]||"1252";
  return new TextDecoder("windows-"+page).decode(bytes);
 }
}
