/** PHR-25 mask-guided color tinting. Requires explicit class masks; no guessed segmentation. */
import {cloneImage} from "../core/contracts.js";
import {validatePalette,DEFAULT_PALETTE} from "./palette.js";
export function colorizeWithMasks(image,{masks={},palette=DEFAULT_PALETTE,strength=.35}={}){
 validatePalette(palette);if(!Number.isFinite(strength)||strength<0||strength>1)throw new RangeError("strength must be 0..1");
 const out=cloneImage(image),classes=[];
 for(const [name,mask] of Object.entries(masks)){if(!palette[name])continue;if(mask.width!==image.width||mask.height!==image.height||mask.data.length!==image.width*image.height)throw new RangeError("Color mask dimensions mismatch");classes.push(name);for(let p=0;p<mask.data.length;p++){const a=mask.data[p]/255*strength;if(a<=0)continue;const i=p*4,l=.2126*image.data[i]+.7152*image.data[i+1]+.0722*image.data[i+2],rgb=palette[name],targetL=.2126*rgb[0]+.7152*rgb[1]+.0722*rgb[2],scale=l/Math.max(1,targetL);for(let c=0;c<3;c++)out.data[i+c]=Math.round(image.data[i+c]*(1-a)+Math.max(0,Math.min(255,rgb[c]*scale))*a);}}
 return {image:out,isEstimate:true,aiUsed:false,classes,warning:"A színek becslések; az eredeti színek nem állíthatók vissza bizonyosan."};
}
