// Genera public/guide/guida_qft.html dal template: formule in MathML (KaTeX, a build time),
// tabelle e figure calcolate con lo stesso codice del simulatore.
//
// Uso: npm run guida

import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import katex from 'katex';
import {
  statoBase, statoPeriodico, costruisciPorte, statiPerPasso, blochTutti, angoli, lunghezza,
  probabilita, ketBinario,
} from '../src/qft.js';
import { circuitoSVG, pedice, coloreQubit } from '../src/circuit.js';

const qui = path.dirname(fileURLToPath(import.meta.url));
const radice = path.join(qui, '..');
const leggi = (f) => fs.readFileSync(f, 'utf8');
let html = leggi(path.join(qui, 'guida_qft.template.html'));

const nf = (x, d = 0) => x.toLocaleString('it-IT', { minimumFractionDigits: d, maximumFractionDigits: d });
const vicino = (a, b, tol = 1e-7) => Math.abs(a - b) < tol;
const vicinoAngolo = (a, b, tol = 1e-6) => { const d = Math.abs(a - b) % 360; return Math.min(d, 360 - d) < tol; };

// ---------------------------------------------------------------------------
// Tabelle e figure calcolate
// ---------------------------------------------------------------------------

function etichettaPorta(p) {
  if (p.tipo === 'H') return `H su q${pedice(p.bersaglio)}`;
  if (p.tipo === 'CR') return `CR${pedice(p.k)} (q${pedice(p.controllo)}→q${pedice(p.bersaglio)})`;
  return p.coppie.map(([a, b]) => `q${pedice(a)}↔q${pedice(b)}`).join(', ') + ' (SWAP)';
}

function celleQubit(v) {
  const a = angoli(v);
  if (a.r < 0.999) return `r = ${nf(a.r, 2)}`;
  if (a.polare < 1e-4) return '|0⟩';
  if (a.polare > 180 - 1e-4) return '|1⟩';
  if (vicino(a.polare, 90, 1e-4)) return `${nf(Math.round(a.azimut) % 360)}°`;
  return `${nf(a.polare)}°, ${nf(a.azimut)}°`;
}

function tabella(intest, righe, classi = []) {
  const th = intest.map((h, i) => `<th${classi[i] ? ` class="${classi[i]}"` : ''}>${h}</th>`).join('');
  const tr = righe.map((r) => `<tr>${r.map((c, i) => `<td${classi[i] ? ` class="${classi[i]}"` : ''}>${c}</td>`).join('')}</tr>`).join('\n');
  return `<table><thead><tr>${th}</tr></thead><tbody>\n${tr}\n</tbody></table>`;
}

// --- Passi su |101>
const porte3 = costruisciPorte(3);
const stati5 = statiPerPasso(statoBase(3, 5), porte3);
const righePassi = stati5.map((st, i) => {
  const b = blochTutti(st);
  return [String(i), i === 0 ? 'stato iniziale |101⟩' : etichettaPorta(porte3[i - 1]), ...b.map(celleQubit)];
});
// controlli sui valori attesi (guida: sezione 3.4)
assert.deepEqual(righePassi.map((r) => r.slice(2)), [
  ['|1⟩', '|0⟩', '|1⟩'],
  ['180°', '|0⟩', '|1⟩'],
  ['180°', '|0⟩', '|1⟩'],
  ['225°', '|0⟩', '|1⟩'],
  ['225°', '0°', '|1⟩'],
  ['225°', '90°', '|1⟩'],
  ['225°', '90°', '180°'],
  ['180°', '90°', '225°'],
]);
const TAB_PASSI = tabella(['Passo', 'Porta', 'q₀', 'q₁', 'q₂'], righePassi, ['c', '', 'c', 'c', 'c']);

