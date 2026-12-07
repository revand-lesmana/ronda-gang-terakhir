import * as THREE from 'three';
import { ROUTE, SPURS, PLAZA, ROAD_HALF } from './map';

function rnd(a: number, b: number) { return a + Math.random() * (b - a); }

function canvas(w: number, h: number) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return { c, g: c.getContext('2d')! };
}

function addNoise(g: CanvasRenderingContext2D, w: number, h: number, amt: number) {
  const img = g.getImageData(0, 0, w, h);
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    const n = (Math.random() - 0.5) * amt;
    d[i] += n; d[i + 1] += n; d[i + 2] += n;
  }
  g.putImageData(img, 0, 0);
}

function tex(c: HTMLCanvasElement, repeat = true, srgb = true) {
  const t = new THREE.CanvasTexture(c);
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; }
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

// Ground: one big painted texture covering the whole neighbourhood.
export const GROUND = { minX: -48, maxX: 58, minZ: -28, maxZ: 78 };
export function groundTexture(upgrade = false): THREE.Texture {
  const S = 2048;
  const { c, g } = canvas(S, S);
  const W = GROUND.maxX - GROUND.minX, H = GROUND.maxZ - GROUND.minZ;
  const k = S / W;
  const X = (x: number) => (x - GROUND.minX) * k;
  const Z = (z: number) => (z - GROUND.minZ) * (S / H);
  // packed earth / weeds
  g.fillStyle = '#3a3527'; g.fillRect(0, 0, S, S);
  for (let i = 0; i < 9000; i++) {
    g.fillStyle = Math.random() < 0.5 ? `rgba(46,62,30,${rnd(0.2, 0.6)})` : `rgba(70,60,44,${rnd(0.2, 0.5)})`;
    const r = rnd(2, 14);
    g.beginPath(); g.arc(rnd(0, S), rnd(0, S), r, 0, 7); g.fill();
  }
  const strokePath = (pts: { x: number; z: number }[], width: number, style: string) => {
    g.strokeStyle = style; g.lineWidth = width * k; g.lineCap = 'round'; g.lineJoin = 'round';
    g.beginPath(); g.moveTo(X(pts[0].x), Z(pts[0].z));
    for (let i = 1; i < pts.length; i++) g.lineTo(X(pts[i].x), Z(pts[i].z));
    g.stroke();
  };
  const all: { x: number; z: number }[][] = [ROUTE, ...SPURS.map(s => [s[0], s[1]])];
  // gutters (selokan) and kerb
  for (const p of all) strokePath(p, ROAD_HALF * 2 + 1.3, '#5d5a52');
  for (const p of all) strokePath(p, ROAD_HALF * 2 + 0.7, '#121212');
  for (const p of all) strokePath(p, ROAD_HALF * 2 + 0.25, '#6a675e');
  // plaza concrete
  g.fillStyle = '#5c5a53';
  g.fillRect(X(PLAZA.minX - 0.6), Z(PLAZA.minZ - 0.6), (PLAZA.maxX - PLAZA.minX + 1.2) * k, (PLAZA.maxZ - PLAZA.minZ + 1.2) * k);
  // asphalt
  for (const p of all) strokePath(p, ROAD_HALF * 2, '#2e2d2b');
  g.fillStyle = '#4f4d47';
  g.fillRect(X(PLAZA.minX), Z(PLAZA.minZ), (PLAZA.maxX - PLAZA.minX) * k, (PLAZA.maxZ - PLAZA.minZ) * k);
  g.strokeStyle = 'rgba(0,0,0,0.35)'; g.lineWidth = 2;
  for (let x = PLAZA.minX; x <= PLAZA.maxX; x += 1) { g.beginPath(); g.moveTo(X(x), Z(PLAZA.minZ)); g.lineTo(X(x), Z(PLAZA.maxZ)); g.stroke(); }
  for (let z = PLAZA.minZ; z <= PLAZA.maxZ; z += 1) { g.beginPath(); g.moveTo(X(PLAZA.minX), Z(z)); g.lineTo(X(PLAZA.maxX), Z(z)); g.stroke(); }
  // patches & cracks on asphalt
  for (let i = 0; i < 600; i++) {
    const p = all[Math.floor(Math.random() * all.length)];
    const j = Math.floor(Math.random() * (p.length - 1));
    const t = Math.random();
    const x = p[j].x + (p[j + 1].x - p[j].x) * t + rnd(-1.6, 1.6);
    const z = p[j].z + (p[j + 1].z - p[j].z) * t + rnd(-1.6, 1.6);
    if (Math.random() < 0.3) {
      g.fillStyle = `rgba(${Math.random() < 0.5 ? '20,20,20' : '70,68,62'},${rnd(0.3, 0.6)})`;
      g.fillRect(X(x), Z(z), rnd(0.4, 1.6) * k, rnd(0.3, 1.2) * k);
    } else {
      g.strokeStyle = 'rgba(10,10,10,0.6)'; g.lineWidth = 1.5;
      g.beginPath(); let cx = X(x), cz = Z(z); g.moveTo(cx, cz);
      for (let s = 0; s < 6; s++) { cx += rnd(-8, 8); cz += rnd(-8, 8); g.lineTo(cx, cz); }
      g.stroke();
    }
  }
  // puddles
  for (let i = 0; i < 40; i++) {
    const p = ROUTE[Math.floor(Math.random() * (ROUTE.length - 1))];
    g.fillStyle = upgrade ? 'rgba(40,43,48,0.16)' : 'rgba(15,18,24,0.55)';
    g.beginPath(); g.ellipse(X(p.x + rnd(-6, 6)), Z(p.z + rnd(-6, 6)), rnd(6, 20), rnd(4, 12), rnd(0, 3), 0, 7); g.fill();
  }
  addNoise(g, S, S, 22);
  const t = tex(c, false);
  t.anisotropy = 16;
  return t;
}

