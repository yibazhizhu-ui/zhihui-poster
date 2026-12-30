(()=>{
'use strict';
const $=id=>document.getElementById(id),all=(q,r=document)=>Array.from(r.querySelectorAll(q)),board=$('board'),ctx=board.getContext('2d'),native=window.webkit?.messageHandlers?.native;
const shapes={
folder:'M2 6Q2 4 4 4H9L12 7H20Q22 7 22 9V18Q22 20 20 20H4Q2 20 2 18Z M2 10H22',
save:'M4 3H16L21 8V21H3V3Z M7 3V10H16V3 M7 21V14H17V21',
undo:'M9 4L3 10L9 16M3 10H14Q21 10 21 17V20',redo:'M15 4L21 10L15 16M21 10H10Q3 10 3 17V20',
help:'M22 12A10 10 0 1 1 2 12A10 10 0 1 1 22 12M9 9A3 3 0 1 1 14 11Q12 12 12 14M12 17V17.2',
download:'M12 3V15M7 10L12 15L17 10M3 16V20H21V16',
photo:'M5 3H19Q21 3 21 5V19Q21 21 19 21H5Q3 21 3 19V5Q3 3 5 3M3 17L9 11L15 17L18 14L21 17M17 8A1.5 1.5 0 1 1 14 8A1.5 1.5 0 1 1 17 8',
text:'M4 8V4H20V8M12 4V20M8 20H16',shape:'M2 2H14V8M2 2V14H8M22 15A7 7 0 1 1 8 15A7 7 0 1 1 22 15',up:'M12 20V4M5 11L12 4L19 11',down:'M12 4V20M5 13L12 20L19 13',
copy:'M9 9H21V21H9ZM5 15H3V3H15V5',trash:'M3 6H21M10 3H14M5 6L6 21H18L19 6M10 10V17M14 10V17',
magic:'M10 3Q10 11 2 12Q10 13 10 21Q11 13 18 12Q11 11 10 3M19 2V8M16 5H22M19 17V21M17 19H21',
cut:'M9 6A3 3 0 1 1 3 6A3 3 0 1 1 9 6M9 18A3 3 0 1 1 3 18A3 3 0 1 1 9 18M8 8L21 21M8 16L21 3',
heal:'M4 13L13 4Q20 -2 23 7L21 11L11 21Q3 26 2 17L4 13ZM9 9L16 16M13 6L19 12M6 12L13 19',
compare:'M12 2V22M9 5H3V19H9M15 5H21V19H15',minus:'M5 12H19',plus:'M5 12H19M12 5V19',fit:'M3 9V3H9M15 3H21V9M21 15V21H15M9 21H3V15',
eye:'M2 12Q12 -3 22 12Q12 27 2 12ZM15 12A3 3 0 1 1 9 12A3 3 0 1 1 15 12',
off:'M3 3L21 21M7 7Q4 9 2 12Q8 21 16 18M10 5Q17 3 22 12L19 16',
lock:'M5 10H19V21H5ZM8 10V7A4 4 0 0 1 16 7V10M12 14V17',
unlock:'M5 10H19V21H5ZM8 10V7A4 4 0 0 1 16 7M12 14V17',
link:'M9 15L15 9M11 6L14 3A5 5 0 0 1 21 10L18 13M13 18L10 21A5 5 0 0 1 3 14L6 11',
x:'M5 5L19 19M19 5L5 19',left:'M4 5H20M4 10H13M4 15H20M4 20H13',center:'M4 5H20M8 10H16M4 15H20M8 20H16',right:'M4 5H20M11 10H20M4 15H20M11 20H20'};
const icon=n=>'<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="'+shapes[n]+'"/></svg>';
all('[data-i]').forEach(b=>b.insertAdjacentHTML('afterbegin',icon(b.dataset.i)));
const esc=s=>String(s).replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]));
const clamp=(v,min,max)=>Math.max(min,Math.min(max,v)),rnd=v=>Math.round(v*10)/10;
const canvas=(w,h)=>{const c=document.createElement('canvas');c.width=Math.max(1,Math.round(w));c.height=Math.max(1,Math.round(h));return c};
const loadImage=src=>new Promise((resolve,reject)=>{const im=new Image();im.onload=()=>resolve(im);im.onerror=()=>reject(Error('无法读取这张图片，请尝试 PNG 或 JPG。'));im.src=src});
const blobURL=b=>new Promise((ok,no)=>{const f=new FileReader();f.onload=()=>ok(f.result);f.onerror=no;f.readAsDataURL(b)});
const delay=ms=>new Promise(r=>setTimeout(r,ms));
let timer;
function notify(msg,ms=3600){clearTimeout(timer);$('toast').textContent=msg;$('toast').hidden=false;timer=setTimeout(()=>$('toast').hidden=true,ms)}
function fail(e){console.error(e);notify(e?.message||String(e),6500)}
async function working(msg,fn){
 if($('busy').open)return;
 $('progress').textContent=msg;$('busy').showModal();
 try{await delay(32);return await fn()}catch(e){fail(e)}finally{$('busy').close()}
}
$('busy').oncancel=e=>e.preventDefault();
function modal(title,body,actions=''){
 const d=$('modal');if(d.open)d.close();
 d.innerHTML='<div class="spread"><h3>'+title+'</h3><button id="close" class="icon" aria-label="关闭">'+icon('x')+'</button></div>'+body+(actions?'<div class="controls">'+actions+'</div>':'');
 $('close').onclick=()=>d.close();d.showModal();
}
function button(a,t,it='',css='',title=''){return '<button class="'+css+'" data-act="'+a+'" title="'+esc(title||t)+'">'+(it?icon(it):'')+t+'</button>'}
const fonts={'PingFang SC':'苹方','Songti SC':'宋体','Kaiti SC':'楷体','Hiragino Sans GB':'冬青黑体','STHeiti':'华文黑体','STSong':'华文宋体','Arial':'Arial','Avenir Next':'Avenir Next','Georgia':'Georgia','Times New Roman':'Times New Roman','Helvetica Neue':'Helvetica Neue','Courier New':'Courier New','Impact':'Impact'};
let seq=0;
const make=(kind,p={})=>({id:++seq,kind,name:'图层',x:0,y:0,w:320,h:220,angle:0,opacity:100,hidden:false,lock:false,ratio:true,color:'#1c3540',...p});
const textLayer=(text,x,y,w,size,color,opts={})=>make('text',{name:text,text,x,y,w,h:size*1.2,size,color,bold:false,italic:false,align:'center',spacing:0,leading:1.2,font:'PingFang SC',...opts});
const imageLayer=(im,name,x,y,w,h)=>make('image',{im,src:im.src,name,x,y,w,h});
let doc={name:'山野漫游',w:1080,h:1350,bg:'#fff6dc',layers:[]},selected=null,zoom=1,autoFit=true,drag=null,preview=null,dirty=false;
function setDirty(v){
 if(dirty!==v){dirty=v;native?.postMessage({action:'changed',data:v?'yes':'no'}).catch(()=>{})}
}
const current=()=>doc.layers.find(l=>l.id===selected);
let past=[],future=[],lastEdit='',lastTime=0;
const snap=()=>({doc:{...doc,layers:doc.layers.map(l=>({...l}))},selected});
function remember(key=''){
 const now=Date.now();preview=null;
 if(!key||lastEdit!==key||now-lastTime>700){past.push(snap());if(past.length>35)past.shift()}
 setDirty(true);lastEdit=key;lastTime=now;future=[];toolbar()
}
function travel(back){
 const a=back?past:future,b=back?future:past;if(!a.length)return;b.push(snap());
 const v=a.pop();doc=v.doc;selected=v.selected;preview=null;lastEdit='';setDirty(true);fit();refresh();
}
const setDisabled=(action,disabled)=>all('[data-act="'+action+'"]').forEach(b=>b.disabled=!!disabled);
function toolbar(){
 const l=current(),index=doc.layers.indexOf(l);
 setDisabled('undo',!past.length);setDisabled('redo',!future.length);
 setDisabled('up',!l||l.lock||index>=doc.layers.length-1);setDisabled('down',!l||l.lock||index<=0);
 setDisabled('copy',!l);setDisabled('delete',!l||l.lock);
 setDisabled('compare',!doc.layers.some(o=>o.backup));
 const b=document.querySelector('[data-act=compare]');b.classList.toggle('choice',!!preview);b.innerHTML=icon('compare')+(preview?'回到编辑':'原图对比');
 $('sizeBtn').textContent=doc.w+' × '+doc.h+' px';
 $('zoom').textContent=Math.round(zoom*100)+'%';
}
const deg=a=>a*Math.PI/180;
function typeface(l){return (l.italic?'italic ':'')+(l.bold?'700 ':'400 ')+l.size+'px "'+l.font+'","PingFang SC",sans-serif'}
function paintLayer(c,l){
 c.save();c.globalAlpha=clamp(l.opacity/100,0,1);
 c.translate(l.x+l.w/2,l.y+l.h/2);c.rotate(deg(l.angle));c.translate(-l.w/2,-l.h/2);
 c.fillStyle=l.color;
 if(l.kind==='image')c.drawImage(l.im,0,0,l.w,l.h);
 else if(l.kind==='shape'){
 c.beginPath();if(l.shape==='ellipse')c.ellipse(l.w/2,l.h/2,l.w/2,l.h/2,0,0,Math.PI*2);else c.roundRect(0,0,l.w,l.h,Math.max(0,l.radius||0));c.fill()
 }else{
 c.font=typeface(l);c.textAlign=l.align;c.textBaseline='middle';
 if('letterSpacing' in c)c.letterSpacing=l.spacing+'px';
 const x=l.align==='center'?l.w/2:l.align==='right'?l.w:0;
 const rows=l.text.split('\n');
 rows.forEach((s,i)=>{const y=l.h/2+(i-(rows.length-1)/2)*l.size*l.leading;c.fillText(s,x,y,l.w)});
 }
 c.restore()
}
function render(c,actual=false){
 c.save();c.fillStyle=doc.bg;c.fillRect(0,0,doc.w,doc.h);c.imageSmoothingEnabled=true;c.imageSmoothingQuality='high';
 const original=!actual&&preview?doc.layers.find(l=>l.id===preview):null;
 if(original)paintLayer(c,{...original,opacity:100});else doc.layers.forEach(l=>{if(!l.hidden)paintLayer(c,l)});
 c.restore();
}
function flatten(){const c=canvas(doc.w,doc.h);render(c.getContext('2d'),true);return c}
function draw(){
 if(board.width!==doc.w||board.height!==doc.h){board.width=doc.w;board.height=doc.h}
 render(ctx);
 const l=current(),r=$('outline');
 r.hidden=!l||l.hidden||l.lock||!!preview;
 if(!r.hidden)Object.assign(r.style,{left:l.x*zoom+'px',top:l.y*zoom+'px',width:l.w*zoom+'px',height:l.h*zoom+'px',transform:'rotate('+l.angle+'deg)'});
}
function view(){
 const w=doc.w*zoom,h=doc.h*zoom;
 Object.assign($('frame').style,{width:w+'px',height:h+'px'});
 Object.assign($('pad').style,{width:Math.ceil(w+72)+'px',height:Math.ceil(h+68)+'px'});
 toolbar();draw()
}
function fit(){autoFit=true;const vp=$('viewport');zoom=Math.max(.02,Math.min((vp.clientWidth-76)/doc.w,(vp.clientHeight-74)/doc.h,4));view()}
new ResizeObserver(()=>{if(autoFit)fit()}).observe($('viewport'));
function thumbnail(l){
 if(l.kind==='image')return '<img draggable="false" src="'+l.src+'" alt="">';
 if(l.kind==='text')return icon('text');
 return '<span style="display:block;width:17px;height:17px;background:'+l.color+';border-radius:'+(l.shape==='ellipse'?'50%':'2px')+'"></span>'
}
function layerList(){
 const root=$('layers'),scroll=root.scrollTop;
 $('count').textContent=doc.layers.length;
 root.innerHTML=[...doc.layers].reverse().map(l=>'<div class="layer '+(l.id===selected?'on':'')+(l.hidden?' invisible':'')+'" data-id="'+l.id+'"><div class="bubble">'+thumbnail(l)+'</div><span class="title" title="'+esc(l.name)+'">'+esc(l.name||'空白文字')+'</span><button class="icon '+(l.lock?'':'unlocked')+'" data-toggle="lock" title="'+(l.lock?'解锁':'锁定')+'">'+icon(l.lock?'lock':'unlock')+'</button><button class="icon" data-toggle="hidden" title="'+(l.hidden?'显示':'隐藏')+'">'+icon(l.hidden?'off':'eye')+'</button></div>').join('')+
 '<div class="layer '+(selected===null?'on':'')+'" data-id="0"><div class="bubble" style="background:'+doc.bg+'"></div><span class="title">画布背景</span></div>';
 root.scrollTop=scroll
}
$('layers').onclick=e=>{
 const row=e.target.closest('.layer');if(!row)return;
 const l=doc.layers.find(q=>q.id===Number(row.dataset.id));const type=e.target.closest('[data-toggle]')?.dataset.toggle;
 if(type&&l){remember();l[type]=!l[type]}else selected=l?.id??null;
 preview=null;refresh()
};
function slider(t,key,min,max,v,step=1,numberMax=max){
 return '<div class="lineedit"><span>'+t+'</span><input aria-label="'+t+'" data-key="'+key+'" type="range" min="'+min+'" max="'+max+'" step="'+step+'" value="'+v+'"><input aria-label="'+t+'数值" data-key="'+key+'" type="number" min="'+min+'" max="'+numberMax+'" step="'+step+'" value="'+rnd(v)+'"></div>'
}
function field(key,t,v,min=-30000,max=30000){return '<label class="unitbox"><span>'+t+'</span><input aria-label="'+t+'" type="number" min="'+min+'" max="'+max+'" data-key="'+key+'" value="'+rnd(v)+'"></label>'}
function palette(t,k,color){
 return '<div class="palette"><input aria-label="'+t+'" type="color" data-key="'+k+'" value="'+color+'"><span>'+t+'</span>'+['#222631','#ffffff','#ec583e','#f6b63f','#0c7772','#6549e9'].map(v=>'<button data-color="'+v+'" data-prop="'+k+'" title="'+v+'" style="background:'+v+'"></button>').join('')+'</div>'
}
const fmt=(a,t,n,on,title)=>button(a,t,n,on?'choice':'',title);
function properties(){
 const l=current(),el=$('properties');
 let s='';
 if(!l){
 s='<div class="panel"><h3>画布设置</h3><div class="spread">'+doc.w+' × '+doc.h+' px '+button('size','调整尺寸','','line')+'</div>'+palette('底色','bg',doc.bg)+'</div><div class="panel"><h3>从一张图片开始</h3><p class="muted">导入海报，选中图片图层后使用「智能分层」。也可以直接拖入图片。</p><div class="controls">'+button('import','导入图片','photo','light')+'</div></div>';
 }else if(l.lock){s='<div class="panel"><h3>图层已锁定</h3>'+button('unlock','解锁后编辑','unlock','line')+'</div>'}
 else{
 if(l.kind==='text'){
 s+='<div class="panel"><div class="spread"><h3>文字</h3><small>实时预览</small></div><textarea rows="2" aria-label="文字内容" data-key="text" maxlength="2000">'+esc(l.text)+'</textarea>'+
 '<select style="margin-top:7px" aria-label="字体" data-key="font">'+Object.entries(fonts).map(([f,t])=>'<option value="'+f+'" '+(f===l.font?'selected':'')+'>'+t+'</option>').join('')+'</select>'+
 slider('字号','size',4,Math.min(650,Math.max(180,doc.w*.28)),l.size,1,3000)+
 '<div class="controls" style="margin-top:11px">'+fmt('bold','<b>B</b>','',l.bold,'粗体')+fmt('italic','<em>I</em>','',l.italic,'斜体')+
 ['left','center','right'].map((a,i)=>fmt(a,'',a,l.align===a,['左对齐','居中','右对齐'][i])).join('')+'</div>'+
 palette('字色','color',l.color)+slider('字距','spacing',-10,90,l.spacing,1,300)+slider('行距','leading',.7,2.8,l.leading,.05,5)+'</div>'
 }else if(l.kind==='image'){
 s+='<div class="panel"><div class="spread"><h3>图片</h3><small>'+l.im.naturalWidth+' × '+l.im.naturalHeight+'</small></div><div class="controls">'+button('replace','替换图片','','line')+button('cover','铺满画布','','line')+'</div>'+
 slider('缩放 %','scale',1,250,l.w/doc.w*100,.1,1000)+'<div class="controls" style="margin-top:14px">'+button('split','智能分层','magic','light')+'</div><div class="controls">'+button('cut','手动分层','','line')+button('heal','局部修补','','line')+'</div></div>'
 }else s+='<div class="panel"><h3>形状</h3>'+palette('填充','color',l.color)+(l.shape==='rect'?slider('圆角','radius',0,300,l.radius):'')+'</div>';
 s+='<div class="panel"><div class="spread"><h3>位置与尺寸</h3>'+fmt('ratio',l.ratio?'等比':'自由','link',l.ratio,'切换等比缩放')+'</div><div class="bar">'+field('x','X',l.x)+field('y','Y',l.y)+'</div><div class="bar">'+field('w','宽',l.w,1)+field('h','高',l.h,1)+'</div>'+
 '<div class="controls">'+button('centerX','水平居中','','line')+button('centerY','垂直居中','','line')+'</div>'+slider('旋转 °','angle',-180,180,l.angle)+slider('不透明度','opacity',0,100,l.opacity)+'</div>';
 if(l.hidden)s+='<div class="panel">'+button('show','显示图层','eye','line')+'</div>'
 }
 el.innerHTML=s;
}
function refresh(scroll=false){
 $('docname').value=doc.name;draw();toolbar();layerList();properties();
 if(scroll)document.querySelector('.layer.on')?.scrollIntoView({block:'nearest'})
}
function sync(skip){
 const l=current();if(!l)return;
 all('[data-key]',$('properties')).forEach(input=>{
 if(input===skip)return;
 let v=l[input.dataset.key];if(input.dataset.key==='scale')v=l.w/doc.w*100;
 if(v!==undefined&&input.value!==String(v))input.value=typeof v==='number'?rnd(v):v
 })
}
function resizeLayer(l,k,v){
 const r=v/Math.max(.01,l[k]);
 if(l.ratio){l.w*=r;l.h*=r;if(l.kind==='text'){l.size*=r;l.spacing*=r}}
 else {if(k==='h'&&l.kind==='text')l.size*=r;l[k]=v}
}
function edit(k,v,input){
 const l=current();if(!l&&k!=='bg'||l?.lock)return;
 remember((l?.id??'doc')+k);
 if(k==='bg'){doc.bg=v;layerList();draw();return}
 if(k==='scale'){const w=doc.w*v/100,r=w/l.w,cx=l.x+l.w/2,cy=l.y+l.h/2;l.w=w;l.h*=r;l.x=cx-l.w/2;l.y=cy-l.h/2}
 else if(k==='w'||k==='h')resizeLayer(l,k,v);
 else{
 if(k==='size'){const newW=l.w*v/Math.max(.01,l.size);l.x-=(newW-l.w)*(l.align==='center'?.5:l.align==='right'?1:0);l.w=newW}
 if(k==='spacing'){let w=Math.max(10,l.w+(v-l.spacing)*Math.max(1,...l.text.split('\n').map(x=>x.length-1)));if(l.align==='center')l.x+=(l.w-w)/2;l.w=w}
 l[k]=v;
 if(k==='text'){l.name=v.slice(0,35);const title=document.querySelector('.layer.on .title');if(title)title.textContent=l.name||'空白文字'}
 if(['leading','size','text'].includes(k))l.h=l.size*l.leading*l.text.split('\n').length;
 }
 draw();sync(input)
}
$('properties').oninput=e=>{
 const t=e.target,k=t.dataset.key;if(!k)return;
 let v=t.value;
 if(t.type==='number'||t.type==='range'){if(v===''||!Number.isFinite(t.valueAsNumber))return;v=clamp(+v,+t.min,+t.max)}
 edit(k,v,t)
};
$('properties').addEventListener('focusout',e=>{if(e.target.type==='number')sync()});
$('docname').oninput=e=>{doc.name=e.target.value;setDirty(true)};
function add(l){remember();doc.layers.push(l);selected=l.id;refresh(true)}
function point(e){
 const r=board.getBoundingClientRect();return {x:(e.clientX-r.left)/r.width*doc.w,y:(e.clientY-r.top)/r.height*doc.h}
}
function rot(x,y,a){const c=Math.cos(deg(a)),s=Math.sin(deg(a));return {x:x*c-y*s,y:x*s+y*c}}
function hit(l,p){
 if(l.lock||l.hidden||l.opacity===0)return false;
 let a=rot(p.x-l.x-l.w/2,p.y-l.y-l.h/2,-l.angle);const u=a.x/l.w+.5,v=a.y/l.h+.5;
 if(u<0||u>1||v<0||v>1)return false;
 if(l.kind==='image'){sample.clearRect(0,0,1,1);sample.drawImage(l.im,Math.floor(u*l.im.width),Math.floor(v*l.im.height),1,1,0,0,1,1);return sample.getImageData(0,0,1,1).data[3]>15}
 return l.shape!=='ellipse'||(u-.5)**2+(v-.5)**2<=.25
}
const sample=canvas(1,1).getContext('2d',{willReadFrequently:true});
$('frame').onpointerdown=e=>{
 if(e.button!==0)return;e.preventDefault();if(preview){preview=null;refresh();return}
 const p=point(e),handle=e.target.dataset.h;
 const l=handle===undefined?[...doc.layers].reverse().find(o=>hit(o,p)):current();
 selected=l?.id??null;refresh(true);if(!l)return;
 drag={p,old:{...l},l,handle,moved:false};$('frame').setPointerCapture(e.pointerId);
};
$('frame').onpointermove=e=>{
 if(!drag)return;
 const p=point(e),d=drag,old=d.old,l=d.l;
 const dx=p.x-d.p.x,dy=p.y-d.p.y;
 if(!d.moved){if(Math.hypot(dx,dy)*zoom<1.5)return;remember();d.moved=true}
 if(d.handle===undefined){
 l.x=old.x+dx;l.y=old.y+dy;
 if(!e.altKey){if(Math.abs(l.x+(l.w-doc.w)/2)*zoom<4)l.x=(doc.w-l.w)/2;if(Math.abs(l.y+(l.h-doc.h)/2)*zoom<4)l.y=(doc.h-l.h)/2}
 }else{
 const v=rot(dx,dy,-old.angle),sx=[-1,1,1,-1][d.handle],sy=[-1,-1,1,1][d.handle];
 let w=clamp(old.w+v.x*sx,4,30000),h=clamp(old.h+v.y*sy,4,30000);
 if(old.ratio!==e.shiftKey){
 const r=clamp((w*old.w+h*old.h)/(old.w**2+old.h**2),4/Math.max(old.w,old.h),30000/Math.max(old.w,old.h));w=old.w*r;h=old.h*r
 }
 const move=rot((w-old.w)/2*sx,(h-old.h)/2*sy,old.angle);
 l.w=w;l.h=h;l.x=old.x+(old.w-w)/2+move.x;l.y=old.y+(old.h-h)/2+move.y;
 if(l.kind==='text'){l.size=old.size*h/old.h;l.spacing=old.spacing*w/old.w}
 }
 sync();draw()
};
$('frame').onpointerup=$('frame').onpointercancel=$('frame').onlostpointercapture=()=>{drag=null};
$('frame').ondblclick=()=>{const ta=document.querySelector('textarea[data-key=text]');if(ta){ta.focus();ta.select()}};
$('pad').onpointerdown=e=>{if(e.target===$('pad')){selected=null;preview=null;refresh()}};
function raster(im,limit=2400){
 const r=Math.min(1,limit/Math.max(im.width,im.height)),c=canvas(im.width*r,im.height*r);
 c.getContext('2d').drawImage(im,0,0,c.width,c.height);return c
}
function maskBounds(m){
 const w=m.width,h=m.height,p=m.getContext('2d').getImageData(0,0,w,h).data;
 let x=w,y=h,x2=0,y2=0,n=0;
 for(let i=3;i<p.length;i+=4)if(p[i]>10){
 const k=(i-3)/4,a=k%w,b=Math.floor(k/w);n++;x=Math.min(x,a);y=Math.min(y,b);x2=Math.max(x2,a+1);y2=Math.max(y2,b+1)
 }
 if(!n)throw Error('先选中需要处理的区域。');
 return {x,y,w:x2-x,h:y2-y,n}
}
async function repair(src,mask){
 if(!native)throw Error('在纸绘 Mac 版中打开以使用本地补全。');
 const w=src.width,h=src.height,b=maskBounds(mask);
 if(b.n>=w*h*.97)throw Error('选区过大，请保留一部分周围的内容以供补全。');
 const edge=Math.min(Math.max(320,Math.ceil(Math.max(b.w,b.h)*1.55)),Math.max(w,h));
 const sw=Math.min(edge,w),sh=Math.min(edge,h),x=clamp(Math.floor(b.x+(b.w-sw)/2),0,w-sw),y=clamp(Math.floor(b.y+(b.h-sh)/2),0,h-sh);
 const base=canvas(800,800),bc=base.getContext('2d'),mc=canvas(800,800),mm=mc.getContext('2d');
 bc.fillStyle='white';bc.fillRect(0,0,800,800);bc.drawImage(src,x,y,sw,sh,0,0,800,800);
 mm.fillStyle='black';mm.fillRect(0,0,800,800);mm.drawImage(mask,x,y,sw,sh,0,0,800,800);
 const raw=mm.getImageData(0,0,800,800),ar=new Uint32Array(raw.data.buffer),orig=ar.slice();
 for(let i=0;i<ar.length;i++){
 const on=(orig[i]&255)>10||(orig[i-1]&255)>10||(orig[i+1]&255)>10||(orig[i-800]&255)>10||(orig[i+800]&255)>10;
 ar[i]=on?0xffffffff:0xff000000;
 }
 mm.putImageData(raw,0,0);
 const response=await native.postMessage({action:'fill',data:base.toDataURL(),mask:mc.toDataURL()});
 if(!response?.data)throw Error(response?.error||'模型未返回补全结果。');
 const im=await loadImage(response.data),result=canvas(w,h),rc=result.getContext('2d');
 rc.drawImage(src,0,0);
 const patch=canvas(sw,sh),pc=patch.getContext('2d');pc.drawImage(im,0,0,sw,sh);
 pc.globalCompositeOperation='destination-in';pc.drawImage(mask,-x,-y);
 rc.globalCompositeOperation='source-atop';rc.drawImage(patch,x,y);
 window.tightenRepair(src,mask,result,b);
 return result
}
function originalCopy(l){return {...l,id:++seq,name:'原图 · '+l.name,lock:true,backup:true,hidden:true}}
async function installPieces(l,source,parts,useModel){
 const sx=l.w/source.width,sy=l.h/source.height,placed=[];
 let success=0,failures=0;
 for(const p of parts){
 const off=rot((p.x+p.w/2)*sx-l.w/2,(p.y+p.h/2)*sy-l.h/2,l.angle);
 const w=p.w*sx,h=p.h*sy,x=l.x+l.w/2+off.x-w/2,y=l.y+l.h/2+off.y-h/2;
 let item;
 if(p.kind==='shape')item=make('shape',{shape:p.shape,x,y,w,h,color:p.color,name:p.name,radius:0});
 else if(p.kind==='text')item=textLayer(p.text,x,y,w,p.size*sy,p.color,{h,bold:p.bold,name:p.name});
 else{
 let im=await loadImage(p.src);
 if(p.holeCanvas&&useModel){
 $('progress').textContent='正在补全遮挡区域 · '+p.name;
 try{const filled=await repair(raster(im,4096),p.holeCanvas);im=await loadImage(filled.toDataURL());success++}
 catch(e){failures++;console.warn(e)}
 }
 item=imageLayer(im,p.name,x,y,w,h)
 }
 item.angle=l.angle;item.opacity=l.opacity;placed.push(item)
 }
 remember();
 doc.layers.splice(doc.layers.indexOf(l),1,originalCopy(l),...placed);
 selected=(placed.find(o=>o.kind==='image'&&!o.name.startsWith('背景'))||placed.at(-1)).id;
 refresh(true);
 const count=placed.filter(o=>o.kind==='text').length;
 let extra=success?'已补全 '+success+' 层遮挡区域。':'';
 if(failures)extra+='部分区域使用边缘插值，可选中背景再局部修补。';
 if(!success&&!failures&&placed.some(o=>o.name.startsWith('色组')))extra='色组按像素拆分，不推测遮挡关系。需要补全时请用手动分层。';
 notify('已拆为 '+placed.length+' 层'+(count?'，含 '+count+' 个可编辑文本框':'')+'。'+extra+'原图已保留。',6200)
}
async function smart(l,mode,fill){
 const src=raster(l.im,2048);
 if(fill&&['auto','parts','subject'].includes(mode)){
 const primitives=window.vectorStack(src);
 if(primitives){await installPieces(l,src,primitives,false);notify('已识别为独立几何图层，并按轮廓补全遮挡。');return}
 }
 let info={};
 if(native&&['auto','text','subject'].includes(mode)){
 $('progress').textContent='正在识别主体与文字';
 info=await native.postMessage({action:'analyze',mode,data:src.toDataURL()});
 }
 $('progress').textContent='正在分离图层';await delay(16);
 const parts=await window.splitImage(src,mode,info);
 await installPieces(l,src,parts,fill)
}
function splitDialog(l){
 modal('智能分层','<p>将所选图片拆成可单独移动和修改的图层，原图会保留在图层列表里。</p><label class="field">分层方式<select id="method"><option value="auto">自动识别 · 主体、元素和文字</option><option value="subject">前景主体与背景</option><option value="text">提取可编辑文字</option><option value="parts">独立元素 · 纯色或透明背景</option><option value="color">按相近颜色拆分</option></select></label><label class="check"><input id="dofill" type="checkbox" checked>智能补全被前景遮挡的内容</label><p id="detail">在本机推测被挡住的区域。复杂纹理、缺失文字和字体可能与原图不同。分层分析最长边 2048 像素。</p>','<button class="line" id="choose">改用手动分层</button><button class="primary" id="go">开始分层</button>');
 $('method').onchange=()=>{const color=$('method').value==='color';$('dofill').disabled=color;$('dofill').checked=!color;$('detail').textContent=color?'色组没有前后遮挡关系。此模式只分离现有像素，不生成背景。':'移开前景后可查看补全结果。缺失内容为推测，请核对识别出的文字。'};
 $('choose').onclick=()=>{$('modal').close();command('cut')};
 $('go').onclick=()=>{const m=$('method').value,f=$('dofill').checked;$('modal').close();working('正在分析图片',()=>smart(l,m,f))}
}
let masking=false;
async function manual(l,mode){
 const src=raster(l.im,3200);let mask;
 masking=true;try{mask=await window.pickMask(src,mode)}finally{masking=false}
 if(!mask)return;
 await working('正在补全被遮挡的区域',async()=>{
 const box=maskBounds(mask),base=await repair(src,mask);
 if(mode==='heal'){
 const im=await loadImage(base.toDataURL());remember();
 doc.layers.splice(doc.layers.indexOf(l),1,originalCopy(l),{...l,im,src:im.src,name:'修补 · '+l.name});
 refresh(true);notify('选区已修补。可用「原图对比」查看修改前的图像。');return
 }
 const cut=canvas(box.w,box.h),cc=cut.getContext('2d');
 cc.drawImage(src,-box.x,-box.y);cc.globalCompositeOperation='destination-in';cc.drawImage(mask,-box.x,-box.y);
 const parts=[{kind:'image',name:'背景 · 已补全',src:base.toDataURL(),x:0,y:0,w:src.width,h:src.height},{kind:'image',name:'提取的前景',src:cut.toDataURL(),...box}];
 await installPieces(l,src,parts,false);
 notify('已提取前景并补全下方画面。拖开前景即可查看。')
 })
}
function getSource(mode){
 const l=current();
 if(l?.kind==='image'&&!l.lock&&!l.hidden){if(mode==='split')splitDialog(l);else manual(l,mode).catch(fail);return}
 modal('选择要处理的图片','<p>你可以导入一张图片，或把当前海报合成一张副本再处理。原来的图层仍会保留。</p>','<button class="line" id="picknew">导入图片</button><button class="primary" id="composite">处理当前海报</button>');
 $('picknew').onclick=()=>{$('modal').close();pick('add',mode)};
 $('composite').onclick=async()=>{
 $('modal').close();
 const im=await loadImage(flatten().toDataURL());remember();doc.layers.forEach(o=>o.hidden=true);
 const added=imageLayer(im,'海报副本',0,0,doc.w,doc.h);doc.layers.push(added);selected=added.id;refresh(true);getSource(mode)
 }
}
function project(){return JSON.stringify({version:1,...doc},(k,v)=>k==='im'?undefined:v)}
const isColor=v=>typeof v==='string'&&/^#[0-9a-f]{6}$/i.test(v);
async function loadProject(raw){
 const p=JSON.parse(raw);
 if(p?.version!==1||!Array.isArray(p.layers)||p.layers.length>500||!isColor(p.bg)||![p.w,p.h].every(v=>Number.isInteger(v)&&v>=16&&v<=6000)||p.w*p.h>24000000)throw Error('无法打开此工程，请确认文件由纸绘生成。');
 const layers=[];
 for(const o of p.layers){
 if(!['shape','text','image'].includes(o.kind)||!isColor(o.color)||!['x','y','w','h','angle','opacity'].every(k=>Number.isFinite(o[k])&&Math.abs(o[k])<=1000000)||o.w<=0||o.h<=0)throw Error('图层数据不完整。');
 if(o.kind==='image'){
 if(typeof o.src!=='string'||!/^data:image\/(png|jpeg|webp);base64,[a-z0-9+/=]+$/i.test(o.src))throw Error('图片格式不受支持。');
 o.im=await loadImage(o.src)
 }
 if(o.kind==='text'&&(!Object.hasOwn(fonts,o.font)||typeof o.text!=='string'||!['size','spacing','leading'].every(k=>Number.isFinite(o[k]))||!['left','right','center'].includes(o.align)))throw Error('文字图层数据无效。');
 if(o.kind==='shape'&&!Number.isFinite(o.radius))o.radius=0;
 layers.push(make(o.kind,{...o,name:String(o.name),id:++seq}))
 }
 remember();doc={name:String(p.name||'未命名'),bg:p.bg,w:p.w,h:p.h,layers};selected=layers.filter(o=>!o.hidden).at(-1)?.id??null;setDirty(false);fit();refresh()
}
async function saveBlob(blob,ext){
 const name=(doc.name.trim()||'未命名海报').replace(/[\\/:*?"<>|]/g,'-')+'.'+ext;
 if(native){
 const response=await native.postMessage({action:'save',name,data:await blobURL(blob)});
 if(response.error)throw Error(response.error);
 if(!response.ok)return false;
 }else{
 const a=document.createElement('a');a.download=name;a.href=URL.createObjectURL(blob);document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),30000)
 }
 notify('已保存 '+name);return true
}
async function saveAs(ext,page){
 return working('正在生成 '+ext.toUpperCase(),async()=>{
 if(ext==='paper'){if(await saveBlob(new Blob([project()],{type:'application/json'}),'paper'))setDirty(false);return}
 const out=flatten();
 const blob=ext==='pdf'?await window.posterPDF(out,page):await new Promise(ok=>out.toBlob(ok,'image/png'));
 if(!blob)throw Error('导出失败，请减小画布。');await saveBlob(blob,ext)
 })
}
function exportDialog(){
 modal('导出 PDF','<label class="field">页面尺寸<select id="paper"><option value="auto">画布比例 · 144 dpi</option><option value="A4">A4 · 等比居中</option><option value="A3">A3 · 等比居中</option></select></label><p>以 '+doc.w+' × '+doc.h+' 像素合成一页，不含辅助框和隐藏图层。若要保留可编辑图层，请另存工程。</p>','<button class="line" id="cancel">取消</button><button id="pdfGo" class="primary">导出 PDF</button>');
 $('cancel').onclick=()=>$('modal').close();
 $('pdfGo').onclick=()=>{const page=$('paper').value;$('modal').close();saveAs('pdf',page)}
}
let pickMode='add',afterPick=null;
function pick(mode,after=null){pickMode=mode;afterPick=after;const input=$(mode==='open'?'opener':'picker');input.value='';input.click()}
async function ingest(file,mode,after){
 if(!file)return;
 if(dirty&&(mode==='open'||/\.(paper|json)$/i.test(file.name))&&!confirm('打开新文件会替换当前画布。若想保留修改，请取消后先保存工程。继续打开？'))return;
 if(/\.(paper|json)$/i.test(file.name)){
 await working('打开工程',async()=>loadProject(await file.text()));return
 }
 const ok=await working('正在读取图片',async()=>{
 const name=file.name.replace(/\.[^.]+$/,'').slice(0,48)||'图片';
 let im=await loadImage(await blobURL(file));
 if(!im.naturalWidth||!im.naturalHeight)throw Error('无法读取图片');
 const ratio=Math.min(1,6000/Math.max(im.width,im.height),Math.sqrt(20000000/(im.width*im.height)));
 if(ratio<1||!['image/png','image/jpeg','image/webp'].includes(file.type)){
 const base=canvas(im.width*ratio,im.height*ratio);base.getContext('2d').drawImage(im,0,0,base.width,base.height);im=await loadImage(base.toDataURL())
 }
 if(mode==='replace'&&current()?.kind==='image'){
 remember();const l=current();l.im=im;l.src=im.src;l.name=name;l.h=l.w*im.height/im.width;refresh()
 }else if(mode==='open'){
 remember();const l=imageLayer(im,name,0,0,im.width,im.height);doc={name,w:Math.max(16,im.width),h:Math.max(16,im.height),bg:'#ffffff',layers:[l]};selected=l.id;fit();refresh()
 }else{
 const r=Math.min(doc.w/im.width,doc.h/im.height),w=im.width*r,h=im.height*r;
 add(imageLayer(im,name,(doc.w-w)/2,(doc.h-h)/2,w,h))
 }
 return true
 });
 if(ok&&after)getSource(after)
}
for(const el of [$('picker'),$('opener')])el.onchange=()=>ingest(el.files[0],pickMode,afterPick);
window.addEventListener('dragover',e=>{e.preventDefault();if(!document.querySelector('dialog[open]')&&!masking)$('drop').hidden=false});
window.addEventListener('dragleave',e=>{if(!e.relatedTarget)$('drop').hidden=true});
window.addEventListener('drop',e=>{e.preventDefault();$('drop').hidden=true;if(!document.querySelector('dialog[open]')&&!masking)ingest(e.dataTransfer.files[0],'add')});
document.addEventListener('paste',e=>{if(e.clipboardData?.files?.length&&!document.querySelector('dialog[open]')&&!masking){e.preventDefault();ingest(e.clipboardData.files[0],'add')}});
function sizes(isNew){
 modal(isNew?'新建海报':'画布尺寸','<label class="field">常用尺寸<select id="format"><option value="">自定义</option><option value="1080,1350">竖版海报 · 4∶5</option><option value="1080,1920">手机长图 · 9∶16</option><option value="1080,1080">方形 · 1∶1</option><option value="1920,1080">横版 · 16∶9</option><option value="2480,3508">A4 竖版 · 300 dpi</option></select></label><div class="controls"><label class="field">宽度 px<input type="number" min="16" max="6000" id="ww" value="'+doc.w+'"></label><label class="field">高度 px<input type="number" min="16" max="6000" id="hh" value="'+doc.h+'"></label></div>'+(isNew?'<p>创建空白画布。请先保存需要保留的工程，也可以撤销这一步。</p>':'<label class="check"><input type="checkbox" checked id="rescale">将内容等比适配到新画布</label>')+'<small id="sizeError"></small>','<button class="line" id="cancel">取消</button><button class="primary" id="doSize">'+(isNew?'创建画布':'应用尺寸')+'</button>');
 $('format').onchange=()=>{if($('format').value)[$('ww').value,$('hh').value]=$('format').value.split(',')};
 $('cancel').onclick=()=>$('modal').close();
 $('doSize').onclick=()=>{
 const w=Math.round(+$('ww').value),h=Math.round(+$('hh').value);
 if(!w||!h||Math.min(w,h)<16||Math.max(w,h)>6000||w*h>24000000){$('sizeError').textContent='边长须为 16～6000 px，总像素不超过 2400 万。';return}
 remember();
 if(isNew){doc={name:'未命名海报',w,h,bg:'#ffffff',layers:[]};selected=null}
 else{
 if($('rescale').checked){
 const k=Math.min(w/doc.w,h/doc.h);
 doc.layers.forEach(l=>{l.x=l.x*k+(w-doc.w*k)/2;l.y=l.y*k+(h-doc.h*k)/2;l.w*=k;l.h*=k;if(l.kind==='text'){l.size*=k;l.spacing*=k}if(l.radius)l.radius*=k})
 }
 doc.w=w;doc.h=h
 }
 $('modal').close();fit();refresh()
 }
}
function command(action){
 if(masking){if(['undo','redo'].includes(action))document.querySelector('[data-pickmask]')?.shadowRoot.getElementById(action)?.click();return}
 if($('busy').open||$('modal').open)return;
 if(action==='compare'){
 const back=doc.layers.filter(o=>o.backup).sort((a,b)=>b.id-a.id)[0];if(!back)return;
 preview=preview?null:back.id;toolbar();draw();if(preview)notify('正在查看分层前的图片。点击「回到编辑」退出。');return
 }
 if(preview){preview=null;refresh()}
 const l=current(),idx=doc.layers.indexOf(l);
 switch(action){
 case 'new':case 'size':return sizes(action==='new');
 case 'undo':case 'redo':return travel(action==='undo');
 case 'save':return saveAs('paper');
 case 'export':return exportDialog();
 case 'png':return saveAs('png');
 case 'import':case 'open':case 'replace':return pick(action==='import'?'add':action);
 case 'fit':return fit();
 case 'minus':case 'plus':autoFit=false;zoom=clamp(zoom*(action==='plus'?1.2:1/1.2),.015,8);view();return;
 case 'text':{
 const s=Math.min(doc.w,doc.h)*.085;
 add(textLayer('新文字',.16*doc.w,(doc.h-s*1.2)/2,doc.w*.68,s,'#19243b',{bold:true}));
 const ta=document.querySelector('[data-key=text]');ta.focus();ta.select();return
 }
 case 'shape':
 modal('添加形状','<div class="choicebox"><button class="line" id="rect">▰　矩形</button><button class="line" id="ellipse">●　圆形</button></div>');
 for(const type of ['rect','ellipse'])$(type).onclick=()=>{
 const w=Math.min(doc.w,doc.h)*.32,h=type==='rect'?w*.66:w;
 add(make('shape',{shape:type,name:type==='rect'?'矩形':'圆形',x:(doc.w-w)/2,y:(doc.h-h)/2,w,h,radius:0,color:'#ed6344',ratio:type==='ellipse'}));$('modal').close()
 };return;
 case 'split':case 'heal':case 'cut':return getSource(action);
 case 'help':return modal('使用纸绘','<p><b>从图片开始</b>　点「打开」以图片尺寸建立画布。点「图片」或拖入文件，可以叠加图片。支持 PNG、JPG 等常见格式。</p><p><b>排版</b>　拖动图层移动，拖四角缩放，按住 Shift 临时切换等比。双击文字修改内容。方向键微调，Shift 加方向键每次移动 10 像素。</p><p><b>分层与补全</b>　选图片后使用智能分层，或用手动分层涂出前景。隐藏或移开前景检查底图，局部修补可重做指定区域。AI 补全为推测，无法准确还原不可见细节。文字识别结果请自行校对。</p><p><b>保存</b>　⌘S 保存 .paper 工程，⌘O 重新打开，⌘E 导出单页 PDF。退出前请保存。⌘Z 撤销，⇧⌘Z 重做，⌘D 复制。</p><p class="muted">本机处理 · Apple Vision 和 LaMa。模型致谢与许可随 App 提供。</p>');
 }
 if(!l||l.lock&&action!=='unlock'&&action!=='copy')return;
 if(action==='copy'){const layer={...l,id:++seq,backup:false,name:l.name+' 副本',x:l.x+doc.w*.025,y:l.y+doc.w*.025,lock:false,hidden:false};add(layer);return}
 remember();
 switch(action){
 case 'delete':doc.layers.splice(idx,1);selected=doc.layers.at(Math.max(0,idx-1))?.id??null;break;
 case 'up':case 'down':{const dest=clamp(idx+(action==='up'?1:-1),0,doc.layers.length-1);doc.layers.splice(idx,1);doc.layers.splice(dest,0,l);break}
 case 'unlock':l.lock=false;break;
 case 'show':l.hidden=false;break;
 case 'cover':{const r=Math.max(doc.w/l.im.width,doc.h/l.im.height);l.w=l.im.width*r;l.h=l.im.height*r;l.x=(doc.w-l.w)/2;l.y=(doc.h-l.h)/2;break}
 case 'ratio':case 'bold':case 'italic':l[action]=!l[action];break;
 case 'left':case 'right':case 'center':l.align=action;break;
 case 'centerX':l.x=(doc.w-l.w)/2;break;
 case 'centerY':l.y=(doc.h-l.h)/2;break
 }
 refresh(true)
}
window.command=command;
document.addEventListener('click',e=>{
 const b=e.target.closest('[data-act],[data-color]');if(!b||b.disabled)return;
 if(b.dataset.color){edit(b.dataset.prop,b.dataset.color);refresh()}else command(b.dataset.act)
});
document.addEventListener('keydown',e=>{
 if(e.isComposing||masking||document.querySelector('dialog[open]'))return;
 const key=e.key.toLowerCase(),mod=e.metaKey||e.ctrlKey;
 if(e.target.matches('input,textarea,select')&&!(mod&&['s','e','o'].includes(key)))return;
 if(mod){
 const a=({s:'save',o:'open',n:'new',e:'export',d:'copy',z:e.shiftKey?'redo':'undo',y:'redo','0':'fit'})[key];
 if(a){e.preventDefault();command(a)}return
 }
 if(key==='escape'){selected=null;preview=null;refresh();return}
 if(key==='backspace'||key==='delete'){e.preventDefault();command('delete');return}
 const l=current();if(!l||l.lock)return;
 if(key.startsWith('arrow')){e.preventDefault();remember('nudge'+l.id);const step=e.shiftKey?10:1;l.x+=step*(key==='arrowleft'?-1:key==='arrowright'?1:0);l.y+=step*(key==='arrowup'?-1:key==='arrowdown'?1:0);sync();draw()}
});
window.paperDirty=()=>dirty;
window.openPaper=async s=>{
 if(masking||document.querySelector('dialog[open]'))throw Error('请先完成当前操作，再打开其他文件。');
 return working('打开工程',()=>loadProject(s))
};
async function example(){
 let seed=42;const random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
 const navy='#123f43',cream='#fff2d6';
 doc.bg=cream;
 const art=canvas(1080,880),c=art.getContext('2d');
 function line(points,col,weight=2){c.beginPath();for(const [x,y]of points)c.lineTo(x,y);c.strokeStyle=col;c.lineWidth=weight;c.stroke()}
 function ridge(pts,color,noise){
 c.fillStyle=color;c.beginPath();c.moveTo(0,880);
 for(let j=1;j<pts.length;j++){
 let [x1,y1]=pts[j-1],[x2,y2]=pts[j];
 for(let x=x1;x<x2;x+=2){let f=(x-x1)/(x2-x1);c.lineTo(x,y1+(y2-y1)*f+noise*(Math.sin(x*.07)*.4+Math.sin(x*.024)+random()*.4))}
 }
 c.lineTo(1080,880);c.closePath();c.fill()
 }
 function tree(x,y,h,col){
 c.save();c.translate(x,y);c.fillStyle=col;c.fillRect(-h*.008,-h,h*.016,h*1.03);
 for(let i=0;i<35;i++){const k=i/35,off=k*h*.77,dy=-h+off,w=(.018+.17*k)*h*(.75+random()*.39);c.beginPath();c.moveTo(0,dy-h*.04);c.lineTo(-w,dy+h*.1);c.lineTo(0,dy+h*.073);c.lineTo(w*.89,dy+h*.102);c.fill()}
 c.restore()
 }
 for(const [x,y,w]of [[267,165,35],[325,135,23],[370,164,18],[191,210,15],[856,81,21],[807,64,13]]){
 c.beginPath();c.moveTo(x-w,y-6);c.quadraticCurveTo(x-8,y-7,x,y+9);c.quadraticCurveTo(x+10,y-13,x+w,y-12);c.strokeStyle=navy;c.lineWidth=4;c.stroke()
 }
 ridge([[0,326],[165,247],[267,300],[447,236],[505,265],[645,210],[717,252],[870,173],[948,195],[1080,137]],'#d5b57c',6);
 ridge([[0,233],[115,260],[258,353],[422,303],[564,410],[870,240],[980,293],[1080,246]],'#7ea69a',7);
 ridge([[0,248],[130,296],[309,385],[410,405],[800,465],[950,491],[1080,498]],'#3a7976',5);
 ridge([[0,513],[340,491],[530,420],[660,388],[821,327],[980,274],[1080,247]],'#255e5e',4);
 c.fillStyle='#8dc0b2';c.fillRect(0,487,1080,393);
 for(let j=0;j<165;j++){const x=random()*1080,y=491+random()*256;line([[x,y],[x+random()*114,y]],j%3?'#ecedc18c':'#23736f66',1+random()*3)}
 for(let j=0;j<70;j++){const y=492+random()*175,x=676+(random()-.5)*(140+(y-490)*1.15);line([[x,y],[x+random()*52,y]],'#ffde9b',2+random()*4)}
 ridge([[0,520],[170,533],[330,598],[460,690],[651,733],[1080,770]],'#266460',2);
 for(let i=0;i<80;i++){const x=random()*460;tree(x,528+Math.pow(x/460,1.62)*170,(.48+random()*.65)*(188-160*x/460),'#266460')}
 ridge([[0,751],[354,770],[608,714],[815,661],[972,535],[1080,518]],navy,3);
 for(let i=0;i<52;i++){const x=590+random()*490;tree(x,734-210*Math.pow((x-590)/490,1.6),(.27+random()*.78)*(40+180*(x-590)/490),navy)}
 for(const u of [[985,575,316],[1038,569,225],[916,617,185],[841,670,110],[60,760,366],[136,759,241],[191,759,303],[269,768,152],[359,785,113]])tree(...u,navy);
 c.fillStyle=navy;c.fillRect(0,770,1080,110);
 line([[69,794],[1010,794]],cream,2);
 const bits=c.getImageData(0,0,1080,880);
 for(let k=0;k<bits.data.length;k+=4){const r=13*(random()-.5);bits.data[k]+=r;bits.data[k+1]+=r;bits.data[k+2]+=r}
 c.putImageData(bits,0,0);
 const landscape=await loadImage(art.toDataURL());
 const title=textLayer('山野漫游',73,135,934,205,navy,{bold:true,spacing:17});
 doc.layers=[
 make('shape',{name:'落日',shape:'ellipse',color:'#ee603b',x:538,y:493,w:306,h:306}),
 imageLayer(landscape,'森林与湖泊',0,470,1080,880),
 textLayer('FIELD NOTES    /    01',75,58,495,30,navy,{font:'Avenir Next',bold:true,align:'left',spacing:3}),
 textLayer('徒步计划    08.16',635,57,370,31,navy,{align:'right',bold:true,spacing:2}),
 title,textLayer('A   W A L K   I N   T H E   W I L D',73,387,934,32,navy,{font:'Avenir Next',bold:true,spacing:5}),
 textLayer('日落之前，向山里出发。',70,1275,694,35,cream,{align:'left',spacing:3}),
 textLayer('16:30  —  19:00',707,1277,304,31,cream,{font:'Avenir Next',align:'right',bold:true})];
 selected=title.id;fit();refresh()
}
window.paperReady=example().catch(fail);
/*TEST*/
})();