// --- Tutti gli stati di base a 3 qubit
const righe8 = [];
for (let j = 0; j < 8; j++) {
  const fin = statiPerPasso(statoBase(3, j), porte3).at(-1);
  const v = blochTutti(fin);
  v.forEach((x, q) => {
    assert.ok(vicino(lunghezza(x), 1, 1e-9));
    assert.ok(vicino(angoli(x).polare, 90, 1e-6));
    assert.ok(vicinoAngolo(angoli(x).azimut, ((360 * j) / 2 ** (q + 1)) % 360));
  });
  righe8.push([`|${ketBinario(j, 3)}⟩ (${j})`, ...v.map((x) => `${nf(Math.round(angoli(x).azimut) % 360)}°`)]);
}
const TAB_FASI8 = tabella(['Stato iniziale', 'q₀ (l = 1)', 'q₁ (l = 2)', 'q₂ (l = 3)'], righe8, ['', 'c', 'c', 'c']);

// --- Costi
const conta = (n) => ({ h: n, cr: (n * (n - 1)) / 2, sw: Math.floor(n / 2) });
for (let n = 2; n <= 8; n++) {
  const c = conta(n);
  assert.equal(c.h + c.cr, costruisciPorte(n).length - 1); // porte H + CR (lo scambio è un passo solo)
}
const righeCosti = [2, 3, 4, 5, 8, 10, 16, 32].map((n) => {
  const c = conta(n);
  return [String(n), nf(2 ** n), nf(c.h), nf(c.cr), nf(c.sw), nf(c.h + c.cr + c.sw), nf(n * 2 ** n)];
});
const TAB_COSTI = tabella(
  ['n', 'N = 2ⁿ', 'H', 'CR', 'SWAP', 'Porte totali', 'FFT classica (n·2ⁿ)'],
  righeCosti, ['c', 'c', 'c', 'c', 'c', 'c', 'c'],
);

// --- QFT approssimata (si mantengono le CR_k con k <= m)
function porteAQFT(n, m) {
  let cr = 0;
  for (let j = 0; j < n; j++) cr += Math.min(n - 1 - j, m - 1);
  return { cr, tot: n + cr + Math.floor(n / 2) };
}
assert.equal(porteAQFT(8, 8).cr, 28);
const n32 = 32, piena = porteAQFT(n32, n32);
assert.equal(piena.cr, 496);
const righeAQFT = [2, 3, 4, 6, 8, 32].map((m) => {
  const a = porteAQFT(n32, m);
  return [m === n32 ? '32 (completa)' : String(m), nf(a.cr), nf(a.tot), `${nf((a.tot / piena.tot) * 100, 0)}%`];
});
const TAB_AQFT = tabella(
  ['m (CR<sub>k</sub> con k ≤ m)', 'CR mantenute', 'Porte totali (n = 32)', 'Rispetto alla QFT completa'],
  righeAQFT, ['c', 'c', 'c', 'c'],
);

// --- Stato periodico r = 6 su 5 qubit
function finale(ini, n) { return statiPerPasso(ini, costruisciPorte(n)).at(-1); }
const ini6 = statoPeriodico(5, 6, 0), fin6 = finale(ini6, 5);
const p6 = probabilita(fin6);
assert.ok(vicino(p6[0], 6 / 32, 1e-12) && vicino(p6[16], 6 / 32, 1e-12));
const ordine = [...p6.keys()].sort((a, b) => p6[b] - p6[a] || a - b).slice(0, 8);
const TAB_PERIODICO = tabella(
  ['k', '|k⟩', 'k·r/Q', 'Probabilità'],
  ordine.map((k) => [String(k), ketBinario(k, 5), nf((k * 6) / 32, 3), `${nf(p6[k] * 100, 2)}%`]),
  ['c', 'c', 'c', 'c'],
);

