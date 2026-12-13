#!/usr/bin/env node
/* Empaquette les images/sons d'un escape game dans UN seul fichier (le dépôt GitHub reste plat et léger à envoyer).
   Usage : node escape-pack.js <identifiant> <dossier-des-fichiers> <assets.json>
   Exemple : node escape-pack.js vercors ./public/a ./assets.json
   Produit : escape-<identifiant>.pack (les octets) et escape-<identifiant>.json (assets + index des fichiers).
   Les chemins dans assets.json doivent commencer par « a/ » (ex : a/12ab.webp). */
'use strict';
const fs = require('fs'), path = require('path');
const [id, dir, assetsFile] = process.argv.slice(2);
if (!id || !dir || !assetsFile) { console.log('Usage : node escape-pack.js <identifiant> <dossier> <assets.json>'); process.exit(1); }
const assets = JSON.parse(fs.readFileSync(assetsFile, 'utf8')), files = {}, parts = []; let off = 0;
fs.readdirSync(dir).sort().forEach((f) => { const b = fs.readFileSync(path.join(dir, f)); files['a/' + f] = [off, b.length]; parts.push(b); off += b.length; });
fs.writeFileSync(path.join(__dirname, 'escape-' + id + '.pack'), Buffer.concat(parts));
fs.writeFileSync(path.join(__dirname, 'escape-' + id + '.json'), JSON.stringify(Object.assign({}, assets, { files })));
console.log(Object.keys(files).length + ' fichiers, ' + (off / 1048576).toFixed(1) + ' Mo → escape-' + id + '.pack + escape-' + id + '.json');
