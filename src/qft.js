// Matematica della QFT: nessuna dipendenza, usabile sia nel browser sia in Node.
//
// Convenzioni
// - n qubit q_0 ... q_{n-1}, con q_0 = bit più significativo (MSB).
// - L'indice di base k = somma_j b_j 2^(n-1-j), quindi |k> = |b_0 b_1 ... b_{n-1}>.
// - Lo stato è un oggetto { n, re: Float64Array(2^n), im: Float64Array(2^n) }.
// - Vettore di Bloch (x, y, z) di un qubit: parte ridotta dopo traccia sugli altri.

export const N_MIN = 2;
export const N_MAX = 5;

// ---------------------------------------------------------------------------
// Stati
// ---------------------------------------------------------------------------

export function nuovoStato(n) {
  const dim = 1 << n;
  return { n, re: new Float64Array(dim), im: new Float64Array(dim) };
}

export function copia(s) {
  return { n: s.n, re: Float64Array.from(s.re), im: Float64Array.from(s.im) };
}

export function statoBase(n, k) {
  const s = nuovoStato(n);
  s.re[k] = 1;
  return s;
}

/**
 * Stato periodico "a pettine" prodotto dall'esponenziazione modulare in Shor:
 * (1/sqrt(M)) * somma_{j} |x0 + j r>, con x0 + j r < Q = 2^n.
 */
export function statoPeriodico(n, r, x0) {
  const Q = 1 << n;
  if (!Number.isInteger(r) || r < 1) throw new Error('r deve essere un intero >= 1');
  if (!Number.isInteger(x0) || x0 < 0 || x0 >= Math.min(r, Q)) {
    throw new Error('x0 deve essere in [0, min(r, Q) - 1]');
  }
  const s = nuovoStato(n);
  let m = 0;
  for (let x = x0; x < Q; x += r) m++;
  const a = 1 / Math.sqrt(m);
  for (let x = x0; x < Q; x += r) s.re[x] = a;
  return s;
}

export function norma2(s) {
  let t = 0;
  for (let i = 0; i < s.re.length; i++) t += s.re[i] * s.re[i] + s.im[i] * s.im[i];
  return t;
}

export function probabilita(s) {
  const p = new Float64Array(s.re.length);
  for (let i = 0; i < p.length; i++) p[i] = s.re[i] * s.re[i] + s.im[i] * s.im[i];
  return p;
}

// ---------------------------------------------------------------------------
// Porte (anche frazionarie, per l'animazione). t in [0, 1]; t = 1 è la porta intera.
// Ogni porta è applicata in place e ritorna lo stato.
// ---------------------------------------------------------------------------

const maschera = (n, q) => 1 << (n - 1 - q);

/**
 * Hadamard parziale: rotazione attorno all'asse (X+Z)/sqrt2 di un angolo pi*t.
 * Per t = 1 coincide con H a meno di una fase globale (-i).
 */
export function applicaH(s, q, t = 1) {
  const m = maschera(s.n, q);
  const c = Math.cos((Math.PI * t) / 2);
  const sn = Math.sin((Math.PI * t) / 2);
  const k = sn / Math.SQRT2; // sin * (X+Z)/sqrt2
  // U = c I - i k (X + Z) = [[c - i k, -i k], [-i k, c + i k]]
  const dim = s.re.length;
  for (let i = 0; i < dim; i++) {
    if (i & m) continue;
    const j = i | m;
    const ar = s.re[i], ai = s.im[i], br = s.re[j], bi = s.im[j];
    // a' = (c - i k) a - i k b ;  b' = -i k a + (c + i k) b
    s.re[i] = c * ar + k * ai + k * bi;
    s.im[i] = c * ai - k * ar - k * br;
    s.re[j] = k * ai + c * br - k * bi;
    s.im[j] = -k * ar + c * bi + k * br;
  }
  return s;
}

/** Fase controllata CR_k: moltiplica per exp(i * 2pi/2^k * t) quando entrambi i qubit valgono 1. */
export function applicaCR(s, controllo, bersaglio, k, t = 1) {
  const m = maschera(s.n, controllo) | maschera(s.n, bersaglio);
  const ang = ((2 * Math.PI) / (1 << k)) * t;
  const c = Math.cos(ang), sn = Math.sin(ang);
  const dim = s.re.length;
  for (let i = 0; i < dim; i++) {
    if ((i & m) !== m) continue;
    const r = s.re[i], im = s.im[i];
    s.re[i] = r * c - im * sn;
    s.im[i] = r * sn + im * c;
  }
  return s;
}

/**
 * SWAP parziale tra due qubit: la componente di singoletto (|01> - |10>)/sqrt2
 * acquista la fase exp(i pi t); il resto resta invariato. Per t = 1 è lo SWAP esatto.
 */
export function applicaSwap(s, a, b, t = 1) {
  const ma = maschera(s.n, a), mb = maschera(s.n, b);
  const c = Math.cos(Math.PI * t), sn = Math.sin(Math.PI * t);
  const dim = s.re.length;
  for (let i = 0; i < dim; i++) {
    // Sceglie la rappresentante con qubit a = 0 e qubit b = 1 (|01>); l'altra è |10>.
    if (i & ma || !(i & mb)) continue;
    const j = (i & ~mb) | ma;
    const mr = (s.re[i] + s.re[j]) / 2, mi = (s.im[i] + s.im[j]) / 2;
    const dr = (s.re[i] - s.re[j]) / 2, di = (s.im[i] - s.im[j]) / 2;
    const er = dr * c - di * sn, ei = dr * sn + di * c; // e^{i pi t} * d
    s.re[i] = mr + er; s.im[i] = mi + ei;
    s.re[j] = mr - er; s.im[j] = mi - ei;
  }
  return s;
}

