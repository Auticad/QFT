// Scena 3D: una sfera di Bloch per qubit, vettore di stato, traiettoria e arco di controllo.
//
// Mappatura Bloch -> Three.js (conserva l'orientamento destrorso):
//   Bloch x -> Three z (verso l'osservatore), Bloch y -> Three x (destra), Bloch z -> Three y (alto).

import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { coloreQubit, pedice } from './circuit.js';

const SPAZIO = 3.3;
const R = 1;

const aThree = (v, k = 1) => new THREE.Vector3(v.y * k, v.z * k, v.x * k);

function sprite(testo, { colore = '#444', dim = 0.34, peso = 500, mono = false } = {}) {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 128;
  const g = c.getContext('2d');
  g.font = `${peso} 54px ${mono ? "'IBM Plex Mono'" : "'IBM Plex Sans'"}, Arial, sans-serif`;
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillStyle = colore;
  g.fillText(testo, 128, 66);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  const m = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
  const s = new THREE.Sprite(m);
  s.scale.set(dim * 2, dim, 1);
  s.renderOrder = 10;
  return s;
}

function cerchio(piano, colore, opacita) {
  const pts = [];
  for (let i = 0; i < 128; i++) {
    const a = (i / 128) * Math.PI * 2;
    const c = Math.cos(a) * R, s = Math.sin(a) * R;
    pts.push(piano === 'xz' ? new THREE.Vector3(c, 0, s) : piano === 'xy' ? new THREE.Vector3(c, s, 0) : new THREE.Vector3(0, c, s));
  }
  const geo = new THREE.BufferGeometry().setFromPoints(pts);
  return new THREE.LineLoop(geo, new THREE.LineBasicMaterial({ color: colore, transparent: true, opacity: opacita }));
}

function linea(a, b, colore, opacita) {
  const geo = new THREE.BufferGeometry().setFromPoints([a, b]);
  return new THREE.Line(geo, new THREE.LineBasicMaterial({ color: colore, transparent: true, opacity: opacita }));
}