export function plasterTexture(): THREE.Texture {
  const S = 512; const { c, g } = canvas(S, S);
  g.fillStyle = '#d8d8d8'; g.fillRect(0, 0, S, S);
  for (let i = 0; i < 1000; i++) {
    g.fillStyle = `rgba(${Math.random() < 0.5 ? '60,60,50' : '255,255,255'},${rnd(0.02, 0.08)})`;
    g.beginPath(); g.arc(rnd(0, S), rnd(0, S), rnd(5, 40), 0, 7); g.fill();
  }
  // grime streaks from the bottom
  const gr = g.createLinearGradient(0, S, 0, S * 0.6);
  gr.addColorStop(0, 'rgba(40,45,30,0.45)'); gr.addColorStop(1, 'rgba(40,45,30,0)');
  g.fillStyle = gr; g.fillRect(0, 0, S, S);
  for (let i = 0; i < 45; i++) {
    g.fillStyle = `rgba(50,50,40,${rnd(0.05, 0.15)})`;
    g.fillRect(rnd(0, S), 0, rnd(1, 4), rnd(20, S));
  }
  addNoise(g, S, S, 18);
  return tex(c);
}

export function brickTexture(): THREE.Texture {
  const S = 256; const { c, g } = canvas(S, S);
  g.fillStyle = '#9a9188'; g.fillRect(0, 0, S, S);
  const bh = 16, bw = 48;
  for (let y = 0; y < S; y += bh) {
    const off = (y / bh) % 2 ? bw / 2 : 0;
    for (let x = -bw; x < S + bw; x += bw) {
      const r = 120 + rnd(-20, 25), gg = 62 + rnd(-12, 12), b = 44 + rnd(-10, 10);
      g.fillStyle = `rgb(${r},${gg},${b})`;
      g.fillRect(x + off + 1, y + 1, bw - 3, bh - 3);
    }
  }
  addNoise(g, S, S, 26);
  return tex(c);
}

export function roofTexture(): THREE.Texture {
  const S = 256; const { c, g } = canvas(S, S);
  g.fillStyle = '#5a2c1c'; g.fillRect(0, 0, S, S);
  for (let y = 0; y < S; y += 32) {
    for (let x = 0; x < S; x += 32) {
      const gr = g.createLinearGradient(0, y, 0, y + 32);
      const l = rnd(0.8, 1.15);
      gr.addColorStop(0, `rgb(${150 * l},${70 * l},${46 * l})`);
      gr.addColorStop(0.85, `rgb(${105 * l},${48 * l},${32 * l})`);
      gr.addColorStop(1, 'rgb(30,15,10)');
      g.fillStyle = gr; g.fillRect(x + 1, y, 30, 32);
    }
  }
  for (let i = 0; i < 80; i++) { g.fillStyle = `rgba(20,25,10,${rnd(0.1, 0.35)})`; g.beginPath(); g.arc(rnd(0, S), rnd(0, S), rnd(3, 18), 0, 7); g.fill(); }
  addNoise(g, S, S, 20);
  return tex(c);
}

