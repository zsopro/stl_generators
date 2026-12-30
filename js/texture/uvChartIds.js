/** Connected-component chart id per triangle, based on shared vertex indices (UV seams split vertices).
 * Shared by the lightmap/AO bakers and the mip-bleed audit, so owner ids always agree. */
export function triangleChartIds(indices){
 const count=indices.length/3,parent=Array.from({length:count},(_,i)=>i),find=value=>{let root=value;while(parent[root]!==root)root=parent[root];while(parent[value]!==value){const next=parent[value];parent[value]=root;value=next;}return root;};
 const join=(a,b)=>{a=find(a);b=find(b);if(a!==b)parent[b]=a;},edges=new Map();
 for(let face=0;face<count;face++)for(let edge=0;edge<3;edge++){const a=indices[face*3+edge],b=indices[face*3+(edge+1)%3],key=a<b?a+":"+b:b+":"+a,other=edges.get(key);if(other===undefined)edges.set(key,face);else join(face,other);}
 const ids=new Int32Array(count),mapping=new Map();let next=0;for(let face=0;face<count;face++){const root=find(face);if(!mapping.has(root))mapping.set(root,next++);ids[face]=mapping.get(root);}return{ids,count:next};
}
