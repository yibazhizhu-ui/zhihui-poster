/* 本地分层。像素坐标相对于传入的 canvas，返回顺序为底层到顶层。 */
(() => {
  'use strict';
  const MAX_LAYERS = 16, MAX_LINES = 12;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const hex = rgb => '#' + rgb.slice(0, 3).map(c => Math.round(clamp(c, 0, 255)).toString(16).padStart(2, '0')).join('');
  const dist = (r,g,b,c) => (r-c[0])**2 + (g-c[1])**2 + (b-c[2])**2;
  const quant = (r,g,b) => ((r >> 3) << 10) | ((g >> 3) << 5) | (b >> 3);
  const canvas = (w,h) => Object.assign(document.createElement('canvas'), {width:w,height:h});
  const raster = (pixels,w,h) => {
    const surface = canvas(w,h);
    surface.getContext('2d').putImageData(new ImageData(pixels,w,h),0,0);
    return surface;
  };
  function layer(name,data,x,y,w,h,holes) {
    const surface = raster(data,w,h);
    const src = surface.toDataURL('image/png');
    surface.width = surface.height = 1;
    if (!src.startsWith('data:image/png;')) throw new Error('图层太大，无法编码。请先缩小图片。');
    const result = {kind:'image', name, src, x,y,w,h};
    if (holes && holes.some(Boolean)) {
      const rgba = new Uint32Array(w*h);
      for (let i=0;i<rgba.length;i++) if (holes[i]) rgba[i] = 0xffffffff;
      result.holeCanvas = raster(new Uint8ClampedArray(rgba.buffer),w,h);
    }
    return result;
  }
  function box(W,H) { return {x:W,y:H,r:0,b:0,n:0}; }
  function include(b,x,y) {
    if (x<b.x) b.x=x;
    if (x>=b.r) b.r=x+1;
    if (y<b.y) b.y=y;
    if (y>=b.b) b.b=y+1;
    b.n++;
  }

  // Fill from the entire boundary at once. Pixels on the same wave never feed each
  // other, so thin strokes interpolate from both sides even at image borders.
  function repair(data,holes,W,H) {
    const N=W*H, depth=new Int32Array(N), queue=new Int32Array(N);
    let tail=0;
    for (let i=0;i<N;i++) if (holes[i]) {
      const x=i%W;
      if ((x && !holes[i-1]) || (x<W-1 && !holes[i+1]) ||
          (i>=W && !holes[i-W]) || (i<N-W && !holes[i+W])) {
        queue[tail++]=i;
        depth[i]=1;
      } else depth[i]=-1;
    }
    if (!tail) { if (holes[0]) data.fill(0); return; }
    let a=0,b=0,c=0,t=0,n=0,d=0;
    function visit(j) {
      const dj=depth[j];
      if (dj<0) { queue[tail++]=j; depth[j]=d+1; return; }
      if (dj>=d) return;
      const k=4*j, alpha=data[k+3];
      a+=data[k]*alpha; b+=data[k+1]*alpha; c+=data[k+2]*alpha;
      t+=alpha; n++;
    }
    for (let head=0;head<tail;head++) {
      const i=queue[head], x=i%W,k=i*4;
      a=b=c=t=n=0; d=depth[i];
      if (x) visit(i-1);
      if (x<W-1) visit(i+1);
      if (i>=W) visit(i-W);
      if (i<N-W) visit(i+W);
      data[k]=a/(t||1); data[k+1]=b/(t||1); data[k+2]=c/(t||1); data[k+3]=t/n;
    }
    // Two symmetric sweeps reduce seams in large, softly shaded regions.
    for (let pass=0;pass<2;pass++) {
      for (let j=0;j<tail;j++) {
        const i=queue[pass ? tail-1-j : j];
        if (i<W || i>=N-W || i%W===0 || i%W===W-1 || data[i*4+3]<255) continue;
        for (let k=i*4;k<i*4+3;k++)
          data[k]=(data[k]*2+data[k-4]+data[k+4]+data[k-W*4]+data[k+W*4])/6;
      }
    }
  }
  function addSample(map,data,k) {
    const r=data[k],g=data[k+1],b=data[k+2],q=quant(r,g,b);
    const bin=map.get(q);
    if (bin) { bin[0]+=r;bin[1]+=g;bin[2]+=b;bin[3]++; }
    else map.set(q,[r,g,b,1]);
  }
  function mean(bin) { return bin.slice(0,3).map(v=>v/bin[3]); }
  function strongest(map) {
    let best;
    for (const val of map.values()) if (!best || val[3]>best[3]) best=val;
    return best && mean(best);
  }
  function linesFor(texts,W,H) {
    const out=[];
    for (const t of (Array.isArray(texts)?texts:[]).slice(0,100)) {
      if (!t || ![t.x,t.y,t.w,t.h].every(Number.isFinite) || t.confidence<0.28) continue;
      const text=String(t.text||'').trim();
      const x=clamp(Math.round(t.x*W),0,W),y=clamp(Math.round(t.y*H),0,H);
      const w=clamp(Math.round((t.x+t.w)*W),0,W)-x, h=clamp(Math.round((t.y+t.h)*H),0,H)-y;
      if (w<3 || h<4 || !text || w*h>W*H*0.8) continue;
      out.push({x,y,w,h,text,confidence:t.confidence ?? 1});
    }
    out.sort((a,b)=>b.w*b.h*b.confidence-a.w*a.h*a.confidence);
    const keep=[];
    for (const a of out) {
      if (keep.some(b=>{
        const w=Math.min(a.x+a.w,b.x+b.w)-Math.max(a.x,b.x);
        const h=Math.min(a.y+a.h,b.y+b.h)-Math.max(a.y,b.y);
        return w>0 && h>0 && w*h>0.65*Math.min(a.w*a.h,b.w*b.h);
      })) continue;
      keep.push(a);
      if (keep.length===MAX_LINES) break;
    }
    return keep.sort((a,b)=>a.y-b.y || a.x-b.x);
  }
  // Vision boxes often contain substantial leading. Fit to the visible strokes
  // using the same font family as the editor, including ascender/descender offsets.
  function fitWord(text,ink,frame,W,H) {
    const {x,y,w,h}=frame;
    const iw=ink.r-ink.x,ih=ink.b-ink.y;
    if (!iw || !ih || iw<w*.42 || ih<h*.35 || text.length>100)
      return {x,y,w,h,size:Math.max(4,Math.round(h*.98)),bold:ink.n>w*h*.22};
    const test=canvas(2,2),ctx=test.getContext('2d',{willReadFrequently:true});
    const probe=48;
    function measure(bold) {
      const font=(bold?'700 ':'400 ')+probe+'px "PingFang SC",sans-serif';
      ctx.font=font;
      test.width=Math.ceil(ctx.measureText(text).width+probe);
      test.height=2*probe;
      ctx.font=font;ctx.textAlign='center';ctx.textBaseline='middle';
      const m=ctx.measureText(text);
      ctx.fillText(text,test.width/2,test.height/2);
      const rgba=ctx.getImageData(0,0,test.width,test.height).data;
      let count=0;
      for (let i=3;i<rgba.length;i+=4) count+=rgba[i]/255;
      const rw=Math.max(1,m.actualBoundingBoxLeft+m.actualBoundingBoxRight);
      const rh=Math.max(1,m.actualBoundingBoxAscent+m.actualBoundingBoxDescent);
      return {m,rw,rh,density:count/(rw*rh)};
    }
    const normal=measure(false),heavy=measure(true);
    test.width=test.height=1;
    const bold=ink.n/(iw*ih)>(normal.density+heavy.density)*.49;
    const {m,rw,rh}=bold?heavy:normal;
    const sy=ih/rh,sx=iw/rw;
    const scale=sy>sx*.86 && sy<sx*1.15 ? .6*sx+.4*sy : sy;
    const size=clamp(Math.round(probe*scale),4,Math.max(4,Math.round(h*1.35)));
    const width=Math.min(W,Math.ceil(Math.min(w*1.15,sx*m.width+1)));
    const height=Math.min(H,Math.max(size,ih));
    const centerX=(ink.x+ink.r+(m.actualBoundingBoxLeft-m.actualBoundingBoxRight)*sx)/2;
    const centerY=(ink.y+ink.b+(m.actualBoundingBoxAscent-m.actualBoundingBoxDescent)*size/probe)/2;
    return {x:clamp(Math.round(centerX-width/2),0,W-width),y:clamp(Math.round(centerY-height/2),0,H-height),w:width,h:height,size,bold};
  }

  // Only mask likely ink. Retain texture and counters inside the OCR box.
  function liftText(data,W,H,texts,holes) {
    const result=[], core=new Uint8Array(W*H);
    for (const {text,x,y,w,h} of linesFor(texts,W,H)) {
      const pad=clamp(Math.round(h*.12),2,16);
      const l=Math.max(0,x-pad),r=Math.min(W,x+w+pad),u=Math.max(0,y-pad),v=Math.min(H,y+h+pad);
      const ring=new Map(), inside=new Map();
      let outer=0, outsideClear=0;
      for (let j=u;j<v;j++) for (let i=l;i<r;i++) {
        const k=(j*W+i)*4, inner=i>=x && i<x+w && j>=y && j<y+h;
        if (!inner) { outer++; if (data[k+3]<48) outsideClear++; }
        if (data[k+3]>80) addSample(inner?inside:ring,data,k);
      }
      if (!inside.size) continue;
      const clear=outer && outsideClear>outer*.7;
      const bg=strongest(ring)||strongest(inside);
      let fg=null,score=0;
      for (const [q,bin] of inside) {
        const rgb=mean(bin), contrast=clear?255:Math.sqrt(dist(...rgb,bg));
        if (contrast<18) continue;
        const surrounding=(ring.get(q)?.[3]||0)*w*h/Math.max(1,outer);
        const s=contrast*Math.sqrt(bin[3])/(1+surrounding/bin[3]);
        if (s>score) { score=s;fg=rgb; }
      }
      if (!fg) continue;
      const dr=fg[0]-bg[0],dg=fg[1]-bg[1],db=fg[2]-bg[2],dd=dr*dr+dg*dg+db*db;
      const threshold=Math.max(25**2,.075*dd), jitter=Math.max(1,Math.round(h*.045));
      let ink=0;
      const solid=box(W,H);
      const x0=Math.max(0,x-jitter),x1=Math.min(W,x+w+jitter),y0=Math.max(0,y-jitter),y1=Math.min(H,y+h+jitter);
      for (let j=y0;j<y1;j++) for (let i=x0;i<x1;i++) {
        const idx=j*W+i,k=idx*4;
        if (!data[k+3]) continue;
        const R=data[k]-bg[0],G=data[k+1]-bg[1],B=data[k+2]-bg[2];
        const fraction=(R*dr+G*dg+B*db)/(dd||1);
        if (clear ? data[k+3]>10 :
            fraction>.16 && (R*R+G*G+B*B-fraction*fraction*dd)<threshold) {
          core[idx]=1; ink++;
          if (clear ? data[k+3]>128 : fraction>.52) include(solid,i,j);
        }
      }
      if (ink>=Math.max(2,w*h*.008) && solid.n>0 && solid.n<w*h*.97) {
        const radius=clamp(Math.round(h*.018),1,3);
        for (let j=y0;j<y1;j++) for (let i=x0;i<x1;i++) if (core[j*W+i]) {
          for (let dy=Math.max(0,j-radius);dy<=Math.min(H-1,j+radius);dy++)
            holes.fill(1,dy*W+Math.max(0,i-radius),dy*W+Math.min(W,i+radius+1));
        }
        const metrics=fitWord(text,solid,{x,y,w,h},W,H);
        result.push({kind:'text',name:text.slice(0,24),text,color:hex(fg),...metrics});
      }
      for (let j=y0;j<y1;j++) core.fill(0,j*W+x0,j*W+x1);
    }
    if (result.length) repair(data,holes,W,H);
    return result;
  }

  // A grayscale mask is interpreted as coverage. Restrict decoding to inline PNGs.
  async function subjects(data,W,H,masks,limit) {
    const labels=new Uint8Array(W*H),alpha=new Uint8Array(W*H);
    let next=0;
    for (const url of (Array.isArray(masks)?masks:[]).slice(0,6)) {
      if (next>=limit || typeof url!=='string' || !/^data:image\/png;base64,/i.test(url)) continue;
      const image=new Image();
      image.src=url;
      try { await image.decode(); } catch (_) { continue; }
      const c=canvas(W,H),ctx=c.getContext('2d');
      ctx.drawImage(image,0,0,W,H);
      const pixels=ctx.getImageData(0,0,W,H).data;
      c.width=c.height=1;
      let n=0;
      for (let p=0;p<pixels.length;p+=4) if (pixels[p]*pixels[p+3]>255*125 && data[p+3]) n++;
      if (n<Math.max(2,W*H*.0001) || n>W*H*.985) continue;
      next++;
      for (let i=0;i<labels.length;i++) {
        const k=i*4,a=Math.round(pixels[k]*pixels[k+3]/255);
        if (data[k+3] && a>=20 && a>alpha[i]) {
          labels[i]=next;alpha[i]=a;
        }
      }
    }
    return next?{labels,alpha,kind:'主体'}:null;
  }

  function edgeColor(data,W,H) {
    const bins=new Map(),edge=Math.max(1,Math.round(Math.min(W,H)*.012));
    let clear=0,total=0;
    for (let y=0;y<H;y++) for (let x=0;x<W;x++) {
      if (x>=edge && x<W-edge && y>=edge && y<H-edge) { x=W-edge-1; continue; }
      const k=(y*W+x)*4;
      total++;
      if (data[k+3]<40) clear++;
      else addSample(bins,data,k);
    }
    if (clear>total*.32) return {clear:true};
    const bg=strongest(bins);
    if (!bg) return null;
    let similar=0,near=0;
    for (const bin of bins.values()) {
      const d=dist(...mean(bin),bg);
      if (d<34**2) similar+=bin[3];
      if (d<12**2) near+=bin[3];
    }
    if (similar<total*.38) return null;
    const flat=bins.size<=15 && near>total*.94 && bg.every(Number.isInteger);
    return {bg,tolerance:flat?1:near>total*.79?12:31};
  }

  // Group at a small working scale, but preserve full-resolution RGB and alpha.
  function parts(data,W,H,limit) {
    const edge=edgeColor(data,W,H);
    if (!edge) return null;
    const cell=Math.max(1,Math.ceil(Math.max(W,H)/850)), w=Math.ceil(W/cell),h=Math.ceil(H/cell);
    const map=new Int32Array(w*h),q=new Int32Array(w*h),labels=new Uint8Array(W*H);
    const cutoff=edge.tolerance**2;
    let count=0;
    for (let y=0,p=0;y<H;y++) for (let x=0;x<W;x++,p++) {
      const k=p*4;
      if (!data[k+3] || (!edge.clear && dist(data[k],data[k+1],data[k+2],edge.bg)<cutoff)) continue;
      labels[p]=1; count++;
      map[Math.floor(y/cell)*w+Math.floor(x/cell)]=-1;
    }
    if (!count || (!edge.clear && count>W*H*.88)) return null;
    const groups=[];
    for (let i=0;i<map.length;i++) if (map[i]<0) {
      const b=box(w,h),id=groups.length+1;
      let head=0,tail=1;
      q[0]=i;map[i]=id;
      while (head<tail) {
        const index=q[head++],x=index%w,y=Math.floor(index/w);
        include(b,x,y);
        for (let j=Math.max(0,y-1);j<=Math.min(h-1,y+1);j++)
          for (let k=j*w+Math.max(0,x-1);k<=j*w+Math.min(w-1,x+1);k++)
            if (map[k]<0) { map[k]=id; q[tail++]=k; }
      }
      b.id=id; groups.push(b);
    }
    if (!groups.length) return null;
    groups.sort((a,b)=>b.n-a.n);
    const remap=new Uint8Array(groups.length+1);
    const minimum=Math.min(groups[0].n,Math.max(3,Math.ceil(w*h*.000055),groups[0].n*.0015));
    const keep=groups.filter(g=>g.n>=minimum).slice(0,limit);
    if (!keep.length || (edge.clear && keep.length===1)) return null;
    for (const g of groups) {
      let best=Infinity,id=0;
      for (let s=0;s<keep.length;s++) {
        const a=keep[s];
        if (a===g) {id=s+1;break;}
        const dx=Math.max(0,g.x-a.r,a.x-g.r),dy=Math.max(0,g.y-a.b,a.y-g.b);
        const d=dx*dx+dy*dy;
        if (d<best) {best=d;id=s+1;}
      }
      // Keep isolated specks on the background so they don't enlarge every crop.
      remap[g.id]=!edge.clear && g.n<minimum && best>(Math.min(w,h)*.05)**2?0:id;
    }
    for (let y=0,p=0;y<H;y++) for (let x=0;x<W;x++,p++)
      if (labels[p]) labels[p]=remap[map[Math.floor(y/cell)*w+Math.floor(x/cell)]];
    return {labels,kind:'元素',clear:edge.clear};
  }

  function palette(data,W,H) {
    // Weighted k-means on a 15-bit histogram. Cluster IDs partition the original
    // pixels instead of repainting them, including antialiased and translucent ones.
    const weights=new Float64Array(32768),R=new Float64Array(32768),G=new Float64Array(32768),B=new Float64Array(32768);
    const bins=[];
    let total=0;
    for (let k=0;k<data.length;k+=4) {
      const a=data[k+3];
      if (!a) continue;
      const r=data[k],g=data[k+1],b=data[k+2],q=quant(r,g,b);
      if (!weights[q]) bins.push(q);
      total+=a;weights[q]+=a;R[q]+=a*r;G[q]+=a*g;B[q]+=a*b;
    }
    if (!total) return null;
    bins.sort((a,b)=>weights[b]-weights[a]);
    for (const q of bins) { R[q]/=weights[q];G[q]/=weights[q];B[q]/=weights[q]; }
    const colors=[],nearest=new Float64Array(32768).fill(Infinity),ids=new Uint8Array(32768);
    let seed=bins[0];
    while (colors.length<7 && seed!==-1) {
      const center=[R[seed],G[seed],B[seed]];colors.push(center);
      seed=-1;
      let best=0;
      for (const q of bins) {
        nearest[q]=Math.min(nearest[q],dist(R[q],G[q],B[q],center));
        const value=nearest[q]*Math.sqrt(weights[q]);
        if (nearest[q]>=42**2 && value>best) {seed=q;best=value;}
      }
    }
    if (colors.length<2) return null;
    for (let pass=0;pass<8;pass++) {
      const sums=colors.map(()=>[0,0,0,0]);
      for (const q of bins) {
        let best=Infinity,id=0;
        for (let i=0;i<colors.length;i++) {
          const d=dist(R[q],G[q],B[q],colors[i]);
          if (d<best) {best=d;id=i;}
        }
        const s=sums[id],a=weights[q];
        s[0]+=a*R[q]; s[1]+=a*G[q]; s[2]+=a*B[q]; s[3]+=a;
        ids[q]=id+1;
      }
      if (pass===5) {
        for (let j=colors.length-1;j>=0;j--)
          if (sums[j][3]<total*.002 && colors.length>2) { colors.splice(j,1);sums.splice(j,1); }
      }
      for (let i=0;i<colors.length;i++) if (sums[i][3]) colors[i]=mean(sums[i]);
    }
    const labels=new Uint8Array(W*H);
    for (let i=0,k=0;i<labels.length;i++,k+=4)
      if (data[k+3]) labels[i]=ids[quant(data[k],data[k+1],data[k+2])];
    return {labels,colors,clear:true,kind:'色组'};
  }

  // Undo the old background color in partially covered pixels. The minimum alpha
  // keeps recovered RGB in gamut and the initial composite close to the source.
  function unmix(dst,k,src,p,bg,coverage) {
    let a=coverage/255;
    for (let j=0;j<3;j++) {
      const front=src[p+j],back=bg[p+j];
      if (front<back) a=Math.max(a,(back-front)/back);
      if (front>back) a=Math.max(a,(front-back)/(255-back));
    }
    const opacity=Math.ceil(255*a);
    dst[k+3]=opacity;
    for (let j=0;j<3;j++) dst[k+j]=bg[p+j]+(src[p+j]-bg[p+j])*255/opacity;
  }

  function render(data,W,H,seg,ink) {
    const out=[];
    if (!seg) return [layer('背景',data,0,0,W,H,ink)];
    const {labels,alpha,clear,colors,kind}=seg;
    const bounds=[];
    for (let y=0,p=0;y<H;y++) for (let x=0;x<W;x++,p++) if (labels[p] && data[p*4+3]) {
      const id=labels[p];
      if (!bounds[id]) bounds[id]={...box(W,H),id};
      include(bounds[id],x,y);
    }
    let bg;
    if (!clear) {
      bg=data.slice();
      const holes=new Uint8Array(W*H);
      for (let i=0;i<holes.length;i++) {
        if (labels[i]) holes[i]=1;
        else if (ink && ink[i]) holes[i]=1;
      }
      repair(bg,holes,W,H);
      // Semitransparent source pixels belong to their own layer only.
      for (let i=0;i<labels.length;i++) if (labels[i] && data[i*4+3]<255) bg.fill(0,i*4,i*4+4);
      if (bg.some((value,i)=>i%4===3 && value)) out.push(layer('背景',bg,0,0,W,H,holes));
    }
    const ordered=bounds.filter(Boolean).sort((a,b)=>b.n-a.n);
    for (let n=0;n<ordered.length;n++) {
      const {id,x,y,r,b}=ordered[n],w=r-x,h=b-y;
      const dst=new Uint8ClampedArray(w*h*4),pixels=new Uint32Array(dst.buffer),original=new Uint32Array(data.buffer);
      const underneath=ink?new Uint8Array(w*h):null;
      for (let j=y,q=0;j<b;j++) for (let i=x;i<r;i++,q++) {
        const p=j*W+i;
        if (labels[p]!==id) continue;
        pixels[q]=original[p];
        if (underneath && ink[p]) underneath[q]=1;
        if (bg && alpha && alpha[p]<255 && data[p*4+3]===255 && bg[p*4+3]===255)
          unmix(dst,q*4,data,p*4,bg,alpha[p]);
      }
      out.push(layer(colors?'色组 '+(n+1)+' · '+hex(colors[id-1]):kind+' '+(n+1),dst,x,y,w,h,underneath));
    }
    return out;
  }

  window.splitImage=async function splitImage(sourceCanvas,mode='auto',analysis={}) {
    const W=sourceCanvas?.width,H=sourceCanvas?.height;
    if (!W || !H || typeof sourceCanvas.getContext!=='function') throw new Error('请先选择一张有效的图片。');
    if (W*H>12000000 || W>8192 || H>8192) throw new Error('图片太大，请先将长边缩小到 2048 像素左右。');
    if (!['auto','subject','text','parts','color'].includes(mode)) throw new Error('请选择有效的分层方式。');
    let data;
    try { data=sourceCanvas.getContext('2d').getImageData(0,0,W,H).data; }
    catch (_) { throw new Error('无法读取图片像素，请使用本地 PNG 或 JPG 文件。'); }
    let ink=null,words=[];
    if ((mode==='auto'||mode==='text') && analysis?.texts?.length) {
      ink=new Uint8Array(W*H);
      words=liftText(data,W,H,analysis.texts,ink);
      if (!words.length) ink=null;
    }
    if (mode==='text' && !words.length)
      throw new Error(analysis?.error || '没有识别到清晰的文字，请换一张正面、清晰的图片。');
    const limit=MAX_LAYERS-words.length-1;
    let seg=null;
    if (mode==='auto'||mode==='subject') seg=await subjects(data,W,H,analysis?.masks,limit);
    if (!seg && (mode==='parts'||mode==='auto'||mode==='subject')) seg=parts(data,W,H,limit);
    if (!seg && (mode==='color'||(mode==='auto'&&!words.length))) seg=palette(data,W,H);
    if (!seg && !words.length) {
      if (mode==='subject') throw new Error(analysis?.error || '没有找到独立主体。请试试主体与背景对比更明显的图片。');
      if (mode==='parts') throw new Error('未找到可分离的元素，请使用纯色或透明背景的多元素图片。');
      throw new Error('图片缺少可分离的颜色或元素，请换一张图片。');
    }
    const result=render(data,W,H,seg,ink).concat(words);
    if (result.length<2) throw new Error('没有找到可独立编辑的多个图层，请尝试其他分层方式。');
    return result;
  };
})();
