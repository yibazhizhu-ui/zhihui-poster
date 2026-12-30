/* Only vectorise simple opaque graphics with a verified stacked reconstruction. */
(()=>{
'use strict';
const rgb=a=>[a&255,(a>>8)&255,(a>>16)&255];
const hex=v=>'#'+v.map(a=>Math.round(a).toString(16).padStart(2,'0')).join('');
function bucket(data,W,H,mask){
 const d=new Uint32Array(data.buffer),counts=new Map();
 const step=Math.max(1,Math.ceil(Math.sqrt(W*H/80000)));let n=0;
 for(let y=0;y<H;y+=step)for(let x=0;x<W;x+=step){
 const k=y*W+x;if(mask&&mask[4*k+3]||data[k*4+3]!==255)continue;
 const q=d[k];counts.set(q,(counts.get(q)||0)+1);n++
 }
 if(n<100)return [];
 return [...counts].filter(([k,v])=>v>n*.004).sort((a,b)=>b[1]-a[1]).slice(0,10).map(([k,v])=>({key:k,col:rgb(k),freq:v/n}))
}
window.vectorStack=function(c){
 const W=c.width,H=c.height,N=W*H,data=c.getContext('2d').getImageData(0,0,W,H).data,raw=new Uint32Array(data.buffer);
 const pal=bucket(data,W,H);
 if(pal.length<3||pal.length>8||pal.reduce((s,a)=>s+a.freq,0)<.976)return null;
 let bg=pal.find(o=>o.key===raw[0]&&o.key===raw[W-1]&&o.key===raw[N-1]&&o.key===raw[N-W]);
 if(!bg)return null;
 const objs=pal.filter(o=>o!==bg),isAbove=new Uint8Array(N),result=[];
 let unknown=0;
 const all=new Set(pal.map(o=>o.key));for(const pixel of raw)if(!all.has(pixel))unknown++;
 if(unknown>N*.014)return null;
 for(const o of objs){
 let x=W,y=H,r=-1,b=-1,n=0;for(let k=0;k<N;k++)if(raw[k]===o.key){
 const a=k%W,j=(k/W)|0;x=Math.min(x,a);r=Math.max(r,a);y=Math.min(y,j);b=Math.max(b,j);n++;
 }
 const w=r-x+1,h=b-y+1;
 if(n<.35*w*h||Math.min(w,h)<10)return null;
 Object.assign(o,{x,y,w,h,n});
 }
 let missing=0;
 while(objs.length){
 let best=null;
 for(const o of objs){
 const {x,y,w,h,n,key}=o;
 for(const oval of [false,true]){
 let outside=0,lost=0,wrong=0;
 for(let j=0;j<h;j++)for(let i=0;i<w;i++){
 const k=(y+j)*W+x+i;
 const inShape=!oval||((i+.5)/w-.5)**2+((j+.5)/h-.5)**2<=.25;
 if(raw[k]===key){if(!inShape)outside++}
 else if(inShape){if(isAbove[k])lost++;else wrong++}
 }
 const err=outside+wrong;
 if(err>Math.max((w+h)*1.8,n*.008)||outside>n*.02)continue;
 const score=err/n+lost/n;
 if(!best||score<best.score)best={...o,oval,score,lost};
 }
 }
 if(!best)return null;
 const {x,y,w,h,oval,key,col,lost}=best;missing+=lost;
 for(let j=0;j<h;j++)for(let i=0;i<w;i++)if(!oval||((i+.5)/w-.5)**2+((j+.5)/h-.5)**2<=.25)isAbove[(y+j)*W+x+i]=1;
 result.unshift({kind:'shape',shape:oval?'ellipse':'rect',name:(oval?'椭圆':'矩形')+(lost?' · 已补全':''),x,y,w,h,color:hex(col)});
 objs.splice(objs.findIndex(o=>o.key===key),1)
 }
 if(missing<50)return null;
 result.unshift({kind:'shape',shape:'rect',name:'背景 · 已补全',x:0,y:0,w:W,h:H,color:hex(bg.col)});return result
};
// Correct diffuse fringes on limited-palette art, leaving natural textures unchanged.
window.tightenRepair=function(src,mask,result,b){
 const W=src.width,H=src.height;
 if(b.n<W*H*.001||b.n>W*H*.42)return;
 const data=src.getContext('2d').getImageData(0,0,W,H).data,m=mask.getContext('2d').getImageData(0,0,W,H).data;
 const pal=bucket(data,W,H,m);
 if(!pal.length||pal.reduce((s,v)=>s+v.freq,0)<.24)return;
 const dst=result.getContext('2d'),im=dst.getImageData(0,0,W,H),out=im.data;
 const raw=new Uint32Array(data.buffer);
 const bins=new Map();
 const step=Math.max(1,Math.round(Math.sqrt(W*H/90000)));
 for(let y=0;y<H;y+=step)for(let x=0;x<W;x+=step){
 const k=y*W+x,p=k*4;if(m[p+3]||data[p+3]<250)continue;
 const q=((data[p]>>4)<<8)+((data[p+1]>>4)<<4)+(data[p+2]>>4);
 const a=bins.get(q)||[0,0,0,0];a[0]+=data[p];a[1]+=data[p+1];a[2]+=data[p+2];a[3]++;bins.set(q,a)
 }
 let sorted=[...bins.values()].sort((a,b)=>b[3]-a[3]),total=sorted.reduce((s,a)=>s+a[3],0);
 if(sorted.slice(0,24).reduce((s,a)=>s+a[3],0)<.94*total)return;
 const colors=pal.map(a=>a.col);
 const dist=(a,r,g,b)=>(r-a[0])**2+(g-a[1])**2+(b-a[2])**2;
 for(const a of sorted.slice(0,25)){
 const v=a.slice(0,3).map(x=>x/a[3]);
 if(a[3]>.002*total&&colors.every(c=>dist(c,...v)>22**2))colors.push(v);
 }
 let seed=11421;const random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
 const circles=[];
 for(const {key,col,freq}of pal){
 if(freq>.32||freq<.009)continue;
 const P=[];
 for(let y=1;y<H-1;y++)for(let x=1;x<W-1;x++){
 const k=y*W+x;
 if(raw[k]!==key||m[k*4+3])continue;
 if(raw[k-1]!==key||raw[k+1]!==key||raw[k-W]!==key||raw[k+W]!==key)P.push([x,y])
 }
 if(P.length<64||P.length>12*Math.max(W,H))continue;
 let top=0,circle;
 for(let ij=0;ij<180;ij++){
 const [x0,y0]=P[(random()*P.length)|0],[x1,y1]=P[(random()*P.length)|0],[x2,y2]=P[(random()*P.length)|0];
 const dx=x1-x0,dy=y1-y0,s=x2-x0,t=y2-y0,den=2*(dx*t-s*dy);
 if(Math.abs(den)<200)continue;
 const b1=dx*dx+dy*dy,b2=s*s+t*t,cx=(t*b1-dy*b2)/den+x0,cy=(dx*b2-s*b1)/den+y0,r=Math.hypot(cx-x0,cy-y0);
 if(r<20||r>Math.min(W,H)*.45)continue;
 let hits=0;for(const [x,y]of P)if(Math.abs(Math.hypot(x-cx,y-cy)-r)<1.45)hits++;
 if(hits>top){top=hits;circle={cx,cy,r:r+.85,col}}
 }
 if(top>P.length*.32&&top>=82&&top>1.7*circle.r){
 const outer=new Map();let n=0;
 for(const [x,y] of P){
 const u=x-circle.cx,v=y-circle.cy;
 if(Math.abs(Math.hypot(u,v)-circle.r)>2.5)continue;
 const a=Math.round(x+u*4/circle.r),bb=Math.round(y+v*4/circle.r);
 if(a<0||a>=W||bb<0||bb>=H)continue;
 const i=bb*W+a;
 if(m[i*4+3])continue;
 n++;outer.set(raw[i],1+(outer.get(raw[i])||0))
 }
 const winner=[...outer].sort((a,b)=>b[1]-a[1])[0];
 if(winner&&winner[1]>n*.6&&winner[0]!==key){
 circle.surround=rgb(winner[0]);
 // Where a vertical occluder breaks an otherwise smooth horizontal contour,
 // estimate that contour from the unmasked samples on both sides.
 if(b.h>b.w*1.45&&b.x>2&&b.x+b.w+3<W&&b.n>.90*b.h*b.w){
 const boundaries=[];
 for(const X of [b.x-2,b.x+b.w+1]){
 const hits=[];
 for(let j=Math.max(0,b.y);j<Math.min(H,b.y+b.h);j++){
 const i=j*W+X,k=i*4;
 const norm=col=>dist(col,data[k],data[k+1],data[k+2])<35**2;
 if(norm(circle.col)||norm(circle.surround))hits.push(j)
 }
 if(hits.length>b.h*.14)boundaries.push(hits.at(-1)+1)
 }
 if(boundaries.length===2&&Math.abs(boundaries[0]-boundaries[1])<b.w*1.5)circle.edges=boundaries;
 }
 circles.push(circle)
 }
 }
 }
 for(let y=b.y;y<b.y+b.h;y++)for(let x=b.x;x<b.x+b.w;x++){
 const k=(y*W+x)*4;if(m[k+3]<240||out[k+3]<252)continue;
 const R=out[k],G=out[k+1],B=out[k+2];
 let nearest=Infinity,choice;
 for(const a of colors){
 const score=dist(a,R,G,B);
 if(score<nearest){nearest=score;choice=a}
 }
 for(const circle of circles){
 const radial=Math.hypot(x-circle.cx,y-circle.cy)-circle.r;
 if(radial>circle.r*.45)continue;
 const [a,s]=[circle.col,circle.surround];
 const u=a[0]-s[0],v=a[1]-s[1],w=a[2]-s[2];
 const t=Math.max(0,Math.min(1,((R-s[0])*u+(G-s[1])*v+(B-s[2])*w)/(u*u+v*v+w*w)));
 const err=dist([s[0]+u*t,s[1]+v*t,s[2]+w*t],R,G,B);
 const u0=(x-b.x)/b.w;
 const boundary=circle.edges?circle.edges[0]*(1-u0)+circle.edges[1]*u0:Infinity;
 if(y>=boundary)continue;
 if((circle.edges&&radial<circle.r*.45)||err<23**2||choice===a||choice===s){
 choice=radial<0?a:s;nearest=0;
 }
 }
 if(nearest<140**2){for(let j=0;j<3;j++)out[k+j]=choice[j]}
 }
 dst.putImageData(im,0,0)
};
})();
