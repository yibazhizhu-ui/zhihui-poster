/* Offline, single-page PDF from a fully rendered poster. No font or network dependencies. */
(() => {
  'use strict';
  const ascii = text => new TextEncoder().encode(text);
  const number = n => String(Math.round(n * 1000000) / 1000000);
  function layout(width, height, paper) {
    let w = width / 2, h = height / 2;
    if (paper !== 'auto') {
      if (paper !== 'A4' && paper !== 'A3') throw new Error('请选择画布原尺寸、A4 或 A3。');
      const [a,b] = paper === 'A3' ? [297,420] : [210,297];
      [w,h] = (width > height ? [b,a] : [a,b]).map(mm => mm * 72 / 25.4);
    }
    const fit = Math.min(w / width, h / height);
    const dw = width * fit, dh = height * fit;
    return {box: [0,0,w,h].map(number).join(' '),
            matrix: [dw,0,0,dh,(w-dw)/2,(h-dh)/2].map(number).join(' ')};
  }
  // Convert strips of RGBA to sRGB on white, using bounded temporary buffers.
  async function flate(canvas, w, h) {
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('画布无法读取。');
    let y = 0;
    const input = new ReadableStream({
      pull(controller) {
        if (canvas.width !== w || canvas.height !== h) {
          throw new Error('画布尺寸已更改，请重新导出。');
        }
        const rows = Math.min(Math.max(1, Math.floor(262144 / w)), h - y);
        const rgba = ctx.getImageData(0, y, w, rows, {colorSpace:'srgb'}).data;
        const rgb = new Uint8Array(rows * w * 3);
        for (let i = 0, j = 0; i < rgba.length; i += 4) {
          const a = rgba[i+3];
          if (a === 255) {
            rgb[j++] = rgba[i];
            rgb[j++] = rgba[i+1];
            rgb[j++] = rgba[i+2];
          } else {
            const white = 255-a;
            rgb[j++] = white + Math.round(rgba[i]*a/255);
            rgb[j++] = white + Math.round(rgba[i+1]*a/255);
            rgb[j++] = white + Math.round(rgba[i+2]*a/255);
          }
        }
        controller.enqueue(rgb);
        y += rows;
        if (y === h) controller.close();
      }
    });
    const compressed = input.pipeThrough(new CompressionStream('deflate'));
    return new Response(compressed, {headers:{'Content-Type':'application/octet-stream'}}).blob();
  }
  async function jpeg(canvas, w, h) {
    const flat = document.createElement('canvas');
    flat.width = w;
    flat.height = h;
    try {
      const ctx = flat.getContext('2d', {alpha:false});
      if (!ctx) throw new Error('画布太大，请缩小尺寸后重新导出。');
      ctx.fillStyle = '#fff';
      ctx.fillRect(0,0,w,h);
      ctx.drawImage(canvas,0,0);
      const blob = await new Promise(resolve => flat.toBlob(resolve, 'image/jpeg', 0.98));
      if (!blob || !blob.size || blob.type !== 'image/jpeg') throw new Error('图片编码失败，请缩小尺寸后再次导出。');
      return blob;
    } finally {
      flat.width = flat.height = 1;
    }
  }
  window.posterPDF = async function posterPDF(canvas, page='auto') {
    const width = canvas && canvas.width, height = canvas && canvas.height;
    if (!Number.isInteger(width) || !Number.isInteger(height) || width <= 0 || height <= 0)
      throw new Error('画布尺寸无效。');
    const {box,matrix} = layout(width,height,page);
    let image;
    if (typeof CompressionStream === 'function' && typeof ReadableStream === 'function') {
      try { image = await flate(canvas,width,height); }
      catch (e) {
        if (e.name === 'SecurityError' || canvas.width !== width || canvas.height !== height) throw e;
      }
    }
    const filter = image && image.size ? 'FlateDecode' : 'DCTDecode';
    if (filter === 'DCTDecode') image = await jpeg(canvas,width,height);
    const parts = [], offsets = [0];
    let length = 0;
    function add(part) {
      const bytes = typeof part === 'string' ? ascii(part) : part;
      length += bytes instanceof Blob ? bytes.size : bytes.byteLength;
      parts.push(bytes);
    }
    function object(dictionary, stream) {
      const id = offsets.length;
      offsets.push(length);
      add(id+' 0 obj\n<< '+dictionary);
      if (stream) {
        add(' /Length '+(stream instanceof Blob ? stream.size : stream.byteLength)+' >>\nstream\n');
        add(stream);
        add('\nendstream\nendobj\n');
      } else add(' >>\nendobj\n');
    }
    add('%PDF-1.4\n');
    add(new Uint8Array([37,226,227,207,211,10]));
    object('/Type /Catalog /Pages 2 0 R');
    object('/Type /Pages /Count 1 /Kids [3 0 R]');
    object('/Type /Page /Parent 2 0 R /MediaBox ['+box+'] /Resources << /XObject << /Poster 4 0 R >> >> /Contents 5 0 R');
    object('/Type /XObject /Subtype /Image /Width '+width+' /Height '+height+
           ' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /'+filter,image);
    object('', ascii('q\n1 1 1 rg\n'+box+' re f\n'+matrix+' cm\n/Poster Do\nQ'));
    const xref = length;
    add('xref\n0 '+offsets.length+'\n0000000000 65535 f \n');
    for (const pos of offsets.slice(1)) add(String(pos).padStart(10,'0')+' 00000 n \n');
    add('trailer\n<< /Size '+offsets.length+' /Root 1 0 R >>\nstartxref\n'+xref+'\n%%EOF\n');
    return new Blob(parts,{type:'application/pdf'});
  };
})();
