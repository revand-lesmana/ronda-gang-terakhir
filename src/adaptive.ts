export type GraphicsQuality = 'low' | 'balanced' | 'high';
export type Bounds = { min: number; max: number; target: number };
/** DPR means actual pixels per CSS pixel, not a percentage of the physical display. */
export function renderBounds(quality: GraphicsQuality, dpr: number, classic = false): Bounds {
  const native = Number.isFinite(dpr) && dpr > 0 ? dpr : 1;
  const p = quality === 'low' ? [0.85, 0.55, 60] : quality === 'balanced' ? [1.25, 0.65, 60] : [classic ? 1.75 : 1.35, 0.70, 45];
  const max = Math.min(native, p[0]);
  return { min: classic ? max : Math.min(max, p[1]), max, target: p[2] };
}
export class AdaptiveResolution {
  ratio: number;
  private slow = 0;
  private fast = 0;
  private bounds: Bounds;
  private enabled: boolean;
  private stableRecovery: boolean;
  constructor(bounds: Bounds, enabled = true, stableRecovery = false) { this.bounds = bounds; this.enabled = enabled; this.stableRecovery=stableRecovery; this.ratio = bounds.max; }
  reset(bounds: Bounds) { this.bounds = bounds; this.ratio = bounds.max; this.clearSamples(); }
  clearSamples() { this.slow = 0; this.fast = 0; }
  /** Called once per ~2s of uninterrupted active gameplay. */
  sample(fps: number): boolean {
    if (!this.enabled || !Number.isFinite(fps) || fps <= 0) return false;
    const { min, max, target } = this.bounds;
    this.slow = fps < target * .84 ? this.slow + 1 : 0;
    // A 60 Hz screen cannot exceed 60 FPS, so allow recovery near the target.
    this.fast = fps >= target * (this.stableRecovery && target < 60 ? 1.08 : .98) ? this.fast + 1 : 0;
    let next = this.ratio;
    if (this.slow >= 2) next = Math.max(min, Math.round((next - .10) * 100) / 100);
    else if (this.fast >= (this.stableRecovery && target >= 60 ? 8 : 5)) next = Math.min(max, Math.round((next + .05) * 100) / 100);
    if (Math.abs(next - this.ratio) < .001) return false;
    this.ratio = next; this.clearSamples(); return true;
  }
}
