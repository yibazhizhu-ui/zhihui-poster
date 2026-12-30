/* Source-sized selection editor. The source is only drawn, never modified. */
(() => {
  'use strict';
  const style = `
    :host{all:initial;color-scheme:light}
    *{box-sizing:border-box}
    dialog{margin:auto;border:0;padding:0;border-radius:16px;background:white;color:#262534;
      width:min(952px,96vw);height:min(786px,94dvh);max-width:96vw;max-height:94dvh;
      font:400 13px/1.5 "PingFang SC","Microsoft YaHei",sans-serif;
      font-variant-numeric:tabular-nums;box-shadow:0 24px 80px #14102a40;overflow:auto}
    dialog[open]{display:flex;flex-direction:column}
    dialog::backdrop{background:#17142970;backdrop-filter:blur(3px)}
    button,input{font:inherit;color:inherit}
    button{background:#fff;cursor:pointer;border:1px solid #e0dfe8;border-radius:8px;height:34px;
      white-space:nowrap;padding:0 12px;display:inline-flex;align-items:center;justify-content:center;gap:5px}
    button:not(:disabled):hover{background:#f5f3fe}
    button:focus-visible,input:focus-visible{outline:2px solid #6948ee;outline-offset:2px}
    button:disabled{opacity:.38;cursor:default}
    h2{font-size:18px;line-height:1.4;margin:0 0 4px;font-weight:650}
    p{margin:0;color:#69687a}
    header,footer,.bar,.row{display:flex;align-items:center;gap:8px}
    header,footer{padding:18px 22px;justify-content:space-between}
    header{border-bottom:1px solid #edecf1}
    #close{font:23px/1 sans-serif;border:none;flex:0 0 32px;padding:0;color:#646178}
    .bar{padding:12px 22px;gap:12px;flex-wrap:wrap}
    .tools{padding:3px;border-radius:10px;background:#f3f2f7;gap:1px}
    .tools button{padding:0 9px;height:31px;border:none;background:transparent;color:#5a5869;font-weight:500}
    svg{width:16px;height:16px;display:block;flex:none;stroke:currentColor;stroke-width:1.75;fill:none;
      stroke-linecap:round;stroke-linejoin:round}
    .tools button[aria-pressed=true]{background:white;color:#6948ee;box-shadow:0 1px 4px #342b5e20}
    .size{gap:8px;flex:1;min-width:175px;max-width:258px}
    .size span{white-space:nowrap}
    .size input{min-width:55px;width:100%;accent-color:#6948ee}
    output{min-width:46px;text-align:right;white-space:nowrap}
    .hist{margin-left:auto;gap:5px}
    .hist button,.zoom button{height:32px;padding:0 8px}
    #stage{position:relative;overflow:hidden;flex:1 0 165px;margin:0 22px;border-radius:12px;
      background:#f1f1f6;isolation:isolate;touch-action:none;user-select:none;-webkit-user-select:none}
    canvas{position:absolute;inset:0;width:100%;height:100%;touch-action:none}
    #top{opacity:.49;pointer-events:none}
    #ring{position:absolute;pointer-events:none;display:none;border-radius:50%;border:1.5px solid #fff;
      box-shadow:0 0 0 1px #271e50b5,inset 0 0 0 1px #271e5080;transform:translate(-50%,-50%)}
    #ring.erase{border-style:dashed}
    .under{padding:9px 22px;display:flex;align-items:center;justify-content:space-between;color:#6c697a;gap:6px}
    .zoom{gap:4px}
    .zoom button{background:transparent;border-color:transparent;color:#474453}
    #fit{padding:0 3px;min-width:53px}
    #out,#in{font:18px/1 sans-serif}
    footer{border-top:1px solid #edecf1;padding:15px 22px;flex-wrap:wrap}
    footer .row{margin-left:auto}
    footer button{height:36px;min-width:76px}
    #ok{background:#6948ee;color:white;border:1px solid #6948ee;font-weight:550}
    #ok:not(:disabled):hover{background:#5636dc}
    #msg{color:#656275}
    #msg::before{content:"";display:inline-block;width:9px;height:9px;background:#9e88fb;border-radius:3px;margin-right:7px}
    @media(max-width:760px){
      header{padding:13px 14px} .bar{padding:10px 14px;gap:8px}
      .size{order:3;max-width:none}
      #stage{margin:0 14px}
      .under{padding:5px 14px}footer{padding:11px 14px}h2{font-size:16px}
      .tools button{padding:0 8px}
    }
    @media(max-width:580px){
      dialog{height:96dvh;max-height:96dvh}
      .tools{width:100%;justify-content:space-around}
      .tools button{padding:0 4px;gap:3px}
      .hist{order:4}.size{min-width:105px}
      .size input{min-width:38px}.size span{display:none}
      .under,.under button{font-size:12px}#msg{width:100%;font-size:12px}
      .hist button{padding:0 6px}.under .shortcut{display:none}
      .bar,header,footer,.under{padding-left:12px;padding-right:12px}
    }
    @media(max-width:350px){.tools svg{display:none}}
  `;
  const paths={
    brush:'M13 12 20 4a1.5 1.5 0 0 0-2-2l-9 8m4 2 1.2 1.3L11 17l-4-4 3.2-3.7L13 12ZM5.9 14.5c-3.6.5-2.3 4.3-4.2 5.4 4.8 1.4 8.5.2 8.2-2.2',
    rect:'M3 12v-2M3 7V4h3m4 0h4m4 0h3v3m0 3v4m0 3v3h-3m-4 0h-4m-4 0H3v-4',
    erase:'M3 13 13 3a2 2 0 0 1 3 0l5 5a2 2 0 0 1 0 3L12 20H8l-5-5a1.4 1.4 0 0 1 0-2ZM7 9l8 8m-5 3h11',
    pan:'M10 4v8M14 5v7m4-4v5M6 11V6a2 2 0 0 1 4 0V4a2 2 0 0 1 4 0v2a2 2 0 0 1 4 0v3a2 2 0 0 1 4 0v4c0 6-3 9-8 9h-2c-3 0-5-1-7-4l-3-5a2 2 0 0 1 3-2l2 2',
    undo:'M9 5 3 11l6 6M3 11h11a6 6 0 0 1 6 6v2',
    redo:'m15 5 6 6-6 6m6-6h-11a6 6 0 0 0-6 6v2'
  };
  const svg=id=>'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+paths[id]+'"/></svg>';
  let active=false;
  window.pickMask = async function pickMask(imageCanvas,mode='cut') {
    if(active) throw new Error('请先完成当前选区。');
    const W=imageCanvas.width,H=imageCanvas.height, heal=mode==='heal';
    if(!(W>0&&H>0))throw new Error('请先选中有效的图像。');
    const mask=document.createElement('canvas');
    mask.width=W; mask.height=H;
    const m=mask.getContext('2d',{willReadFrequently:true});
    if(!m)throw new Error('无法建立选区，请缩小图片后重试。');
    const host=document.createElement('div');
    host.dataset.pickmask=mode;
    const root=host.attachShadow({mode:'open'});
    const sheet=document.createElement('style');
    sheet.textContent=style;
    const box=document.createElement('dialog');
    box.setAttribute('aria-labelledby','title');
    const maxBrush=Math.min(1600,Math.max(5,Math.ceil(Math.min(W,H)*.45)));
    const initial=Math.min(maxBrush,Math.max(2,Math.round(Math.min(W,H)*.055)));
    box.innerHTML=`
      <header><div><h2 id="title">${heal?'局部修补':'手动分层'}</h2>
      <p>${heal?'涂满要移除的内容，稍微盖过边缘。确认后会补上背景。':'涂抹要单独编辑的部分。确认后，选中内容将放入独立图层。'}</p></div>
      <button id="close" aria-label="关闭" title="取消（Esc）">×</button></header>
      <div class="bar">
        <div class="row tools" role="group" aria-label="选区工具">
          <button id="brush" title="画笔（B）">${svg('brush')}画笔</button>
          <button id="rect" title="矩形（R）">${svg('rect')}矩形</button>
          <button id="erase" title="橡皮（E）">${svg('erase')}橡皮</button>
          <button id="pan" title="移动视图（按住空格键）">${svg('pan')}平移</button>
        </div>
        <label class="row size"><span>笔刷</span>
          <input id="size" type="range" min="1" max="${maxBrush}" value="${initial}" aria-label="笔刷大小">
          <output id="sizeval" for="size"></output></label>
        <div class="row hist"><button id="undo" aria-label="撤销" title="撤销（⌘Z）">${svg('undo')}</button>
          <button id="redo" aria-label="重做" title="重做（⇧⌘Z）">${svg('redo')}</button>
          <button id="clear">清空</button></div>
      </div>
      <div id="stage">
        <canvas id="base" aria-label="涂抹或框选图片中的区域"></canvas>
        <canvas id="top" aria-hidden="true"></canvas><div id="ring"></div>
      </div>
      <div class="under"><span>${W} × ${H} px <span class="shortcut">　按住空格拖动画面</span></span>
        <div class="row zoom"><button id="out" aria-label="缩小">−</button>
        <button id="fit" aria-label="适应窗口" title="点击适应窗口"></button><button id="in" aria-label="放大">+</button></div>
      </div>
      <footer><span id="msg" role="status"></span>
        <div class="row"><button id="cancel">取消</button><button id="ok">${heal?'确认修补':'确认分层'}</button></div>
      </footer>`;
    root.append(sheet,box);
    const $=id=>root.getElementById(id), stage=$('stage'),base=$('base'),top=$('top'),ring=$('ring');
    const bg=base.getContext('2d'),fg=top.getContext('2d');
    const tools=['brush','rect','erase','pan'];
    const list=[],future=[];
    let tool='brush', dragging=null, space=false, selected=false, disposed=false, raf=0;
    let zoom=1,x=0,y=0,scale=1,dpr=1,w=0,h=0,dx=0,dy=0,fit=1;
    const clamp=(v,min,max)=>Math.min(max,Math.max(min,v));
    let resolve;
    const result=new Promise(done=>resolve=done);
    function paintSelection(){
      raf=0;
      if(disposed)return;
      fg.setTransform(dpr,0,0,dpr,0,0);
      fg.clearRect(0,0,w+1,h+1);
      fg.drawImage(mask,x,y,W*scale,H*scale);
      fg.fillStyle='#693bfa';
      fg.globalCompositeOperation='source-in';
      fg.fillRect(0,0,w+1,h+1);
      fg.globalCompositeOperation='source-over';
      if(dragging?.tool==='rect'){
        const [a,b]=dragging.points;
        fg.fillRect(x+a[0]*scale,y+a[1]*scale,(b[0]-a[0])*scale,(b[1]-a[1])*scale);
      }
    }
    function schedule(){if(!raf)raf=setTimeout(paintSelection,12)}
    function layout(){
      const rect=stage.getBoundingClientRect();
      if(rect.width<1||rect.height<1)return;
      w=rect.width;h=rect.height;dpr=Math.min(2,window.devicePixelRatio||1);
      fit=Math.min((w-24)/W,(h-24)/H);
      scale=fit*zoom;
      const limitX=Math.max(0,(W*scale-w)/2+12), limitY=Math.max(0,(H*scale-h)/2+12);
      dx=clamp(dx,-limitX,limitX);dy=clamp(dy,-limitY,limitY);
      x=(w-W*scale)/2+dx;y=(h-H*scale)/2+dy;
      for(const c of [base,top]){
        const pixelsW=Math.ceil(w*dpr),pixelsH=Math.ceil(h*dpr);
        if(c.width!==pixelsW)c.width=pixelsW;
        if(c.height!==pixelsH)c.height=pixelsH;
      }
      bg.setTransform(dpr,0,0,dpr,0,0);
      bg.clearRect(0,0,w+1,h+1);
      bg.save();
      bg.shadowColor='#251f451f';bg.shadowBlur=12*dpr;bg.shadowOffsetY=2*dpr;
      bg.fillStyle='#fff';bg.fillRect(x,y,W*scale,H*scale);
      bg.restore();
      bg.save();
      bg.beginPath();bg.rect(x,y,W*scale,H*scale);bg.clip();
      bg.fillStyle='#ebebf0';
      for(let j=0;j<h;j+=9)for(let i=(j%18?9:0);i<w;i+=18)bg.fillRect(i,j,9,9);
      bg.drawImage(imageCanvas,x,y,W*scale,H*scale);
      bg.restore();
      $('fit').textContent=Math.round(zoom*100)+'%';
      $('in').disabled=zoom>=12;$('out').disabled=zoom<=1;
      if(raf){clearTimeout(raf);raf=0}
      paintSelection();
      updateCursor();
    }
    function setZoom(value,anchorX=w/2,anchorY=h/2){
      if(dragging)return;
      const next=clamp(value,1,12);
      dx=(dx-anchorX+w/2)*next/zoom+anchorX-w/2;
      dy=(dy-anchorY+h/2)*next/zoom+anchorY-h/2;
      zoom=next;
      layout();
    }
    function updateCursor(e){
      const mode=dragging?.tool||(space?'pan':tool);
      const px=Number($('size').value);
      $('sizeval').textContent=px+' px';
      base.style.cursor=mode==='pan'?(dragging?'grabbing':'grab'):'crosshair';
      const diameter=Math.max(3,scale*px);
      ring.style.width=ring.style.height=diameter+'px';
      ring.classList.toggle('erase',mode==='erase');
      if(mode==='pan'||mode==='rect'){ring.style.display='none';return}
      if(e&&e.pointerType!=='touch'){
        const r=stage.getBoundingClientRect();
        ring.style.left=e.clientX-r.left+'px';ring.style.top=e.clientY-r.top+'px';
        ring.style.display='block';
      }
    }
    function update(){
      $('undo').disabled=!list.length;
      $('redo').disabled=!future.length;
      $('clear').disabled=$('ok').disabled=!selected;
      $('msg').textContent=selected?'紫色部分为当前选区':'请用画笔或矩形选择区域';
      tools.forEach(id=>$(id).setAttribute('aria-pressed',id===tool));
      updateCursor();if(raf)clearTimeout(raf);paintSelection();
    }
    // Record strokes as paths rather than full-resolution snapshots.
    function brush(op,a,b){
      m.globalCompositeOperation=op.tool==='erase'?'destination-out':'source-over';
      m.fillStyle=m.strokeStyle='#fff';
      if(!b){
        m.beginPath();m.arc(a[0],a[1],op.size/2,0,Math.PI*2);m.fill();
      }else{
        m.lineWidth=op.size;m.lineCap='round';m.beginPath();m.moveTo(...a);m.lineTo(...b);m.stroke();
      }
      m.globalCompositeOperation='source-over';
    }
    function apply(op){
      if(op.tool==='clear'){m.clearRect(0,0,W,H);return}
      const [a,b]=op.points;
      if(op.tool==='rect'){
        m.fillStyle='#fff';
        const left=Math.floor(Math.min(a[0],b[0])),up=Math.floor(Math.min(a[1],b[1]));
        m.fillRect(left,up,Math.ceil(Math.max(a[0],b[0]))-left,Math.ceil(Math.max(a[1],b[1]))-up);
      }else{
        brush(op,a);
        for(let i=1;i<op.points.length;i++)brush(op,op.points[i-1],op.points[i]);
      }
    }
    function hasPixels(){
      const rows=Math.max(1,Math.floor(262144/W));
      for(let y=0;y<H;y+=rows){
        const p=m.getImageData(0,y,W,Math.min(rows,H-y)).data;
        for(let i=3;i<p.length;i+=4)if(p[i])return true;
      }
      return false;
    }
    function replay(){
      m.clearRect(0,0,W,H);
      let first=list.length;
      while(first>0&&list[first-1].tool!=='clear')first--;
      for(let i=first;i<list.length;i++)apply(list[i]);
      selected=first<list.length&&hasPixels();update();
    }
    function commit(op){
      list.push(op);future.length=0;
      selected=op.tool==='clear'?false:op.tool==='erase'?hasPixels():true;
      update();
    }
    const point=e=>{
      const rect=stage.getBoundingClientRect();
      return [(e.clientX-rect.left-x)/scale,(e.clientY-rect.top-y)/scale];
    };
    base.onpointerdown=e=>{
      if(dragging||e.button>1)return;
      e.preventDefault();
      const mode=space||e.button===1?'pan':tool;
      const pt=point(e);
      if(mode!=='pan'&&(pt[0]<0||pt[1]<0||pt[0]>=W||pt[1]>=H))return;
      try{base.setPointerCapture(e.pointerId)}catch{}
      dragging={tool:mode,pointer:e.pointerId,points:[pt],size:Number($('size').value)};
      if(mode==='rect')dragging.points.push(pt);
      else if(mode==='pan')dragging.start=[e.clientX,e.clientY,dx,dy];
      else brush(dragging,pt);
      updateCursor(e);schedule();
    };
    function move(e){
      updateCursor(e);
      if(!dragging||e.pointerId!==dragging.pointer)return;
      if(dragging.tool==='pan'){
        const [ax,ay,x0,y0]=dragging.start;
        dx=x0+e.clientX-ax;dy=y0+e.clientY-ay;
        layout();return;
      }
      const pt=point(e);
      if(dragging.tool==='rect')dragging.points[1]=[clamp(pt[0],0,W),clamp(pt[1],0,H)];
      else{
        const arr=dragging.points,last=arr[arr.length-1];
        if(last[0]===pt[0]&&last[1]===pt[1])return;
        brush(dragging,last,pt);arr.push(pt);
      }
      schedule();
    }
    base.onpointermove=move;
    base.onpointerleave=()=>{ring.style.display='none'};
    base.onpointerup=e=>{
      if(!dragging||e.pointerId!==dragging.pointer)return;
      move(e);const op=dragging;dragging=null;
      if(op.tool==='pan'){updateCursor();return}
      if(op.tool==='rect'){
        const [a,b]=op.points;
        if(a[0]===b[0]||a[1]===b[1]){schedule();return}
        apply(op);
      }
      commit(op);
    };
    base.onpointercancel=base.onlostpointercapture=e=>{
      if(!dragging||dragging.pointer!==e.pointerId)return;
      dragging=null;replay();
    };
    base.onwheel=e=>{
      e.preventDefault();e.stopPropagation();
      const r=stage.getBoundingClientRect();
      setZoom(zoom*Math.exp(-clamp(e.deltaY,-150,150)*0.004),e.clientX-r.left,e.clientY-r.top);
    };
    const observer=new ResizeObserver(()=>{if(!disposed)layout()});
    function finish(ok){
      if(disposed||ok&&(!selected||dragging))return;
      if(ok&&!hasPixels()){selected=false;update();return}
      disposed=true;observer.disconnect();if(raf)clearTimeout(raf);
      if(box.open)box.close();host.remove();active=false;
      base.width=top.width=1;
      if(!ok)mask.width=1;
      resolve(ok?mask:null);
    }
    $('undo').onclick=()=>{if(!dragging&&list.length){future.push(list.pop());replay()}};
    $('redo').onclick=()=>{if(!dragging&&future.length){list.push(future.pop());replay()}};
    $('clear').onclick=()=>{if(!dragging){const op={tool:'clear'};apply(op);commit(op)}};
    $('in').onclick=()=>setZoom(zoom*1.4);
    $('out').onclick=()=>setZoom(zoom/1.4);
    $('fit').onclick=()=>setZoom(1);
    $('size').oninput=()=>updateCursor();
    tools.forEach(id=>$(id).onclick=()=>{if(!dragging){tool=id;update()}});
    $('close').onclick=$('cancel').onclick=()=>finish(false);
    $('ok').onclick=()=>finish(true);
    box.oncancel=e=>{e.preventDefault();finish(false)};
    box.onclose=()=>finish(false);
    box.onkeydown=e=>{
      e.stopPropagation();
      const key=e.key.toLowerCase();
      if(key==='escape'){e.preventDefault();finish(false);return}
      if((e.metaKey||e.ctrlKey)&&key==='z'){e.preventDefault();$(e.shiftKey?'redo':'undo').click();return}
      if(e.metaKey||e.ctrlKey||e.altKey)return;
      if(key===' '){e.preventDefault();space=true;updateCursor();return}
      const shortcut={b:'brush',r:'rect',e:'erase',h:'pan'}[key];
      if(shortcut){e.preventDefault();$(shortcut).click()}
      if(key==='['||key===']'){
        e.preventDefault();$('size').value=Number($('size').value)+(key==='['?-1:1)*Math.max(1,Math.round(maxBrush/100));updateCursor();
      }
    };
    box.onkeyup=e=>{e.stopPropagation();if(e.key===' '){space=false;updateCursor()}};
    box.onfocusout=()=>{space=false;updateCursor()};
    try{
      active=true;document.body.append(host);box.showModal();$('brush').focus({preventScroll:true});
      update();layout();observer.observe(stage);
    }catch(e){finish(false);throw e}
    return result;
  };
})();
