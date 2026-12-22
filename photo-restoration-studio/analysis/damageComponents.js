/** PHR-21 connected-component analysis for grayscale candidate masks. */
export function analyzeDamageComponents(mask,{confidence=null,minArea=1,maxArea=Infinity,minAspect=1,maxAspect=Infinity}={}){
 if(!mask||!Number.isInteger(mask.width)||!Number.isInteger(mask.height)||mask.data?.length!==mask.width*mask.height)throw new TypeError("Invalid damage mask");
 if(confidence&&confidence.length!==mask.data.length)throw new RangeError("Confidence dimensions mismatch");
 const {width:w,height:h,data}=mask,n=data.length,seen=new Uint8Array(n),components=[];
 for(let seed=0;seed<n;seed++){if(!data[seed]||seen[seed])continue;const queue=[seed];seen[seed]=1;let head=0,minX=w,minY=h,maxX=0,maxY=0,sum=0;
  while(head<queue.length){const p=queue[head++],x=p%w,y=Math.floor(p/w);minX=Math.min(minX,x);maxX=Math.max(maxX,x);minY=Math.min(minY,y);maxY=Math.max(maxY,y);sum+=confidence?confidence[p]:data[p]/255;
   for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){if(!dx&&!dy)continue;const xx=x+dx,yy=y+dy;if(xx<0||yy<0||xx>=w||yy>=h)continue;const q=yy*w+xx;if(data[q]&&!seen[q]){seen[q]=1;queue.push(q);}}
  }
  const bw=maxX-minX+1,bh=maxY-minY+1,aspect=Math.max(bw,bh)/Math.max(1,Math.min(bw,bh)),area=queue.length;
  components.push({id:components.length,area,bounds:{x:minX,y:minY,width:bw,height:bh},aspect,meanConfidence:sum/area,accepted:area>=minArea&&area<=maxArea&&aspect>=minAspect&&aspect<=maxAspect,reason:area<minArea?"component-too-small":area>maxArea?"component-too-large":aspect<minAspect?"aspect-too-low":aspect>maxAspect?"aspect-too-high":null});
 }
 return {width:w,height:h,components,componentCount:components.length,acceptedCount:components.filter(c=>c.accepted).length,maskForAccepted: {width:w,height:h,data:Uint8Array.from(data,(v,p)=>{const c=components.find(c=>p>=c.bounds.y*w+c.bounds.x);return v;})}};
}
export function filterDamageComponents(mask,options={}){const report=analyzeDamageComponents(mask,options),out=new Uint8Array(mask.data.length);for(const c of report.components)if(c.accepted)for(let y=c.bounds.y;y<c.bounds.y+c.bounds.height;y++)for(let x=c.bounds.x;x<c.bounds.x+c.bounds.width;x++){const p=y*mask.width+x;if(mask.data[p])out[p]=mask.data[p];}return {...report,mask:{width:mask.width,height:mask.height,data:out}};}
