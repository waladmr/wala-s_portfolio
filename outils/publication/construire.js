'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { execFileSync } = require('child_process');
const esbuild = require('esbuild');

const depot = path.resolve(__dirname, '..', '..');
const sortie = path.resolve(process.argv[2] || '_site');
const version = (process.argv[3] || execFileSync('git', ['rev-parse', '--short=7', 'HEAD'], { cwd: depot }).toString().trim()).replace(/[^0-9a-z]/gi, '');
const EXCLUS = /^(\.github\/|outils\/|supabase\/tests\/|app-android\/|serveur\/)/;
const DICTS = ['js/i18n-dict.js', 'js/academy/academy-dict.js'];
const LANGUES = { en: 0, es: 1, ar: 2 };

fs.rmSync(sortie, { recursive: true, force: true });
const fichiers = execFileSync('git', ['ls-files', '-z'], { cwd: depot }).toString().split('\0').filter(f => f && !EXCLUS.test(f));
for (const f of fichiers) {
  const d = path.join(sortie, f);
  fs.mkdirSync(path.dirname(d), { recursive: true });
  fs.copyFileSync(path.join(depot, f), d);
}

const fenetre = { I18N_DICT: undefined };
const ctx = vm.createContext({ window: fenetre });
for (const f of DICTS) vm.runInContext(fs.readFileSync(path.join(depot, f), 'utf8'), ctx, { filename: f });
const tout = fenetre.I18N_DICT;
for (const f of DICTS) {
  const sandbox = { window: { I18N_DICT: {} } };
  vm.runInContext(fs.readFileSync(path.join(depot, f), 'utf8'), vm.createContext(sandbox));
  const cles = Object.keys(sandbox.window.I18N_DICT);
  for (const [l, i] of Object.entries(LANGUES)) {
    const t = {};
    for (const k of cles) { const v = (tout[k] || [])[i]; if (v) t[k.replace(/\s+/g, ' ').trim()] = v; }
    const code = `(window.I18N_LANGS=window.I18N_LANGS||{}).${l}=Object.assign(window.I18N_LANGS.${l}||{},${JSON.stringify(t)});`;
    fs.writeFileSync(path.join(sortie, f.replace(/\.js$/, `.${l}.js`)), code);
  }
}

let avant = 0, apres = 0;
const aCompacter = [];
(function parcourir(dir) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name), rel = path.relative(sortie, p).split(path.sep).join('/');
    if (e.isDirectory()) { if (!/^js\/vendor$/.test(rel)) parcourir(p); continue; }
    if (/\.(js|css)$/.test(e.name) && !/\.min\.(js|css)$/.test(e.name)) aCompacter.push([p, rel]);
  }
})(sortie);
for (const [p, rel] of aCompacter) {
  const src = fs.readFileSync(p, 'utf8');
  const r = esbuild.transformSync(src, { loader: rel.endsWith('.css') ? 'css' : 'js', minify: true, charset: 'utf8', legalComments: 'none', sourcefile: rel });
  avant += Buffer.byteLength(src); apres += Buffer.byteLength(r.code);
  if (process.env.DETAIL) console.log(rel, Buffer.byteLength(src), Buffer.byteLength(r.code));
  fs.writeFileSync(p, r.code);
}

const html = fs.readdirSync(sortie).filter(f => f.endsWith('.html')).map(f => path.join(sortie, f));
for (const f of html) {
  const s = fs.readFileSync(f, 'utf8').replace(/\.(js|css)\?v=[0-9a-z]+/gi, `.$1?v=${version}`);
  fs.writeFileSync(f, s);
}
const sw = path.join(sortie, 'sw.js');
fs.writeFileSync(sw, fs.readFileSync(sw, 'utf8').replace(/(["'])ya-v\d+\1/, `"ya-${version}"`));
if (!/ya-[0-9a-z]{7}/i.test(fs.readFileSync(sw, 'utf8'))) throw new Error('version du service worker non remplacée');
fs.writeFileSync(path.join(sortie, '.nojekyll'), '');

console.log(`${fichiers.length} fichiers, version ${version}`);
console.log(`code compacté : ${(avant / 1024).toFixed(0)} Ko → ${(apres / 1024).toFixed(0)} Ko (${aCompacter.length} fichiers)`);
for (const f of DICTS) for (const l of Object.keys(LANGUES)) console.log(`${f.replace(/\.js$/, `.${l}.js`)} : ${(fs.statSync(path.join(sortie, f.replace(/\.js$/, `.${l}.js`))).size / 1024).toFixed(0)} Ko`);
