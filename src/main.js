import '@fontsource/ibm-plex-sans/latin-400.css';
import '@fontsource/ibm-plex-sans/latin-500.css';
import '@fontsource/ibm-plex-sans/latin-600.css';
import '@fontsource/ibm-plex-sans/latin-700.css';
import '@fontsource/ibm-plex-mono/latin-400.css';
import '@fontsource/ibm-plex-mono/latin-600.css';
import './style.css';

import {
  N_MIN, N_MAX, statoBase, statoPeriodico, costruisciPorte, statiPerPasso, statoAlProgresso,
  dolce, blochTutti, angoli, lunghezza, probabilita, ketBinario,
} from './qft.js';
import { circuitoSVG, coloreQubit, pedice } from './circuit.js';
import { Scena } from './scene.js';

const $ = (s) => document.querySelector(s);
const CAMPIONI = 36; // campioni di traiettoria per porta

const S = {
  n: 3, modo: 'base', k: 5, preset: '4', r: 4, x0: 0,
  p: 0, target: null, playing: false, vel: 0.8, ispezionato: 0, pausaFine: 0,
};

const PRESET = [
  { id: '4', r: 4, testo: 'Shor N = 15, a = 7 (r = 4)' },
  { id: '6', r: 6, testo: 'Shor N = 21, a = 2 (r = 6)' },
  { id: '3', r: 3, testo: 'Shor N = 7, a = 2 (r = 3)' },
  { id: 'x', r: null, testo: 'Periodico con r a scelta' },
];

let porte = [], stati = [], K = 0, traiettorie = [], purezzaIniziale = [];
let scena = null;
let chiaveCircuito = '';

const fmtGradi = (g) => (Number.isNaN(g) ? '—' : `${Math.round(g) % 360}°`);
const fmtNum = (x, d = 2) => x.toLocaleString('it-IT', { minimumFractionDigits: d, maximumFractionDigits: d });

// ---------------------------------------------------------------------------
// Calcolo
// ---------------------------------------------------------------------------

function statoIniziale() {
  const Q = 1 << S.n;
  if (S.modo === 'base') return statoBase(S.n, Math.min(S.k, Q - 1));
  const r = Math.max(2, Math.min(S.r, Q - 1));
  return statoPeriodico(S.n, r, Math.min(S.x0, r - 1));
}

function ricalcola() {
  const Q = 1 << S.n;
  S.k = Math.min(S.k, Q - 1);
  S.r = Math.max(2, Math.min(S.r, Q - 1));
  S.x0 = Math.max(0, Math.min(S.x0, S.r - 1));
  const ini = statoIniziale();
  porte = costruisciPorte(S.n);
  K = porte.length;
  stati = statiPerPasso(ini, porte);
  purezzaIniziale = blochTutti(ini).map(lunghezza);

  // Traiettorie di Bloch di ogni qubit lungo tutto il circuito
  traiettorie = Array.from({ length: S.n }, () => []);
  const push = (st) => blochTutti(st).forEach((v, q) => traiettorie[q].push(v));
  push(stati[0]);
  for (let g = 0; g < K; g++) {
    for (let s = 1; s <= CAMPIONI; s++) push(statoAlProgresso(stati, porte, g + s / CAMPIONI, dolce));
  }
  if (scena) scena.imposta(S.n, traiettorie);

  $('#slider').max = String(K);
  S.p = Math.min(S.p, K);
  S.target = null;
  chiaveCircuito = '';
  costruisciInterfaccia();
}

// ---------------------------------------------------------------------------
// Interfaccia statica (si ricostruisce quando cambiano n o lo stato)
// ---------------------------------------------------------------------------