class SferaBloch {
  constructor(q, x) {
    this.q = q;
    const col = new THREE.Color(coloreQubit(q));
    this.colore = col;
    this.gruppo = new THREE.Group();
    this.gruppo.position.set(x, 0, 0);

    // Guscio trasparente (cliccabile)
    this.guscio = new THREE.Mesh(
      new THREE.SphereGeometry(R, 48, 32),
      new THREE.MeshStandardMaterial({
        color: 0xdfe6fb, transparent: true, opacity: 0.16, roughness: 0.35, metalness: 0, depthWrite: false,
      }),
    );
    this.guscio.userData.q = q;
    this.gruppo.add(this.guscio);

    // Cerchi di riferimento
    this.gruppo.add(cerchio('xz', '#8a93a8', 0.75)); // equatore (piano xy di Bloch)
    this.gruppo.add(cerchio('xy', '#b4bbca', 0.45));
    this.gruppo.add(cerchio('yz', '#b4bbca', 0.45));

    // Assi
    const L = 1.22;
    this.gruppo.add(linea(new THREE.Vector3(0, -L, 0), new THREE.Vector3(0, L, 0), '#6d7587', 0.8));
    this.gruppo.add(linea(new THREE.Vector3(-L, 0, 0), new THREE.Vector3(L, 0, 0), '#9aa1b1', 0.6));
    this.gruppo.add(linea(new THREE.Vector3(0, 0, -L), new THREE.Vector3(0, 0, L), '#9aa1b1', 0.6));

    // Etichette degli stati notevoli
    const et = (t, p, dim = 0.26) => { const s = sprite(t, { colore: '#4a5163', dim }); s.position.copy(p); this.gruppo.add(s); };
    et('|0⟩', new THREE.Vector3(0, 1.42, 0));
    et('|1⟩', new THREE.Vector3(0, -1.42, 0));
    et('|+⟩', new THREE.Vector3(0, 0, 1.45));      // Bloch +x
    et('|−⟩', new THREE.Vector3(0, 0, -1.45));
    et('|+i⟩', new THREE.Vector3(1.36, 0, 0), 0.22);      // Bloch +y
    et('|−i⟩', new THREE.Vector3(-1.36, 0, 0), 0.22);

    // Anello e nome sotto la sfera
    this.anello = new THREE.Mesh(
      new THREE.RingGeometry(0.8, 0.88, 72),
      new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.22, side: THREE.DoubleSide, depthWrite: false }),
    );
    this.anello.rotation.x = -Math.PI / 2;
    this.anello.position.y = -1.8;
    this.gruppo.add(this.anello);
    this.nome = sprite(`q${pedice(q)}`, { colore: coloreQubit(q), dim: 0.3, peso: 600 });
    this.nome.position.set(0, -1.8, 0);
    this.gruppo.add(this.nome);

    // Freccia dello stato
    this.freccia = new THREE.Group();
    const mat = new THREE.MeshStandardMaterial({ color: col, roughness: 0.4, metalness: 0.05 });
    this.asta = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 1, 14), mat);
    this.punta = new THREE.Mesh(new THREE.ConeGeometry(0.085, 0.22, 20), mat);
    this.freccia.add(this.asta, this.punta);
    this.gruppo.add(this.freccia);
    this.centro = new THREE.Mesh(new THREE.SphereGeometry(0.05, 12, 8), mat);
    this.gruppo.add(this.centro);

    // Direzione sulla superficie (utile quando il vettore è più corto di 1)
    this.dirLinea = linea(new THREE.Vector3(), new THREE.Vector3(0, 1, 0), coloreQubit(q), 0.35);
    this.dirPos = this.dirLinea.geometry.getAttribute('position');
    this.gruppo.add(this.dirLinea);
    this.dirPunto = new THREE.Mesh(new THREE.SphereGeometry(0.035, 10, 8), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.5 }));
    this.gruppo.add(this.dirPunto);

    // Traiettoria (tutta, tenue; e la parte già percorsa, piena)
    this.matTraccia = new THREE.LineBasicMaterial({ color: col, transparent: true, opacity: 0.22 });
    this.matPercorso = new THREE.LineBasicMaterial({ color: col, transparent: true, opacity: 0.95 });
    this.traccia = new THREE.Line(new THREE.BufferGeometry(), this.matTraccia);
    this.percorso = new THREE.Line(new THREE.BufferGeometry(), this.matPercorso);
    this.traccia.frustumCulled = false;
    this.percorso.frustumCulled = false;
    this.gruppo.add(this.traccia, this.percorso);
  }

  imposta(traiettoria) {
    const pos = new Float32Array(traiettoria.length * 3);
    traiettoria.forEach((v, i) => { pos[3 * i] = v.y; pos[3 * i + 1] = v.z; pos[3 * i + 2] = v.x; });
    for (const l of [this.traccia, this.percorso]) {
      l.geometry.dispose();
      l.geometry = new THREE.BufferGeometry();
      l.geometry.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    }
    this.nPunti = traiettoria.length;
  }

  aggiorna(v, indiceTraccia, ruolo, ispezionato) {
    const L = Math.hypot(v.x, v.y, v.z);
    const dir = L > 1e-6 ? aThree(v, 1 / L) : new THREE.Vector3(0, 1, 0);
    const mostra = L > 0.04;
    this.freccia.visible = mostra;
    this.dirLinea.visible = this.dirPunto.visible = mostra && L < 0.985;
    this.centro.visible = !mostra;
    if (mostra) {
      const testa = Math.min(0.22, L * 0.45);
      const corpo = Math.max(L - testa, 0.01);
      this.asta.scale.y = corpo;
      this.asta.position.y = corpo / 2;
      this.punta.scale.setScalar(testa / 0.22);
      this.punta.position.y = corpo + testa / 2;
      this.freccia.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
      this.dirPos.setXYZ(0, dir.x * L, dir.y * L, dir.z * L);
      this.dirPos.setXYZ(1, dir.x, dir.y, dir.z);
      this.dirPos.needsUpdate = true;
      this.dirPunto.position.copy(dir);
    }
    this.percorso.geometry.setDrawRange(0, Math.max(1, Math.min(this.nPunti, indiceTraccia + 1)));
    this.anello.material.opacity = ruolo ? 0.95 : ispezionato ? 0.6 : 0.22;
    this.anello.scale.setScalar(ruolo ? 1.06 : 1);
  }
}

