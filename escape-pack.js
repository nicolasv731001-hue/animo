#!/usr/bin/env node
/* Empaquette les images/sons d'un escape game dans UN seul fichier (le dépôt GitHub reste plat et léger à envoyer).
   Usage : node escape-pack.js <identifiant> <dossier-des-fichiers> <assets.json>
   Exemple : node escape-pack.js vercors ./public/a ./assets.json
   Produit : escape-<identifiant>.pack (les octets) et escape-<identifiant>.json (assets + index des fichiers).
   Les chemins dans assets.json doivent commencer par « a/ » (ex : a/12ab.webp). */
'use strict';
const fs = require('fs'), path = require('path');
/* Paquet partagé par plusieurs jeux : node escape-pack.js v2 jeu1=dossier1 jeu2=dossier2 …
   Les fichiers sont rangés sous « <jeu>/a/<fichier> » ; les fichiers identiques (bruitages…) ne sont stockés qu'une fois. */
if (process.argv[3] && process.argv[3].includes('=')) {
  const pk = process.argv[2], files = {}, seen = {}, MAX = 10 * 1048576, pk_parts = [[]], sizes = [0];   // plusieurs fichiers de ≤ 10 Mo (limite d'envoi GitHub)
  process.argv.slice(3).forEach((a) => { const [gid, d] = a.split('='); fs.readdirSync(d).sort().forEach((f) => { const b = fs.readFileSync(path.join(d, f)), h = require('crypto').createHash('sha1').update(b).digest('hex'); if (!seen[h]) { let n = pk_parts.length - 1; if (sizes[n] + b.length > MAX) { pk_parts.push([]); sizes.push(0); n++; } seen[h] = [sizes[n], b.length, n]; pk_parts[n].push(b); sizes[n] += b.length; } files[gid + '/a/' + f] = seen[h]; }); });
  pk_parts.forEach((p, n) => fs.writeFileSync(path.join(__dirname, 'escape-' + pk + (n ? '-' + (n + 1) : '') + '.pack'), Buffer.concat(p)));
  fs.writeFileSync(path.join(__dirname, 'escape-' + pk + '.json'), JSON.stringify({ files }));
  const off = sizes.reduce((x, y) => x + y, 0);
  console.log(Object.keys(files).length + ' entrées, ' + (off / 1048576).toFixed(1) + ' Mo → escape-' + pk + '.pack + escape-' + pk + '.json'); process.exit(0);
}
const [id, dir, assetsFile] = process.argv.slice(2);
if (!id || !dir || !assetsFile) { console.log('Usage : node escape-pack.js <identifiant> <dossier> <assets.json>'); process.exit(1); }
const assets = JSON.parse(fs.readFileSync(assetsFile, 'utf8')), files = {}, parts = []; let off = 0;
fs.readdirSync(dir).sort().forEach((f) => { const b = fs.readFileSync(path.join(dir, f)); files['a/' + f] = [off, b.length]; parts.push(b); off += b.length; });
fs.writeFileSync(path.join(__dirname, 'escape-' + id + '.pack'), Buffer.concat(parts));
fs.writeFileSync(path.join(__dirname, 'escape-' + id + '.json'), JSON.stringify(Object.assign({}, assets, { files })));
console.log(Object.keys(files).length + ' fichiers, ' + (off / 1048576).toFixed(1) + ' Mo → escape-' + id + '.pack + escape-' + id + '.json');
