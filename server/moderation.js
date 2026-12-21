const fs = require('node:fs');
const path = require('node:path');
const directory = path.join(__dirname, '..', 'private');
const file = path.join(directory, 'reports.json');
const lifetime = 7 * 86400000;

function clean(value, limit) {
  if (typeof value !== 'string' || value.length > limit) return '';
  const text = value.normalize('NFKC').trim().replace(/ +/g, ' ');
  if (text.length > limit || /[<>\p{Cc}\p{Cf}]|(?:javascript|vbscript|data)\s*:/iu.test(text)) return '';
  const words = text.toLocaleLowerCase('tr').normalize('NFD').replace(/\p{M}/gu, '')
    .replace(/[ı1]/g, 'i').replace(/0/g, 'o').replace(/@/g, 'a');
  if (/(?:^|[^a-z])(?:salak|aptal|gerizekali|serefsiz|pislik|mal|amk|aq|orospu|pic|siktir|sikik|yarrak|bok|ibne|got|ahmak|dangalak|hiyar|rezil)(?:sin|siniz|lar|ler)?(?:$|[^a-z])/.test(words)
      || /siktir|sikerim|orospu|aminakoy|amkoy|gerizekali|amcik|sikeyim|sikiyim|yarrak|salaksin|aptalsin/.test(words.replace(/[^a-z]/g, ''))) return '';
  return text;
}

// Only the most recent reported excerpt is copied out of the live room.
function reports(entry) {
  if (!entry && !fs.existsSync(file)) return;
  const rows = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : [];
  const active = rows.filter(row => Date.now() - row.time < lifetime);
  if (entry) active.push({ time: Date.now(), ...entry });
  if (!entry && active.length === rows.length) return;
  fs.mkdirSync(directory, { recursive: true });
  fs.writeFileSync(file + '.tmp', JSON.stringify(active.slice(-200)), { mode: 0o600 });
  fs.renameSync(file + '.tmp', file);
}

module.exports = { clean, reports };