function costruisciInterfaccia() {
  // Numero di qubit
  const segN = $('#seg-n');
  segN.innerHTML = '';
  for (let n = N_MIN; n <= N_MAX; n++) {
    const b = document.createElement('button');
    b.type = 'button'; b.textContent = String(n);
    b.setAttribute('aria-pressed', String(n === S.n));
    b.addEventListener('click', () => { if (n !== S.n) { S.n = n; S.ispezionato = Math.min(S.ispezionato, n - 1); S.p = 0; ricalcola(); } });
    segN.appendChild(b);
  }

  // Qubit ispezionato e legenda
  const segQ = $('#seg-q'), leg = $('#legenda');
  segQ.innerHTML = ''; leg.innerHTML = '';
  for (let q = 0; q < S.n; q++) {
    const nome = `q${pedice(q)}` + (q === 0 ? ' (MSB)' : q === S.n - 1 ? ' (LSB)' : '');
    const b = document.createElement('button');
    b.type = 'button'; b.textContent = nome;
    b.setAttribute('aria-pressed', String(q === S.ispezionato));
    b.addEventListener('click', () => seleziona(q));
    segQ.appendChild(b);

    const sp = document.createElement('span');
    sp.dataset.q = q;
    sp.innerHTML = `<i style="background:${coloreQubit(q)}"></i>Qubit q${pedice(q)}`;
    sp.addEventListener('click', () => seleziona(q));
    leg.appendChild(sp);
  }
  segnaSelezione();

  // Menu dello stato iniziale
  const sel = $('#stato');
  const Q = 1 << S.n;
  sel.innerHTML = '';
  const g1 = document.createElement('optgroup'); g1.label = 'Stati di base';
  for (let k = 0; k < Q; k++) {
    const o = document.createElement('option');
    o.value = `b:${k}`; o.textContent = `|${ketBinario(k, S.n)}⟩  (${k})`;
    g1.appendChild(o);
  }
  const g2 = document.createElement('optgroup'); g2.label = 'Stato periodico (Shor)';
  for (const pr of PRESET) {
    if (pr.r !== null && pr.r >= Q) continue;
    const o = document.createElement('option');
    o.value = `s:${pr.id}`; o.textContent = pr.testo;
    g2.appendChild(o);
  }
  sel.append(g1, g2);
  sel.value = S.modo === 'base' ? `b:${S.k}` : `s:${S.preset}`;

  const par = $('#param-shor');
  par.hidden = S.modo !== 'shor';
  $('#in-r').max = String(Q - 1);
  $('#in-r').value = String(S.r);
  $('#in-x0').max = String(S.r - 1);
  $('#in-x0').value = String(S.x0);

  aggiornaNote();
}

function segnaSelezione() {
  [...$('#seg-q').children].forEach((b, q) => b.setAttribute('aria-pressed', String(q === S.ispezionato)));
  [...$('#legenda').children].forEach((s, q) => s.classList.toggle('sel', q === S.ispezionato));
}

function seleziona(q) {
  S.ispezionato = q;
  segnaSelezione();
}

function aggiornaNote() {
  const Q = 1 << S.n;
  const nota = $('#nota-stato');
  const picchi = $('#nota-picchi');
  if (S.modo === 'base') {
    const fasi = Array.from({ length: S.n }, (_, i) => {
      const l = i + 1;
      return `q${pedice(i)} a ${fmtGradi(((360 * S.k) / (1 << l)) % 360)}`;
    }).join(', ');
    nota.textContent = `Atteso al passo finale: tutti i qubit sull'equatore, con fase 2π·j/2^l (j = ${S.k}): ${fasi}.`;
    picchi.textContent = `Su uno stato di base la QFT restituisce probabilità tutte uguali a 1/${Q}: l'informazione sta nelle fasi (i colori), non nelle altezze.`;
  } else {
    const prodotto = Math.min(...purezzaIniziale) > 0.999;
    nota.textContent = prodotto
      ? `Lo stato periodico (r = ${S.r}, x₀ = ${S.x0}) è un prodotto di qubit: r divide Q = ${Q}, quindi tutte le sfere hanno vettore di lunghezza 1 lungo l'intero circuito.`
      : `Lo stato periodico (r = ${S.r}, x₀ = ${S.x0}) è entangled: r non divide Q = ${Q}, quindi i vettori di Bloch ridotti sono più corti di 1 (filo sottile = direzione sulla superficie).`;
    const q = Q / S.r;
    picchi.textContent = Number.isInteger(q)
      ? `Picchi attesi dopo la QFT a k = m·Q/r = m·${q}, ciascuno con probabilità 1/${S.r}: sono i multipli di Q/r della guida su Shor.`
      : `Q/r = ${fmtNum(Q / S.r, 2)} non è intero: i picchi si allargano attorno ai multipli di Q/r (come nella sezione 4.7 della guida su Shor, con Q = 2^${S.n} troppo piccolo per N reali).`;
  }
}

// ---------------------------------------------------------------------------
// Aggiornamento per fotogramma
// ---------------------------------------------------------------------------

function portaAttiva() {
  if (S.p <= 1e-9) return -1;
  return Math.min(K - 1, Math.ceil(S.p - 1e-9) - 1);
}

