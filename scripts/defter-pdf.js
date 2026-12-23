// A4 pages are rendered one at a time to keep mobile canvas memory bounded.
async function createWishPDF(entries) {
  const paper = document.querySelector('.print-paper');
  const tree = document.querySelector('.ornament img');
  await Promise.all([paper.decode(), document.fonts.ready]);
  const canvas = document.createElement('canvas');
  canvas.width = 1488;
  canvas.height = 2105;
  const ctx = canvas.getContext('2d');
  ctx.scale(2.5, 2.5);
  const pages = [];
  const bodyFont = '500 12px DM, sans-serif';
  let y;

  function startPage(first) {
    ctx.drawImage(paper, 0, 0, 596, 842);
    y = 135;
    if (!first) return;
    if (tree.complete && tree.naturalWidth) ctx.drawImage(tree, 285, 44, 25, 30);
    ctx.fillStyle = '#516a54';
    ctx.font = 'italic 600 17px Cormorant, serif';
    ctx.textAlign = 'center';
    ctx.fillText('Dilek Kasabası', 297.5, 101);
    ctx.fillStyle = '#514239';
    ctx.textAlign = 'left';
    ctx.font = '600 36px Cormorant, serif';
    const left = ctx.measureText('Dilek ').width;
    ctx.font = 'italic 600 36px Cormorant, serif';
    const x = (595 - left - ctx.measureText('Defterim').width) / 2;
    ctx.fillText('Defterim', x + left, 148);
    ctx.font = '600 36px Cormorant, serif';
    ctx.fillText('Dilek', x, 148);
    y = 202;
  }

  function linesFor(text) {
    ctx.font = bodyFont;
    const lines = [];
    for (const paragraph of text.split('\n')) {
      let line = '';
      for (const word of paragraph.split(/\s+/)) {
        const next = line ? line + ' ' + word : word;
        if (ctx.measureText(next).width <= 390) {
          line = next;
          continue;
        }
        if (line) lines.push(line);
        line = '';
        for (const char of word) {
          if (ctx.measureText(line + char).width > 390) {
            lines.push(line);
            line = '';
          }
          line += char;
        }
      }
      lines.push(line);
    }
    return lines;
  }

  async function finishPage() {
    const image = await new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg', 0.92));
    if (image?.type !== 'image/jpeg') throw new Error('JPEG oluşturulamadı');
    pages.push(image);
  }

  try {
    startPage(true);
    for (const [index, entry] of entries.entries()) {
      const lines = linesFor(entry);
      if (y + (lines.length - 1) * 19 > 713 && y > 202) {
        await finishPage();
        startPage(false);
      }
      ctx.fillStyle = '#a4675d';
      ctx.font = 'italic 600 18px Cormorant, serif';
      ctx.fillText(String(index + 1).padStart(2, '0'), 82, y + 2);
      ctx.font = bodyFont;
      ctx.fillStyle = '#514239';
      for (const line of lines) {
        if (y > 713) {
          await finishPage();
          startPage(false);
        }
        ctx.fillText(line, 122, y);
        y += 19;
      }
      ctx.fillStyle = '#ddc8ab';
      ctx.fillRect(82, y - 4, 431, 0.8);
      y += 23;
    }
    await finishPage();
    return {pdf:packWishPages(pages, canvas.width, canvas.height), images:pages};
  } finally {
    canvas.width = canvas.height = 0;
  }
}

// ASCII PDF objects plus raw JPEG blobs. Offsets count bytes, including image streams.
function packWishPages(images, width, height) {
  const parts = [];
  const offsets = [0];
  let size = 0;
  function append(part) {
    parts.push(part);
    size += typeof part === 'string' ? part.length : part.size;
  }
  function object(body, stream) {
    const id = offsets.length;
    offsets.push(size);
    append(id + ' 0 obj\n<< ' + body + ' >>\n');
    if (stream) {
      append('stream\n');
      append(stream);
      append('\nendstream\n');
    }
    append('endobj\n');
  }
  append('%PDF-1.4\n');
  object('/Type /Catalog /Pages 2 0 R');
  const kids = images.map((_, i) => (3 + i * 3) + ' 0 R').join(' ');
  object(`/Type /Pages /Count ${images.length} /Kids [${kids}]`);
  images.forEach(image => {
    const id = offsets.length;
    object(`/Type /Page /Parent 2 0 R /MediaBox [0 0 595.28 841.89] /Resources << /XObject << /Paper ${id + 1} 0 R >> >> /Contents ${id + 2} 0 R`);
    object(`/Type /XObject /Subtype /Image /Width ${width} /Height ${height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${image.size}`, image);
    const draw = 'q 595.28 0 0 841.89 0 0 cm /Paper Do Q';
    object('/Length ' + draw.length, draw);
  });
  const xref = size;
  append(`xref\n0 ${offsets.length}\n0000000000 65535 f \n`);
  for (const offset of offsets.slice(1)) append(String(offset).padStart(10, '0') + ' 00000 n \n');
  append(`trailer\n<< /Size ${offsets.length} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`);
  return new Blob(parts, {type:'application/pdf'});
}

if (typeof module !== 'undefined' && module.exports) module.exports = {packWishPages};
