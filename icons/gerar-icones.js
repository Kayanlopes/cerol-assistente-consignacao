// Script utilitário: gera icon16.png, icon48.png, icon128.png sem depender de libs externas.
// Rode uma vez com `node gerar-icones.js` dentro desta pasta se precisar recriar os ícones.
const zlib = require('zlib');
const fs = require('fs');
const path = require('path');

let crcTable;
function crc32(buf) {
  if (!crcTable) {
    crcTable = [];
    for (let n = 0; n < 256; n++) {
      let c = n;
      for (let k = 0; k < 8; k++) c = c & 1 ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
      crcTable[n] = c;
    }
  }
  let crc = 0xFFFFFFFF;
  for (let i = 0; i < buf.length; i++) crc = crcTable[(crc ^ buf[i]) & 0xFF] ^ (crc >>> 8);
  return (crc ^ 0xFFFFFFFF) >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([len, typeBuf, data, crcBuf]);
}

function makeIcon(size, filePath, [r, g, b]) {
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // color type RGB
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const rowLen = 1 + size * 3;
  const raw = Buffer.alloc(rowLen * size);
  const borderWidth = Math.max(1, Math.round(size * 0.08));
  for (let y = 0; y < size; y++) {
    const rowStart = y * rowLen;
    raw[rowStart] = 0; // filter: none
    for (let x = 0; x < size; x++) {
      const px = rowStart + 1 + x * 3;
      const onBorder = x < borderWidth || y < borderWidth || x >= size - borderWidth || y >= size - borderWidth;
      raw[px] = onBorder ? Math.max(0, r - 45) : r;
      raw[px + 1] = onBorder ? Math.max(0, g - 45) : g;
      raw[px + 2] = onBorder ? Math.max(0, b - 45) : b;
    }
  }
  const idat = zlib.deflateSync(raw);
  const png = Buffer.concat([sig, chunk('IHDR', ihdr), chunk('IDAT', idat), chunk('IEND', Buffer.alloc(0))]);
  fs.writeFileSync(filePath, png);
}

const corMarca = [230, 57, 70]; // vermelho simples, só placeholder
[16, 48, 128].forEach((size) => makeIcon(size, path.join(__dirname, `icon${size}.png`), corMarca));
console.log('Ícones gerados.');