function aggiorna(dt) {
  if (S.target !== null) {
    const d = S.target - S.p;
    const passo = Math.sign(d) * Math.min(Math.abs(d), 2.8 * dt);
    S.p += passo;
    if (Math.abs(S.target - S.p) < 1e-6) { S.p = S.target; S.target = null; }
  } else if (S.playing) {
    if (S.p >= K) {
      S.pausaFine += dt;
      if (S.pausaFine > 1.5) { S.p = 0; S.pausaFine = 0; }
    } else {
      S.p = Math.min(K, S.p + dt * S.vel);
    }
  }

  const st = statoAlProgresso(stati, porte, S.p, dolce);
  const vett = blochTutti(st);
  const g = portaAttiva();
  const porta = g >= 0 ? porte[g] : null;
  if (scena) scena.mostra(vett, Math.round(S.p * CAMPIONI), porta, S.ispezionato);

  // Badge
  let testo = 'Stato iniziale';
  if (porta) {
    if (porta.tipo === 'H') testo = `H su q${pedice(porta.bersaglio)}`;
    else if (porta.tipo === 'CR') testo = `CR${pedice(porta.k)} (q${pedice(porta.controllo)}→q${pedice(porta.bersaglio)}) · fase ${fmtGradi(porta.faseGradi)}`;
    else testo = 'SWAP finali · inversione dei bit';
  }
  if ($('#badge').textContent !== testo) $('#badge').textContent = testo;

  // Statistiche del qubit ispezionato
  const a = angoli(vett[S.ispezionato]);
  const passoInt = Math.round(S.p);
  $('#st-passo').textContent = `${passoInt} / ${K}`;
  $('#st-fase').textContent = fmtGradi(a.azimut);
  $('#st-polare').textContent = fmtGradi(a.polare);
  const pur = $('#st-purezza');
  pur.textContent = fmtNum(a.r, 2);
  pur.title = a.r < 0.995 ? 'Vettore ridotto: il qubit è entangled con gli altri' : 'Stato puro';

  // Slider
  $('#slider').value = String(S.p);
  $('#slider-out').textContent = `${passoInt} / ${K}`;

  // Pulsante di riproduzione
  const bp = $('#b-play');
  const et = S.playing ? 'Pausa' : 'Riproduci';
  if (bp.textContent !== et) bp.textContent = et;

  // Circuito
  const fatte = Math.ceil(S.p - 1e-9);
  const chiave = `${S.n}|${g}|${Math.max(0, fatte)}`;
  if (chiave !== chiaveCircuito) {
    chiaveCircuito = chiave;
    $('#circuito').innerHTML = circuitoSVG(S.n, { attiva: g, fatte: Math.max(0, fatte), interattivo: true });
  }

  disegnaIstogramma(st);
}

// ---------------------------------------------------------------------------
// Istogramma
// ---------------------------------------------------------------------------

let ultimoStato = null;
const SCALE_Y = [0.05, 0.1, 0.2, 0.25, 0.5, 1];

function disegnaIstogramma(st) {
  ultimoStato = st;
  const cv = $('#istogramma');
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const w = cv.clientWidth, h = 200;
  if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) {
    cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
  }
  const g = cv.getContext('2d');
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.clearRect(0, 0, w, h);
  const Q = 1 << S.n;
  const p = probabilita(st);
  const pmax = Math.max(...p);
  const ymax = SCALE_Y.find((y) => y >= pmax * 1.04) ?? 1;
  const ml = 46, mr = 8, mt = 10, mb = 46;
  const W = w - ml - mr, H = h - mt - mb;

  g.font = "12px 'IBM Plex Sans', Arial, sans-serif";
  g.fillStyle = '#5f6572'; g.strokeStyle = '#e4e1d6'; g.lineWidth = 1;
  g.textAlign = 'right'; g.textBaseline = 'middle';
  for (const f of [0, 0.5, 1]) {
    const y = mt + H * (1 - f);
    g.beginPath(); g.moveTo(ml, y + 0.5); g.lineTo(w - mr, y + 0.5); g.stroke();
    g.fillText(`${fmtNum(ymax * f * 100, ymax * f * 100 % 1 ? 1 : 0)}%`, ml - 6, y);
  }
  const bw = W / Q;
  for (let k = 0; k < Q; k++) {
    const hh = H * (p[k] / ymax);
    if (p[k] > 1e-9) {
      const fase = (Math.atan2(st.im[k], st.re[k]) * 180) / Math.PI;
      g.fillStyle = `hsl(${(fase + 360) % 360} 62% 50%)`;
      g.fillRect(ml + k * bw + bw * 0.11, mt + H - hh, bw * 0.78, Math.max(hh, 1));
    }
  }
  g.fillStyle = '#5f6572'; g.textAlign = 'center'; g.textBaseline = 'top';
  const passo = bw >= 24 ? 1 : bw >= 12 ? 2 : 4;
  for (let k = 0; k < Q; k += passo) g.fillText(String(k), ml + k * bw + bw / 2, mt + H + 6);
  g.textAlign = 'left';
  g.fillText('k (valore misurato)', ml, mt + H + 26);
  // legenda di fase
  const gx = w - mr - 130, gy = mt + H + 27;
  const gr = g.createLinearGradient(gx, 0, gx + 120, 0);
  for (let i = 0; i <= 6; i++) gr.addColorStop(i / 6, `hsl(${i * 60} 62% 50%)`);
  g.fillStyle = gr; g.fillRect(gx, gy, 120, 7);
  g.fillStyle = '#5f6572'; g.textAlign = 'right';
  g.textBaseline = 'middle';
  g.fillText('fase 0°→360°', gx - 8, gy + 3.5);
}

