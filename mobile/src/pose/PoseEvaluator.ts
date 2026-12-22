import { computeJointAngleDegrees, SlidingWindowAngleSmoother } from './angleSmoothing';
import {
  AngleReading,
  CameraViewMode,
  JointName,
  Keypoint2D,
  NativeFrameProcessorAdapter,
  NativePosePacket,
  PoseEvaluationResult,
  PoseEvaluatorConfig,
  PoseFrameInput,
  PoseFrameSourceMode,
} from './types';

interface AngleSpec {
  label: string;
  triplets: [JointName, JointName, JointName];
  targetMinDeg: number;
  targetMaxDeg: number;
}

const SIDE_VIEW_SPECS: AngleSpec[] = [
  {
    label: 'Hip Hinge / Bridge',
    triplets: ['left_shoulder', 'left_hip', 'left_knee'],
    targetMinDeg: 85,
    targetMaxDeg: 178,
  },
  {
    label: 'Knee Alignment',
    triplets: ['left_hip', 'left_knee', 'left_ankle'],
    targetMinDeg: 80,
    targetMaxDeg: 175,
  },
  {
    label: 'Torso Stack',
    triplets: ['nose', 'left_shoulder', 'left_hip'],
    targetMinDeg: 135,
    targetMaxDeg: 180,
  },
];

const FRONT_VIEW_SPECS: AngleSpec[] = [
  {
    label: 'Left Shoulder Stack',
    triplets: ['left_elbow', 'left_shoulder', 'left_hip'],
    targetMinDeg: 15,
    targetMaxDeg: 165,
  },
  {
    label: 'Right Shoulder Stack',
    triplets: ['right_elbow', 'right_shoulder', 'right_hip'],
    targetMinDeg: 15,
    targetMaxDeg: 165,
  },
  {
    label: 'Pelvic Level Knee',
    triplets: ['left_hip', 'left_knee', 'left_ankle'],
    targetMinDeg: 110,
    targetMaxDeg: 180,
  },
];

/**
 * On-device MediaPipe Pose / MoveNet Lightning keypoint evaluator interface.
 * - Supports side-view and front-view modes
 * - Applies sliding-window + EMA angle smoothing
 * - Enforces occlusion pause when key landmarks fall below confidence threshold
 * - Strictly zero video upload (processes ephemeral 2D keypoint vectors only)
 */
export interface IOnDevicePoseEvaluator {
  configure(partial: Partial<PoseEvaluatorConfig>): void;
  evaluateFrame(frame: PoseFrameInput): PoseEvaluationResult;
  reset(): void;
}

export class OnDevicePoseEvaluator implements IOnDevicePoseEvaluator {
  private config: PoseEvaluatorConfig;
  private smoother: SlidingWindowAngleSmoother;

  constructor(initial?: Partial<PoseEvaluatorConfig>) {
    this.config = {
      backend: initial?.backend ?? 'movenet_lightning',
      viewMode: initial?.viewMode ?? 'side',
      minConfidenceThreshold: initial?.minConfidenceThreshold ?? 0.45,
      smoothingWindowSize: initial?.smoothingWindowSize ?? 5,
      emaAlpha: initial?.emaAlpha ?? 0.35,
    };
    this.smoother = new SlidingWindowAngleSmoother(
      this.config.smoothingWindowSize,
      this.config.emaAlpha
    );
  }

  configure(partial: Partial<PoseEvaluatorConfig>): void {
    const viewChanged = partial.viewMode && partial.viewMode !== this.config.viewMode;
    this.config = { ...this.config, ...partial };
    if (viewChanged) {
      this.smoother.reset();
    }
  }

  getViewMode(): CameraViewMode {
    return this.config.viewMode;
  }

  reset(): void {
    this.smoother.reset();
  }

  evaluateFrame(frame: PoseFrameInput): PoseEvaluationResult {
    const specs = this.config.viewMode === 'side' ? SIDE_VIEW_SPECS : FRONT_VIEW_SPECS;
    const byName = new Map<JointName, Keypoint2D>();
    for (const kp of frame.keypoints) {
      byName.set(kp.name, kp);
    }

    const requiredJoints = new Set<JointName>();
    for (const spec of specs) {
      spec.triplets.forEach((j) => requiredJoints.add(j));
    }

    const missingOrLow: string[] = [];
    let scoreSum = 0;
    let counted = 0;

    for (const joint of requiredJoints) {
      const kp = byName.get(joint);
      if (!kp || kp.score < this.config.minConfidenceThreshold) {
        missingOrLow.push(joint.replace('_', ' '));
      }
      if (kp) {
        scoreSum += kp.score;
        counted += 1;
      }
    }

    const avgConf = counted > 0 ? Number((scoreSum / counted).toFixed(2)) : 0;

    // Occlusion Pause Guard: halt scoring and pause workout timer if mat/furniture blocks joints
    if (missingOrLow.length > 0) {
      return {
        backend: this.config.backend,
        viewMode: this.config.viewMode,
        occluded: true,
        occlusionReason: `Low visibility on: ${missingOrLow.slice(0, 3).join(', ')}`,
        pauseTimerRecommended: true,
        averageConfidence: avgConf,
        angles: [],
        coachingCue: 'Occlusion detected — step cleanly inside mat frame; timer paused.',
        zeroVideoUploadVerified: true,
      };
    }

    const angles: AngleReading[] = specs.map((spec) => {
      const a = byName.get(spec.triplets[0])!;
      const b = byName.get(spec.triplets[1])!;
      const c = byName.get(spec.triplets[2])!;
      const rawDegrees = Number(computeJointAngleDegrees(a, b, c).toFixed(1));
      const smoothedDegrees = this.smoother.update(spec.label, rawDegrees);
      const inRange =
        smoothedDegrees >= spec.targetMinDeg && smoothedDegrees <= spec.targetMaxDeg;
      return {
        jointLabel: spec.label,
        rawDegrees,
        smoothedDegrees,
        targetMinDeg: spec.targetMinDeg,
        targetMaxDeg: spec.targetMaxDeg,
        inRange,
      };
    });

    const outOfRange = angles.find((a) => !a.inRange);
    const coachingCue = outOfRange
      ? `Adjust ${outOfRange.jointLabel} (${outOfRange.smoothedDegrees} deg) — slow nasal breath.`
      : `${this.config.viewMode.toUpperCase()} alignment steady — keep controlled tempo.`;

    return {
      backend: this.config.backend,
      viewMode: this.config.viewMode,
      occluded: false,
      occlusionReason: null,
      pauseTimerRecommended: false,
      averageConfidence: avgConf,
      angles,
      coachingCue,
      zeroVideoUploadVerified: true,
    };
  }
}