export function woodTexture(): THREE.Texture {
  const S = 256; const { c, g } = canvas(S, S);
  g.fillStyle = '#6b4a2e'; g.fillRect(0, 0, S, S);
  for (let i = 0; i < 120; i++) {
    g.strokeStyle = `rgba(${Math.random() < 0.5 ? '40,25,12' : '140,100,60'},${rnd(0.1, 0.4)})`;
    g.lineWidth = rnd(1, 3);
    const y = rnd(0, S);
    g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(S / 3, y + rnd(-6, 6), (2 * S) / 3, y + rnd(-6, 6), S, y); g.stroke();
  }
  addNoise(g, S, S, 16);
  return tex(c);
}

export function curtainTexture(color: string): THREE.Texture {
  const S = 128; const { c, g } = canvas(S, S);
  const gr = g.createRadialGradient(S / 2, S / 2, 5, S / 2, S / 2, S * 0.75);
  gr.addColorStop(0, color); gr.addColorStop(1, '#3a2010');
  g.fillStyle = gr; g.fillRect(0, 0, S, S);
  for (let x = 0; x < S; x += 8) { g.fillStyle = 'rgba(0,0,0,0.13)'; g.fillRect(x, 0, 3, S); }
  return tex(c, false);
}

export function silhouetteTexture(): THREE.Texture {
  const S = 256; const { c, g } = canvas(S, S);
  g.filter = 'blur(5px)';
  g.fillStyle = 'rgba(0,0,0,0.92)';
  // head
  g.beginPath(); g.ellipse(S / 2, 70, 26, 32, 0, 0, 7); g.fill();
  // neck + shoulders + torso
  g.beginPath();
  g.moveTo(S / 2 - 12, 95); g.lineTo(S / 2 + 12, 95);
  g.quadraticCurveTo(S / 2 + 70, 112, S / 2 + 78, 150);
  g.lineTo(S / 2 + 82, S); g.lineTo(S / 2 - 82, S); g.lineTo(S / 2 - 78, 150);
  g.quadraticCurveTo(S / 2 - 70, 112, S / 2 - 12, 95);
  g.fill();
  return tex(c, false);
}

export function glowTexture(): THREE.Texture {
  const S = 128; const { c, g } = canvas(S, S);
  const gr = g.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
  gr.addColorStop(0, 'rgba(255,255,255,1)');
  gr.addColorStop(0.25, 'rgba(255,255,255,0.35)');
  gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, S, S);
  return tex(c, false);
}

export function signTexture(lines: string[], bg: string, fg: string, w = 512, h = 128, font = 'bold 64px sans-serif'): THREE.Texture {
  const { c, g } = canvas(w, h);
  g.fillStyle = bg; g.fillRect(0, 0, w, h);
  g.strokeStyle = fg; g.lineWidth = 6; g.strokeRect(6, 6, w - 12, h - 12);
  g.fillStyle = fg; g.font = font; g.textAlign = 'center'; g.textBaseline = 'middle';
  lines.forEach((l, i) => g.fillText(l, w / 2, (h / (lines.length + 1)) * (i + 1)));
  addNoise(g, w, h, 30);
  return tex(c, false);
}

/** The RONDA MALAM chalk board with eight patrol marks. */
export function boardCanvas() {
  const { c, g } = canvas(512, 384);
  const t = tex(c, false);
  const draw = (marks: number) => {
    g.fillStyle = '#1f2a22'; g.fillRect(0, 0, 512, 384);
    g.fillStyle = 'rgba(255,255,255,0.04)';
    for (let i = 0; i < 40; i++) g.fillRect(rnd(0, 512), rnd(0, 384), rnd(20, 120), rnd(2, 8));
    g.strokeStyle = '#7a5532'; g.lineWidth = 18; g.strokeRect(9, 9, 494, 366);
    g.fillStyle = '#ece6d4'; g.font = 'bold 56px serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('RONDA MALAM', 256, 70);
    g.font = '24px serif'; g.fillStyle = 'rgba(236,230,212,0.7)';
    g.fillText('POS RONDA RT 05', 256, 118);
    for (let i = 0; i < 8; i++) {
      const col = i % 4, row = Math.floor(i / 4);
      const x = 96 + col * 106, y = 200 + row * 100;
      g.strokeStyle = 'rgba(236,230,212,0.35)'; g.lineWidth = 3;
      g.beginPath(); g.arc(x, y, 34, 0, 7); g.stroke();
      if (i < marks) {
        g.strokeStyle = '#f2ecd8'; g.lineWidth = 9; g.lineCap = 'round';
        g.beginPath(); g.moveTo(x - 20, y + 2); g.lineTo(x - 5, y + 20); g.lineTo(x + 24, y - 22); g.stroke();
      }
    }
    t.needsUpdate = true;
  };
  draw(0);
  return { texture: t, draw };
}
