// Merges tools/i18n-new/<lang>.json (English key → text) into assets/strings.json
// for every locale of that language, then rewrites the per-locale tables the
// game loads (assets/l10n/strings/<locale>.json).  node tools/add-strings.mjs
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
const root = new URL('../', import.meta.url);
const p = (f) => new URL(f, root);
const tables = JSON.parse(readFileSync(p('assets/strings.json'), 'utf8'));
const GROUPS = {
  en: ['en-US', 'en-GB', 'en-BQ', 'en-HK', 'en-SG'], es: ['es-419', 'es-AR', 'es-CL', 'es-CO', 'es-EC', 'es-ES'],
  fr: ['fr-FR', 'fr-CA', 'fr-BE', 'fr-IT'], de: ['de-DE', 'de-BE', 'de-BR', 'de-IT'], it: ['it-IT'], pt: ['pt-BR'],
  ca: ['ca-ES', 'ca-FR', 'ca-IT'], nl: ['nl-NL', 'nl-BE'], ru: ['ru-EE', 'ru-FI'], eu: ['eu-ES', 'eu-FR'], oc: ['oc-FR', 'oc-IT'],
  ja: ['ja-JP'], da: ['da-DE'], et: ['et-EE'], fi: ['fi-FI'], fur: ['fur-IT'], gl: ['gl-ES'], id: ['id-ID', 'bew-ID'], km: ['km-VN'],
  lb: ['lb-BE'], ms: ['ms-SG'], sl: ['sl-IT'], su: ['su-ID'], sv: ['sv-FI'], ta: ['ta-SG'], vi: ['vi-VN'], yue: ['yue-HK'],
  zhhant: ['zh-HK'], zhhans: ['zh-SG'], co: ['co-FR'],
};
const covered = new Set();
for (const [lang, locales] of Object.entries(GROUPS)) {
  const f = p(`tools/i18n-new/${lang}.json`);
  if (!existsSync(f)) { console.log('missing', lang); continue; }
  const add = JSON.parse(readFileSync(f, 'utf8'));
  for (const l of locales) { covered.add(l); Object.assign(tables[l], add); }
}
for (const l of Object.keys(tables)) if (!covered.has(l)) console.log('no new strings for', l);
writeFileSync(p('assets/strings.json'), JSON.stringify(tables) + '\n');
for (const [l, t] of Object.entries(tables)) writeFileSync(p(`assets/l10n/strings/${l}.json`), JSON.stringify(t) + '\n');
console.log('locales', Object.keys(tables).length);