/**
 * Maps native MoveNet Lightning (17 COCO keypoints) and MediaPipe Pose (33 keypoints)
 * index layouts into our canonical JointName subset without touching raw image buffers.
 */
const MOVENET_COCO_INDEX_MAP: Partial<Record<number, JointName>> = {
  0: 'nose',
  5: 'left_shoulder',
  6: 'right_shoulder',
  7: 'left_elbow',
  8: 'right_elbow',
  11: 'left_hip',
  12: 'right_hip',
  13: 'left_knee',
  14: 'right_knee',
  15: 'left_ankle',
  16: 'right_ankle',
};

const MEDIAPIPE_33_INDEX_MAP: Partial<Record<number, JointName>> = {
  0: 'nose',
  11: 'left_shoulder',
  12: 'right_shoulder',
  13: 'left_elbow',
  14: 'right_elbow',
  23: 'left_hip',
  24: 'right_hip',
  25: 'left_knee',
  26: 'right_knee',
  27: 'left_ankle',
  28: 'right_ankle',
};

/**
 * Adapter boundary for custom Expo Dev Client frame processors
 * (e.g. react-native-vision-camera + TFLite MoveNet Lightning or MediaPipe Pose).
 * Guarantees zeroVideoUpload: true by accepting only normalized [x, y, score] vectors
 * and stripping any unexpected pixel/buffer properties.
 */
export class VisionCameraPoseBridge implements NativeFrameProcessorAdapter {
  readonly sourceMode: PoseFrameSourceMode = 'vision_camera_dev_client';

  toPoseFrame(packet: NativePosePacket): PoseFrameInput {
    const indexMap =
      packet.backend === 'mediapipe_pose' ? MEDIAPIPE_33_INDEX_MAP : MOVENET_COCO_INDEX_MAP;
    const keypoints: Keypoint2D[] = [];

    packet.landmarks.forEach((tuple, idx) => {
      const jointName = indexMap[idx];
      if (!jointName || tuple.length < 3) return;
      const [rawX, rawY, rawScore] = tuple;
      keypoints.push({
        name: jointName,
        x: Math.max(0, Math.min(1, Number(rawX) || 0)),
        y: Math.max(0, Math.min(1, Number(rawY) || 0)),
        score: Math.max(0, Math.min(1, Number(rawScore) || 0)),
      });
    });

    return {
      timestampMs: packet.timestampMs,
      keypoints,
      zeroVideoUpload: true,
    };
  }
}

export function createNativePoseFrameAdapter(
  hasNativePlugin: boolean
): {
  sourceMode: PoseFrameSourceMode;
  adapter: NativeFrameProcessorAdapter | null;
} {
  if (!hasNativePlugin) {
    return { sourceMode: 'expo_go_simulation', adapter: null };
  }
  return {
    sourceMode: 'vision_camera_dev_client',
    adapter: new VisionCameraPoseBridge(),
  };
}

/**
 * Generates deterministic sample keypoints for local Pose HUD preview when
 * running without a live native camera frame processor (e.g. simulator/Expo Go).
 */
export function buildSamplePoseFrame(
  viewMode: CameraViewMode,
  simulateOcclusion: boolean = false
): PoseFrameInput {
  const baseScore = simulateOcclusion ? 0.22 : 0.92;
  if (viewMode === 'side') {
    return {
      timestampMs: Date.now(),
      zeroVideoUpload: true,
      keypoints: [
        { name: 'nose', x: 0.42, y: 0.2, score: 0.93 },
        { name: 'left_shoulder', x: 0.44, y: 0.34, score: 0.91 },
        { name: 'left_hip', x: 0.46, y: 0.56, score: baseScore },
        { name: 'left_knee', x: 0.58, y: 0.72, score: baseScore },
        { name: 'left_ankle', x: 0.48, y: 0.89, score: 0.88 },
      ],
    };
  }
  return {
    timestampMs: Date.now(),
    zeroVideoUpload: true,
    keypoints: [
      { name: 'nose', x: 0.5, y: 0.18, score: 0.94 },
      { name: 'left_shoulder', x: 0.38, y: 0.32, score: 0.92 },
      { name: 'right_shoulder', x: 0.62, y: 0.32, score: 0.91 },
      { name: 'left_elbow', x: 0.34, y: 0.46, score: 0.89 },
      { name: 'right_elbow', x: 0.66, y: 0.46, score: 0.89 },
      { name: 'left_hip', x: 0.42, y: 0.56, score: baseScore },
      { name: 'left_knee', x: 0.42, y: 0.73, score: baseScore },
      { name: 'left_ankle', x: 0.42, y: 0.9, score: 0.88 },
    ],
  };
}