// ---------------------------------------------------------------------------
// Circuito della QFT
// ---------------------------------------------------------------------------

/**
 * Elenco delle porte del circuito standard:
 *   per j = 0..n-1: H su q_j, poi CR_{m-j+1} con controllo q_m (m = j+1..n-1) e bersaglio q_j;
 *   infine lo scambio dei qubit simmetrici (inversione dell'ordine dei bit).
 * Lo scambio finale è un unico passo (gli SWAP riguardano coppie disgiunte).
 */
export function costruisciPorte(n) {
  const porte = [];
  for (let j = 0; j < n; j++) {
    porte.push({ tipo: 'H', bersaglio: j, etichetta: `H su q${j}` });
    for (let m = j + 1; m < n; m++) {
      const k = m - j + 1;
      porte.push({
        tipo: 'CR', k, controllo: m, bersaglio: j,
        etichetta: `CR${k} (q${m}→q${j})`,
        faseGradi: 360 / (1 << k),
      });
    }
  }
  if (n >= 2) {
    const coppie = [];
    for (let a = 0; a < Math.floor(n / 2); a++) coppie.push([a, n - 1 - a]);
    porte.push({ tipo: 'SWAP', coppie, etichetta: 'SWAP finali (inversione dei bit)' });
  }
  return porte;
}

export function applicaPorta(s, porta, t = 1) {
  if (porta.tipo === 'H') return applicaH(s, porta.bersaglio, t);
  if (porta.tipo === 'CR') return applicaCR(s, porta.controllo, porta.bersaglio, porta.k, t);
  for (const [a, b] of porta.coppie) applicaSwap(s, a, b, t);
  return s;
}

/** Stati dopo ogni passo intero: stati[0] = iniziale, stati[g + 1] = dopo la porta g. */
export function statiPerPasso(iniziale, porte) {
  const stati = [copia(iniziale)];
  for (let g = 0; g < porte.length; g++) {
    stati.push(applicaPorta(copia(stati[g]), porte[g], 1));
  }
  return stati;
}

/** Stato al progresso continuo p in [0, K]: porte intere fino a floor(p), poi la successiva a metà. */
export function statoAlProgresso(stati, porte, p, easing = (x) => x) {
  const K = porte.length;
  const pp = Math.min(Math.max(p, 0), K);
  const g = Math.min(Math.floor(pp), K);
  const f = pp - g;
  const s = copia(stati[g]);
  if (g < K && f > 0) applicaPorta(s, porte[g], easing(f));
  return s;
}

/** Facilitazione per l'animazione (smoothstep). */
export const dolce = (x) => x * x * (3 - 2 * x);

// ---------------------------------------------------------------------------
// Osservabili
// ---------------------------------------------------------------------------

/** Vettore di Bloch ridotto del qubit q. */
export function bloch(s, q) {
  const m = maschera(s.n, q);
  const dim = s.re.length;
  let p0 = 0, p1 = 0, c01r = 0, c01i = 0;
  for (let i = 0; i < dim; i++) {
    if (i & m) continue;
    const j = i | m;
    p0 += s.re[i] * s.re[i] + s.im[i] * s.im[i];
    p1 += s.re[j] * s.re[j] + s.im[j] * s.im[j];
    // rho01 = somma a_i * conj(a_j)
    c01r += s.re[i] * s.re[j] + s.im[i] * s.im[j];
    c01i += s.im[i] * s.re[j] - s.re[i] * s.im[j];
  }
  return { x: 2 * c01r, y: -2 * c01i, z: p0 - p1 };
}

export function blochTutti(s) {
  const v = [];
  for (let q = 0; q < s.n; q++) v.push(bloch(s, q));
  return v;
}

export const lunghezza = (v) => Math.hypot(v.x, v.y, v.z);

/** Angoli in gradi: polare da +z (0..180), azimutale nel piano xy da +x (0..360). */
export function angoli(v) {
  const r = lunghezza(v);
  if (r < 1e-9) return { polare: NaN, azimut: NaN, r };
  const polare = (Math.acos(Math.max(-1, Math.min(1, v.z / r))) * 180) / Math.PI;
  let azimut = (Math.atan2(v.y, v.x) * 180) / Math.PI;
  if (azimut < 0) azimut += 360;
  if (Math.hypot(v.x, v.y) < 1e-9) azimut = NaN;
  return { polare, azimut, r };
}

// ---------------------------------------------------------------------------
// Riferimento: DFT unitaria diretta (per i test e per la guida)
// ---------------------------------------------------------------------------

export function dft(s) {
  const dim = s.re.length;
  const out = nuovoStato(s.n);
  const f = 1 / Math.sqrt(dim);
  for (let k = 0; k < dim; k++) {
    let re = 0, im = 0;
    for (let j = 0; j < dim; j++) {
      const ang = (2 * Math.PI * ((j * k) % dim)) / dim;
      const c = Math.cos(ang), sn = Math.sin(ang);
      re += s.re[j] * c - s.im[j] * sn;
      im += s.re[j] * sn + s.im[j] * c;
    }
    out.re[k] = re * f;
    out.im[k] = im * f;
  }
  return out;
}

/** Modulo dell'overlap |<a|b>|: 1 se gli stati coincidono a meno di una fase globale. */
export function sovrapposizione(a, b) {
  let re = 0, im = 0;
  for (let i = 0; i < a.re.length; i++) {
    re += a.re[i] * b.re[i] + a.im[i] * b.im[i];
    im += a.re[i] * b.im[i] - a.im[i] * b.re[i];
  }
  return Math.hypot(re, im);
}

export const ketBinario = (k, n) => k.toString(2).padStart(n, '0');
