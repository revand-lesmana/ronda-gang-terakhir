import { ROUTE_LEN, projectRoute, regionOf, Region } from './map';
import { PocongFollower, FOLLOW_START_CP, pocongVerdict } from './pocongFollower';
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
  readonly follower = new PocongFollower();
  onPocongCue: (x:number,z:number)=>void = () => {};
  lastAnomaly: AnomalyId | null = null;
  decisions: { dir: string; correct: boolean | null; anomaly: AnomalyId | null }[] = [];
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
    this.nextCp = 0; this.follower.reset();
    this.leftViaA = this.region === 'route' && this.lastExit === 'A' && this.lastS < CP_S[0];
    this.state = 'post';
  }

  restart() {
    this.progress = 0; this.onBoard(0); this.lastAnomaly = null; this.decisions = [];
    this.region = 'plaza'; this.lastExit = null; this.lastS = 0;
    this.prepareRound();
  }

  private decide(dir: 'forward' | 'back') {
    const verdict = this.anomaly==='pocong'?pocongVerdict(dir,this.anomalies.pocongSpawned,this.follower.opportunity):((this.anomaly === null)===(dir==='forward')?'correct':'wrong');
    const correct=verdict==='retry'?null:verdict==='correct';
    this.decisions.push({ dir, correct, anomaly: this.anomaly });
    const levelId = 'patrol-' + (this.progress + 1);
    if (correct) { this.progress++; tesana?.gameplay.levelComplete({ levelId }); }
    else if(correct===false) {
      this.progress = 0; tesana?.gameplay.death({ levelId, x: this.player.pos.x, y: this.player.pos.z });
      this.onWrong(); // same eerie beat for a false alarm and a missed ghost: never says which
    }
    if(correct===null)this.onHint('Ronda belum dapat dinilai. Ulangi tanpa kehilangan progres.');
    this.onBoard(this.progress);
    this.anomalies.reset();this.follower.reset();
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
    if(this.state==='patrol'&&this.anomaly==='pocong'&&this.nextCp>=FOLLOW_START_CP&&reg==='route')this.updatePocong(dt);
  }

  /** Shared by actual gameplay and the dedicated inspection scenario. */
  updatePocong(dt:number){
    if(this.anomalies.active!=='pocong')return;
    const p=this.player.pos;
    if(regionOf(p.x,p.z)!=='route')return;
    const pr=projectRoute(p.x,p.z),f=this.player.forward2();
    const r=this.follower.update(dt,{x:p.x,z:p.z,s:pr.s,fx:f.x,fz:f.y,pitch:this.player.pitch},(x,z)=>this.anomalies.canPlacePocong(x,z));
    const q=this.follower.position;if(!q)return;
    if(r.spawn)this.anomalies.spawnPocong(q.x,q.z,p.x,p.z);
    else if(r.moved)this.anomalies.movePocong(q.x,q.z,p.x,p.z);
    if(r.cue)this.onPocongCue(q.x,q.z);
  }
}
