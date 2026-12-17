import test from 'node:test';
import assert from 'node:assert/strict';
import {
  statoBase, statoPeriodico, costruisciPorte, statiPerPasso, statoAlProgresso,
  dft, sovrapposizione, blochTutti, angoli, lunghezza, norma2, probabilita,
  applicaH, applicaCR, applicaSwap, copia, nuovoStato, dolce,
} from '../src/qft.js';

const vicino = (a, b, tol = 1e-12) => assert.ok(Math.abs(a - b) < tol, `${a} != ${b}`);

function finale(iniziale, n) {
  const porte = costruisciPorte(n);
  const stati = statiPerPasso(iniziale, porte);
  return { porte, stati, fin: stati[stati.length - 1] };
}

test('numero di porte: n(n+1)/2 + 1 passo di swap', () => {
  for (let n = 2; n <= 5; n++) assert.equal(costruisciPorte(n).length, (n * (n + 1)) / 2 + 1);
});

test('il circuito coincide con la DFT su tutti gli stati di base (n = 2..5)', () => {
  for (let n = 2; n <= 5; n++) {
    for (let k = 0; k < 1 << n; k++) {
      const ini = statoBase(n, k);
      const { fin } = finale(ini, n);
      const rif = dft(ini);
      // Le porte H del circuito sono rotazioni (-i H): il confronto è a meno di fase globale.
      vicino(sovrapposizione(fin, rif), 1);
    }
  }
});

test('il circuito coincide con la DFT sullo stato periodico (n = 5, r = 4, 6, 3)', () => {
  for (const r of [3, 4, 6]) {
    for (let x0 = 0; x0 < r; x0++) {
      const ini = statoPeriodico(5, r, x0);
      const { fin } = finale(ini, 5);
      vicino(sovrapposizione(fin, dft(ini)), 1);
    }
  }
});

test('formula a prodotto: l\'uscita di |j> ha qubit l sull\'equatore con fase 2 pi j / 2^l', () => {
  for (let n = 2; n <= 5; n++) {
    for (let j = 0; j < 1 << n; j++) {
      const { fin } = finale(statoBase(n, j), n);
      const v = blochTutti(fin);
      v.forEach((vec, q) => {
        const l = q + 1;
        vicino(lunghezza(vec), 1, 1e-9);
        vicino(vec.z, 0, 1e-9);
        const att = ((2 * Math.PI * j) / (1 << l)) % (2 * Math.PI);
        vicino(vec.x, Math.cos(att), 1e-9);
        vicino(vec.y, Math.sin(att), 1e-9);
      });
    }
  }
});

test('esempio della guida: n = 3, |101>: fasi finali 180, 90, 225 gradi', () => {
  const { fin } = finale(statoBase(3, 5), 3);
  const a = blochTutti(fin).map(angoli);
  vicino(a[0].azimut, 180, 1e-7);
  vicino(a[1].azimut, 90, 1e-7);
  vicino(a[2].azimut, 225, 1e-7);
  a.forEach((x) => vicino(x.polare, 90, 1e-7));
});

test('prima dello swap finale, q0 porta la fase 2 pi j / 2^n (225 gradi per j = 5, n = 3)', () => {
  const { stati } = finale(statoBase(3, 5), 3);
  const prima = stati[stati.length - 2];
  vicino(angoli(blochTutti(prima)[0]).azimut, 225, 1e-7);
});

test('le porte frazionarie conservano la norma e a t = 1 danno la porta intera', () => {
  const base = statoPeriodico(5, 6, 1);
  for (const t of [0, 0.13, 0.5, 0.87, 1]) {
    let s = copia(base);
    applicaH(s, 2, t); applicaCR(s, 4, 1, 3, t); applicaSwap(s, 0, 4, t);
    vicino(norma2(s), 1);
  }
  // H(t=1) = -i H: stessa sovrapposizione di una Hadamard esatta
  const a = copia(base), b = copia(base);
  applicaH(a, 1, 1);
  // Hadamard esatta con matrice esplicita sul qubit 1
  const m = 1 << (5 - 1 - 1);
  for (let i = 0; i < b.re.length; i++) {
    if (i & m) continue;
    const j = i | m, r = Math.SQRT1_2;
    const [ar, ai, br, bi] = [b.re[i], b.im[i], b.re[j], b.im[j]];
    b.re[i] = r * (ar + br); b.im[i] = r * (ai + bi);
    b.re[j] = r * (ar - br); b.im[j] = r * (ai - bi);
  }
  vicino(sovrapposizione(a, b), 1);
});

test('SWAP a t = 1 scambia i due qubit', () => {
  const s = statoBase(4, 0b1000); // q0 = 1
  applicaSwap(s, 0, 3, 1);
  vicino(s.re[0b0001], 1);
  vicino(s.re[0b1000], 0);
});

test('stato periodico di Shor: N = 15, r = 4, Q = 32 -> prodotto, picchi a multipli di Q/r', () => {
  const ini = statoPeriodico(5, 4, 1);
  vicino(norma2(ini), 1);
  const bl = blochTutti(ini);
  bl.forEach((v) => vicino(lunghezza(v), 1, 1e-9)); // r divide Q: nessun entanglement
  const { fin } = finale(ini, 5);
  const p = probabilita(fin);
  for (let k = 0; k < 32; k++) vicino(p[k], k % 8 === 0 ? 0.25 : 0, 1e-12);
  blochTutti(fin).forEach((v) => vicino(lunghezza(v), 1, 1e-9));
});

test('stato periodico con r = 6 su 5 qubit: entangled (vettori ridotti più corti)', () => {
  const ini = statoPeriodico(5, 6, 0);
  const lungh = blochTutti(ini).map(lunghezza);
  assert.ok(Math.min(...lungh) < 0.99, `lunghezze: ${lungh}`);
  const { fin } = finale(ini, 5);
  assert.ok(Math.min(...blochTutti(fin).map(lunghezza)) < 0.99);
  vicino(probabilita(fin).reduce((a, b) => a + b, 0), 1);
});

test('statoAlProgresso: agli interi coincide con lo stato del passo; ai frazionari ha norma 1', () => {
  const porte = costruisciPorte(4);
  const stati = statiPerPasso(statoBase(4, 9), porte);
  for (let g = 0; g <= porte.length; g++) {
    vicino(sovrapposizione(statoAlProgresso(stati, porte, g, dolce), stati[g]), 1);
  }
  for (let p = 0.05; p < porte.length; p += 0.37) {
    vicino(norma2(statoAlProgresso(stati, porte, p, dolce)), 1);
  }
});

test('validazione degli argomenti di statoPeriodico', () => {
  assert.throws(() => statoPeriodico(3, 0, 0));
  assert.throws(() => statoPeriodico(3, 4, 4));
  assert.throws(() => statoPeriodico(3, 2.5, 0));
});

test('nuovoStato è il vettore nullo', () => {
  assert.equal(norma2(nuovoStato(3)), 0);
});