function letturaIstogramma(e) {
  if (!ultimoStato) return;
  const cv = $('#istogramma');
  const r = cv.getBoundingClientRect();
  const Q = 1 << S.n;
  const ml = 46, mr = 8;
  const k = Math.floor(((e.clientX - r.left - ml) / (r.width - ml - mr)) * Q);
  const out = $('#lettura');
  if (k < 0 || k >= Q) { out.textContent = 'Passa il mouse su una barra.'; return; }
  const re = ultimoStato.re[k], im = ultimoStato.im[k];
  const pr = re * re + im * im;
  let fase = (Math.atan2(im, re) * 180) / Math.PI; if (fase < 0) fase += 360;
  out.textContent = `|${ketBinario(k, S.n)}⟩ (k = ${k})  ·  P = ${fmtNum(pr * 100, 2)}%  ·  fase = ${pr > 1e-9 ? fmtGradi(fase) : '—'}`;
}

// ---------------------------------------------------------------------------
// Eventi
// ---------------------------------------------------------------------------

function collega() {
  $('#slider').addEventListener('input', (e) => {
    S.p = parseFloat(e.target.value); S.playing = false; S.target = null;
  });

  $('#b-play').addEventListener('click', () => {
    if (S.playing) { S.playing = false; return; }
    if (S.p >= K) S.p = 0;
    S.target = null; S.playing = true; S.pausaFine = 0;
  });
  $('#b-inizio').addEventListener('click', () => { S.playing = false; S.target = 0; });
  $('#b-fine').addEventListener('click', () => { S.playing = false; S.target = K; });
  $('#b-indietro').addEventListener('click', () => {
    S.playing = false;
    const intero = Math.abs(S.p - Math.round(S.p)) < 1e-6;
    S.target = Math.max(0, intero ? Math.round(S.p) - 1 : Math.floor(S.p));
  });
  $('#b-avanti').addEventListener('click', () => {
    S.playing = false;
    S.target = Math.min(K, Math.floor(S.p + 1e-6) + 1);
  });
  $('#velocita').addEventListener('change', (e) => { S.vel = parseFloat(e.target.value); });
  $('#reset-vista').addEventListener('click', () => scena && scena.reimpostaVista());

  $('#stato').addEventListener('change', (e) => {
    const [tipo, v] = e.target.value.split(':');
    if (tipo === 'b') { S.modo = 'base'; S.k = parseInt(v, 10); }
    else {
      S.modo = 'shor'; S.preset = v;
      const pr = PRESET.find((x) => x.id === v);
      if (pr && pr.r) { S.r = pr.r; S.x0 = Math.min(S.x0, pr.r - 1); }
    }
    ricalcola();
  });
  $('#in-r').addEventListener('change', (e) => {
    const v = parseInt(e.target.value, 10);
    if (Number.isFinite(v)) { S.r = v; S.preset = 'x'; ricalcola(); }
  });
  $('#in-x0').addEventListener('change', (e) => {
    const v = parseInt(e.target.value, 10);
    if (Number.isFinite(v)) { S.x0 = v; ricalcola(); }
  });

  $('#circuito').addEventListener('click', (e) => {
    const gEl = e.target.closest('[data-g]');
    if (!gEl) return;
    S.playing = false;
    S.target = parseInt(gEl.dataset.g, 10) + 1;
  });

  const cv = $('#istogramma');
  cv.addEventListener('mousemove', letturaIstogramma);
  cv.addEventListener('mouseleave', () => { $('#lettura').textContent = 'Passa il mouse su una barra.'; });
}

// ---------------------------------------------------------------------------
// Avvio
// ---------------------------------------------------------------------------

async function avvia() {
  try {
    await Promise.race([
      Promise.all([
        document.fonts.load('500 20px "IBM Plex Sans"'),
        document.fonts.load('600 20px "IBM Plex Sans"'),
      ]),
      new Promise((r) => setTimeout(r, 1500)),
    ]);
  } catch { /* si prosegue con i font di sistema */ }

  try {
    scena = new Scena($('#vista'), { alSelezionare: seleziona });
  } catch (err) {
    console.error(err);
    $('#avviso-webgl').hidden = false;
  }
  collega();
  ricalcola();

  let t0 = performance.now();
  const ciclo = (t) => {
    const dt = Math.min((t - t0) / 1000, 0.1);
    t0 = t;
    aggiorna(dt);
    requestAnimationFrame(ciclo);
  };
  requestAnimationFrame(ciclo);
  window.addEventListener('resize', () => scena && scena.ridimensiona());
  window.__qft = S; // utile per il debug e per i test automatici
}

avvia();