const ini4 = statoPeriodico(5, 4, 0), fin4 = finale(ini4, 5);
const L6i = blochTutti(ini6).map(lunghezza), L6f = blochTutti(fin6).map(lunghezza);
const L4i = blochTutti(ini4).map(lunghezza), L4f = blochTutti(fin4).map(lunghezza);
assert.ok(Math.min(...L6i) < 0.99 && Math.min(...L6f) < 0.99);
assert.ok(L4i.every((x) => vicino(x, 1, 1e-9)) && L4f.every((x) => vicino(x, 1, 1e-9)));
const TAB_PUREZZA = tabella(
  ['Qubit', 'r = 6, iniziale', 'r = 6, finale', 'r = 4, iniziale', 'r = 4, finale'],
  L6i.map((_, q) => [`q${pedice(q)}`, nf(L6i[q], 2), nf(L6f[q], 2), nf(L4i[q], 2), nf(L4f[q], 2)]),
  ['c', 'c', 'c', 'c', 'c'],
);

// --- Verifiche esercizi 2 e 5
{
  const st = statiPerPasso(statoBase(3, 6), porte3);
  const az = (s) => blochTutti(s).map((v) => Math.round(angoli(v).azimut) % 360);
  assert.deepEqual(az(st.at(-1)), [0, 180, 270]);
  assert.deepEqual(az(st.at(-2)), [270, 180, 0]);
  const f = finale(statoPeriodico(4, 4, 1), 4);
  const p = probabilita(f);
  [0, 4, 8, 12].forEach((k, i) => {
    assert.ok(vicino(p[k], 0.25, 1e-12));
    const fase = (Math.atan2(f.im[k], f.re[k]) * 180) / Math.PI;
    assert.ok(vicinoAngolo(fase, i * 90));
  });
}
const VERIF_ES2 = 'Verifica: nel simulatore, con stato iniziale |110⟩, il passo 6 mostra <code>q₀</code> a 270° e il passo 7 i valori 0°, 180°, 270°.';
const VERIF_ES5 = 'Verifica: nel simulatore a 4 qubit, con r = 4 e x₀ = 1, le quattro barre alte sono nei punti indicati, ciascuna al 25%.';

// --- Figure
const circuito3 = circuitoSVG(3, { fatte: Infinity });
const FIG_CIRCUITO = circuito3.replace('<svg ', '<svg style="max-width:100%;height:auto" ');

function figuraFasi() {
  const cx = 150, cy = 150, R = 105;
  const fr = [180, 90, 225];
  const arrows = fr.map((g, q) => {
    const a = (g * Math.PI) / 180;
    const len = R - q * 12;
    const x = cx + Math.cos(a) * len, y = cy - Math.sin(a) * len;
    const ux = Math.cos(a), uy = -Math.sin(a);
    const hx = x - ux * 11, hy = y - uy * 11;
    const px = -uy * 5, py = ux * 5;
    const col = coloreQubit(q);
    return `<line x1="${cx}" y1="${cy}" x2="${hx}" y2="${hy}" stroke="${col}" stroke-width="3"/>` +
      `<polygon points="${x},${y} ${hx + px},${hy + py} ${hx - px},${hy - py}" fill="${col}"/>` +
      `<text x="${cx + Math.cos(a) * (R + 22)}" y="${cy - Math.sin(a) * (R + 22) + 4}" font-size="13" font-weight="700" text-anchor="middle" fill="${col}">q${pedice(q)} ${g}°</text>`;
  }).join('');
  const ticks = [0, 90, 180, 270].map((g) => {
    const a = (g * Math.PI) / 180;
    return `<line x1="${cx + Math.cos(a) * (R - 6)}" y1="${cy - Math.sin(a) * (R - 6)}" x2="${cx + Math.cos(a) * (R + 6)}" y2="${cy - Math.sin(a) * (R + 6)}" stroke="#9aa0ad" stroke-width="1.5"/>`;
  }).join('');
  return `<svg viewBox="0 0 300 300" width="320" role="img" aria-label="Equatore di Bloch con le tre fasi di QFT di |101>" font-family="'IBM Plex Sans',Arial,sans-serif" style="max-width:100%;height:auto">` +
    `<circle cx="${cx}" cy="${cy}" r="${R}" fill="#fffdf0" stroke="#e6a817" stroke-width="2"/>` +
    `<line x1="${cx - R}" y1="${cy}" x2="${cx + R}" y2="${cy}" stroke="#d8d2bd"/><line x1="${cx}" y1="${cy - R}" x2="${cx}" y2="${cy + R}" stroke="#d8d2bd"/>` +
    ticks + arrows +
    `<text x="${cx + R + 6}" y="${cy + 16}" font-size="11" fill="#6a6a6a">|+⟩ 0°</text>` +
    `<text x="${cx + 4}" y="${cy - R - 8}" font-size="11" fill="#6a6a6a">|+i⟩ 90°</text>` +
    `<circle cx="${cx}" cy="${cy}" r="3.5" fill="#1a1a1a"/></svg>`;
}
const FIG_FASI = figuraFasi();