export class Scena {
  constructor(contenitore, { alSelezionare } = {}) {
    this.contenitore = contenitore;
    this.alSelezionare = alSelezionare ?? (() => {});
    this.sfere = [];
    this.n = 0;

    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: false });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setClearColor(0xffffff, 0);
    contenitore.prepend(this.renderer.domElement);
    this.renderer.domElement.setAttribute('aria-label', 'Sfere di Bloch tridimensionali: trascina per ruotare, rotella per ingrandire');

    this.scena = new THREE.Scene();
    this.scena.add(new THREE.AmbientLight(0xffffff, 1.5));
    const d1 = new THREE.DirectionalLight(0xffffff, 2.2);
    d1.position.set(3, 6, 5);
    this.scena.add(d1);

    this.camera = new THREE.PerspectiveCamera(34, 1, 0.1, 100);
    this.controlli = new OrbitControls(this.camera, this.renderer.domElement);
    this.controlli.enableDamping = true;
    this.controlli.dampingFactor = 0.08;
    this.controlli.enablePan = false;
    this.controlli.minPolarAngle = 0.15;
    this.controlli.maxPolarAngle = Math.PI - 0.15;

    this.arcoPos = new THREE.BufferAttribute(new Float32Array(3 * 2 * 48 * 3), 3);
    const geoArco = new THREE.BufferGeometry();
    geoArco.setAttribute('position', this.arcoPos);
    this.arco = new THREE.LineSegments(
      geoArco,
      new THREE.LineBasicMaterial({ color: '#2b2f3a', transparent: true, opacity: 0.85 }),
    );
    this.arco.visible = false;
    this.arco.frustumCulled = false;
    this.scena.add(this.arco);

    // Selezione per clic (non per trascinamento)
    const el = this.renderer.domElement;
    let giu = null;
    el.addEventListener('pointerdown', (e) => { giu = { x: e.clientX, y: e.clientY }; });
    el.addEventListener('pointerup', (e) => {
      if (!giu || Math.hypot(e.clientX - giu.x, e.clientY - giu.y) > 4) { giu = null; return; }
      giu = null;
      const r = el.getBoundingClientRect();
      const nd = new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
      const rc = new THREE.Raycaster();
      rc.setFromCamera(nd, this.camera);
      const hit = rc.intersectObjects(this.sfere.map((s) => s.guscio), false)[0];
      if (hit) this.alSelezionare(hit.object.userData.q);
    });

    this.ro = new ResizeObserver(() => this.ridimensiona());
    this.ro.observe(contenitore);
    this.ridimensiona();
    this.ciclo = this.ciclo.bind(this);
    requestAnimationFrame(this.ciclo);
  }

  /** Ricrea le sfere per n qubit con le traiettorie precalcolate (array [q][i] di vettori di Bloch). */
  imposta(n, traiettorie) {
    const nuovoN = n !== this.n;
    if (nuovoN) {
      for (const s of this.sfere) this.scena.remove(s.gruppo);
      this.sfere = [];
      for (let q = 0; q < n; q++) {
        const s = new SferaBloch(q, (q - (n - 1) / 2) * SPAZIO);
        this.scena.add(s.gruppo);
        this.sfere.push(s);
      }
      this.n = n;
      this.reimpostaVista();
    }
    this.sfere.forEach((s, q) => s.imposta(traiettorie[q]));
  }

  reimpostaVista() {
    const n = this.n || 3;
    const mezza = ((n - 1) * SPAZIO + 3.0) / 2;
    const a = Math.max(this.camera.aspect, 0.3);
    const tanV = Math.tan((this.camera.fov * Math.PI) / 360);
    const dist = Math.max(mezza / (tanV * a) * 1.02, 5.6 / tanV / 2.4, 6.5);
    this.camera.position.set(0, dist * 0.22, dist * 0.97);
    this.controlli.target.set(0, 0.2, 0);
    this.controlli.minDistance = 3.5;
    this.controlli.maxDistance = dist * 2;
    this.controlli.update();
  }

  /**
   * @param {Array} vettori Bloch per qubit
   * @param {number} indiceTraccia indice del campione della traiettoria raggiunto
   * @param {object|null} porta porta attiva (per arco ed evidenziazione)
   * @param {number} ispezionato qubit selezionato
   * @param {number} intensitaPorta 0..1 (1 mentre la porta è in corso)
   */
  mostra(vettori, indiceTraccia, porta, ispezionato) {
    const coinvolti = new Set();
    if (porta) {
      if (porta.tipo === 'H') coinvolti.add(porta.bersaglio);
      else if (porta.tipo === 'CR') { coinvolti.add(porta.bersaglio); coinvolti.add(porta.controllo); }
      else porta.coppie.forEach(([a, b]) => { coinvolti.add(a); coinvolti.add(b); });
    }
    this.sfere.forEach((s, q) => s.aggiorna(vettori[q], indiceTraccia, coinvolti.has(q), q === ispezionato));

    // Arco sopra le sfere per CR (e per ogni coppia di SWAP)
    const archi = [];
    if (porta && porta.tipo === 'CR') archi.push([porta.controllo, porta.bersaglio]);
    if (porta && porta.tipo === 'SWAP') archi.push(...porta.coppie);
    if (archi.length) {
      const pts = [];
      archi.forEach(([a, b], i) => {
        const xa = this.sfere[a].gruppo.position.x, xb = this.sfere[b].gruppo.position.x;
        const h = 2 * (0.3 + 0.28 * i + Math.abs(xa - xb) * 0.05);
        const c = new THREE.QuadraticBezierCurve3(
          new THREE.Vector3(xa, 1.55, 0), new THREE.Vector3((xa + xb) / 2, 1.55 + h, 0), new THREE.Vector3(xb, 1.55, 0),
        );
        const p = c.getPoints(48);
        for (let k = 0; k < p.length - 1; k++) pts.push(p[k], p[k + 1]);
      });
      const cap = this.arcoPos.count;
      const m = Math.min(pts.length, cap);
      for (let i = 0; i < m; i++) this.arcoPos.setXYZ(i, pts[i].x, pts[i].y, pts[i].z);
      this.arcoPos.needsUpdate = true;
      this.arco.geometry.setDrawRange(0, m);
      this.arco.visible = true;
    } else {
      this.arco.visible = false;
    }
  }

  ridimensiona() {
    const w = this.contenitore.clientWidth || 800;
    const h = this.contenitore.clientHeight || 440;
    this.renderer.setSize(w, h, false);
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  ciclo() {
    this.controlli.update();
    this.renderer.render(this.scena, this.camera);
    requestAnimationFrame(this.ciclo);
  }
}
