// Põe em index.html a versão de cada ficheiro (uma soma do conteúdo), para o browser nunca juntar ficheiros novos com antigos.
// Corre isto antes de cada commit: node versoes.js. Com --ver só confirma, como faz tests/logic.test.js.
const fs = require('fs'), path = require('path'), crypto = require('crypto'), I = path.join(__dirname, 'index.html'), antes = fs.readFileSync(I, 'utf8');
const depois = antes.replace(/(src|href)="((?:js|vendor)\/[^"?]+|style\.css)(?:\?v=\w+)?"/g, (_, a, f) => `${a}="${f}?v=${crypto.createHash('sha1').update(fs.readFileSync(path.join(__dirname, f))).digest('hex').slice(0, 8)}"`);
if (process.argv.includes('--ver')) { if (antes !== depois) { console.log('index.html tem versões antigas: corre node versoes.js'); process.exit(1); } } else fs.writeFileSync(I, depois);