// ---------------------------------------------------------------------------
// Formule
// ---------------------------------------------------------------------------

const macros = { '\\ket': '\\mathord{\\vert #1\\rangle}' };
let nFormule = 0;
function tex(src, display) {
  nFormule++;
  const out = katex.renderToString(src.trim(), {
    output: 'mathml', displayMode: display, throwOnError: true, strict: 'error', macros: { ...macros },
  });
  return display ? `<div class="formula">${out}</div>` : out;
}
html = html.replace(/<mm>([\s\S]*?)<\/mm>/g, (_, s) => tex(s, true));
html = html.replace(/<m>([\s\S]*?)<\/m>/g, (_, s) => tex(s, false));

// ---------------------------------------------------------------------------
// Font incorporati (la guida resta un unico file, utilizzabile offline)
// ---------------------------------------------------------------------------

function fontFace(pacchetto, file, famiglia, peso) {
  const f = path.join(radice, 'node_modules', '@fontsource', pacchetto, 'files', file);
  const b64 = fs.readFileSync(f).toString('base64');
  return `@font-face{font-family:'${famiglia}';font-style:normal;font-weight:${peso};font-display:swap;src:url(data:font/woff2;base64,${b64}) format('woff2')}`;
}
const FONT_CSS = [
  fontFace('ibm-plex-sans', 'ibm-plex-sans-latin-400-normal.woff2', 'IBM Plex Sans', 400),
  fontFace('ibm-plex-sans', 'ibm-plex-sans-latin-600-normal.woff2', 'IBM Plex Sans', 600),
  fontFace('ibm-plex-sans', 'ibm-plex-sans-latin-700-normal.woff2', 'IBM Plex Sans', 700),
  fontFace('ibm-plex-mono', 'ibm-plex-mono-latin-400-normal.woff2', 'IBM Plex Mono', 400),
].join('\n');

// ---------------------------------------------------------------------------
// Sostituzioni finali
// ---------------------------------------------------------------------------

const sost = {
  CSS: leggi(path.join(qui, 'guida.css')), FONT_CSS,
  FIG_FASI, FIG_CIRCUITO, TAB_PASSI, TAB_FASI8, TAB_COSTI, TAB_AQFT, TAB_PERIODICO, TAB_PUREZZA,
  VERIF_ES2, VERIF_ES5,
};
for (const [k, v] of Object.entries(sost)) html = html.replaceAll(`{{${k}}}`, () => v);

const residui = html.match(/\{\{[A-Z0-9_]+\}\}|<mm?>|<\/mm?>|katex-error/g);
if (residui) throw new Error(`Segnaposto o formule non risolti: ${[...new Set(residui)].join(', ')}`);

const dest = path.join(radice, 'public', 'guide', 'guida_qft.html');
fs.mkdirSync(path.dirname(dest), { recursive: true });
fs.writeFileSync(dest, html);
console.log(`ok: ${nFormule} formule, ${html.length} byte -> ${path.relative(radice, dest)}`);
