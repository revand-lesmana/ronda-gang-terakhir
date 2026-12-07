import { ROUTE_LEN, projectRoute, pointAt, regionOf, Region } from './map';
import { Anomalies, AnomalyId, ANOMALY_IDS } from './anomalies';
import { Player } from './player';

const N_CP = 10;
const CP_S = Array.from({ length: N_CP }, (_, k) => 10 + (k * (ROUTE_LEN - 20)) / (N_CP - 1));
const W = window as any;
let tesana: any = W.Tesana;
W.__TESANA_READY__?.then?.((c: any) => { tesana = c; });

export class Game {
  state: 'post' | 'patrol' | 'locked' | 'ending' = 'post';
  progress = 0;
  anomaly: AnomalyId | null = null;
  nextCp = 0;
  leftViaA = false;
  lastExit: 'A' | 'B' | null = null;
  region: Region = 'plaza';
  lastS = 0;
  lookBack = 0;
  lastAnomaly: AnomalyId | null = null;
  decisions: { dir: string; correct: boolean; anomaly: AnomalyId | null }[] = [];
  onBoard: (n: number) => void = () => {};
  onEnding: () => void = () => {};
  onHint: (t: string) => void = () => {};
  onWrong: () => void = () => {};
  private lockT = 0;

  constructor(private player: Player, private anomalies: Anomalies) {}

  prepareRound() {
    let id: AnomalyId | null = null;
    if (Math.random() >= 0.4) {
      const pool = ANOMALY_IDS.filter((a) => a !== this.lastAnomaly);
      id = pool[Math.floor(Math.random() * pool.length)];
      this.lastAnomaly = id;
    }
    this.anomaly = id;
    this.anomalies.activate(id);
    this.nextCp = 0; this.lookBack = 0;
    this.leftViaA = this.region === 'route' && this.lastExit === 'A' && this.lastS < CP_S[0];
    this.state = 'post';
  }

  restart() {
    this.progress = 0; this.onBoard(0); this.lastAnomaly = null; this.decisions = [];
    this.region = 'plaza'; this.lastExit = null; this.lastS = 0;
    this.prepareRound();
  }

  private decide(dir: 'forward' | 'back') {
    const correct = (this.anomaly === null) === (dir === 'forward');
    this.decisions.push({ dir, correct, anomaly: this.anomaly });
    const levelId = 'patrol-' + (this.progress + 1);
    if (correct) { this.progress++; tesana?.gameplay.levelComplete({ levelId }); }
    else {
      this.progress = 0; tesana?.gameplay.death({ levelId, x: this.player.pos.x, y: this.player.pos.z });
      this.onWrong(); // same eerie beat for a false alarm and a missed ghost: never says which
    }
    this.onBoard(this.progress);
    this.anomalies.reset();
    this.anomaly = null;
    this.state = 'locked'; this.lockT = 1.2;
  }

  update(dt: number) {
    const p = this.player.pos;
    const reg = regionOf(p.x, p.z);
    const pr = projectRoute(p.x, p.z);
    const prev = this.region;
    if (this.state === 'locked') {
      this.lockT -= dt;
      if (this.lockT <= 0) {
        if (this.progress >= 8) { this.state = 'ending'; this.anomalies.reset(); this.onEnding(); }
        else this.prepareRound();
      }
    }
    if (prev !== reg) {
      if (prev === 'plaza' && reg === 'route') {
        this.lastExit = pr.s < ROUTE_LEN / 2 ? 'A' : 'B';
        if (this.state === 'post') {
          if (this.lastExit === 'A') this.leftViaA = true;
          else this.onHint('Ronda dimulai lewat Gang Mawar.');
        }
      } else if (prev === 'route' && reg === 'plaza') {
        const via = this.lastS < ROUTE_LEN / 2 ? 'A' : 'B';
        if (this.state === 'patrol') {
          if (via === 'A') this.decide('back');
          else if (this.nextCp >= N_CP) this.decide('forward');
        } else if (this.state === 'post' && via === 'A') this.leftViaA = false;
      }
      this.region = reg;
    }
    if (reg === 'route') {
      // ordered checkpoints: each must be crossed in sequence, close to its own position
      if ((this.state === 'post' || this.state === 'patrol') && this.leftViaA) {
        while (this.nextCp < N_CP && pr.s >= CP_S[this.nextCp] && pr.s - CP_S[this.nextCp] < 6) {
          this.nextCp++;
          if (this.nextCp === 1 && this.state === 'post') {
            this.state = 'patrol';
            tesana?.gameplay.levelStart({ levelId: 'patrol-' + (this.progress + 1), levelIndex: this.progress });
          }
        }
      }
      this.lastS = pr.s;
    }
    // ANO-003: pocong appears behind the player when they look back after the midpoint
    if (this.state === 'patrol' && this.anomaly === 'pocong' && !this.anomalies.pocongSpawned && this.nextCp >= 6 && reg === 'route') {
      const f = this.player.forward2();
      const dot = f.x * pr.tx + f.y * pr.tz;
      this.lookBack = dot < -0.707 ? this.lookBack + dt : 0;
      if (this.lookBack >= 0.4) {
        let spot = pointAt(pr.s - 9);
        for (let d = 7; d <= 16; d += 0.5) {
          const q = pointAt(pr.s - d);
          const vx = q.x - p.x, vz = q.z - p.z, vl = Math.hypot(vx, vz);
          if (vl > 6.5 && (vx * f.x + vz * f.y) / vl > 0.93) { spot = q; break; }
        }
        const side = 0.9;
        this.anomalies.spawnPocong(spot.x - spot.tz * side, spot.z + spot.tx * side, p.x, p.z);
      }
    }
  }
}
