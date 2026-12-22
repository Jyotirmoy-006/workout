import { Keypoint2D } from './types';

/**
 * Computes the interior angle (degrees) at vertex B formed by segments B->A and B->C.
 */
export function computeJointAngleDegrees(a: Keypoint2D, b: Keypoint2D, c: Keypoint2D): number {
  const abX = a.x - b.x;
  const abY = a.y - b.y;
  const cbX = c.x - b.x;
  const cbY = c.y - b.y;

  const dot = abX * cbX + abY * cbY;
  const magAB = Math.hypot(abX, abY);
  const magCB = Math.hypot(cbX, cbY);
  if (magAB < 1e-5 || magCB < 1e-5) {
    return 0;
  }

  const cosTheta = Math.max(-1, Math.min(1, dot / (magAB * magCB)));
  return (Math.acos(cosTheta) * 180) / Math.PI;
}

/**
 * Sliding-window + EMA angle smoother to suppress winter keypoint jitter
 * from MoveNet Lightning / MediaPipe Pose on mid-range mobile devices.
 */
export class SlidingWindowAngleSmoother {
  private readonly windows = new Map<string, number[]>();
  private readonly emaState = new Map<string, number>();

  constructor(
    private readonly windowSize: number = 5,
    private readonly emaAlpha: number = 0.35
  ) {}

  update(jointLabel: string, rawDegrees: number): number {
    const history = this.windows.get(jointLabel) ?? [];
    history.push(rawDegrees);
    if (history.length > this.windowSize) {
      history.shift();
    }
    this.windows.set(jointLabel, history);

    const windowMean = history.reduce((acc, v) => acc + v, 0) / history.length;
    const prevEma = this.emaState.get(jointLabel);
    const smoothed =
      prevEma === undefined
        ? windowMean
        : this.emaAlpha * windowMean + (1 - this.emaAlpha) * prevEma;

    this.emaState.set(jointLabel, smoothed);
    return Number(smoothed.toFixed(1));
  }

  reset(): void {
    this.windows.clear();
    this.emaState.clear();
  }
}
