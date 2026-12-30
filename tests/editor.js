// Called inside a fresh WKWebView on the built app's page.
await window.paperReady;
const assert = (condition, message) => { if (!condition) throw Error(message) };
const board = document.querySelector('#board');
assert(board.width > 0 && board.height > 0, 'empty canvas');
window.command('text');
const input = document.querySelector('[data-key="text"]');
input.value = '图层测试';
input.dispatchEvent(new Event('input', {bubbles:true}));
assert(document.querySelector('.layer.on .title').textContent === input.value, 'text editing');
window.command('undo');
assert(document.querySelector('[data-key="text"]').value !== input.value, 'undo');

const c = document.createElement('canvas');
c.width = 500;
c.height = 600;
const ctx = c.getContext('2d');
ctx.fillStyle = 'white';
ctx.fillRect(0, 0, 500, 600);
ctx.fillStyle = '#1264ba';
ctx.fillRect(70, 120, 300, 300);
ctx.fillStyle = '#ea453a';
ctx.beginPath();
ctx.arc(335, 210, 95, 0, Math.PI * 2);
ctx.fill();
const layers = window.vectorStack(c);
assert(layers?.length === 3 && layers[2].shape === 'ellipse', 'circle foreground');
assert(layers[1].w === 300 && layers[1].h === 300 && layers[1].color === '#1264ba', 'rectangle reconstruction');

ctx.clearRect(0, 0, 500, 600);
ctx.fillRect(30, 35, 50, 80);
ctx.fillRect(230, 235, 50, 80);
const parts = await window.splitImage(c, 'parts');
assert(parts.length === 2 && parts.every(part => part.kind === 'image'), 'transparent elements');
const output = await window.posterPDF(board, 'A4');
return await new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = reject;
    reader.onload = () => resolve(reader.result.split(',')[1]);
    reader.readAsDataURL(output);
});
