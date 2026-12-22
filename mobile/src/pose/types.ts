export type PoseBackendKind = 'mediapipe_pose' | 'movenet_lightning';

export type CameraViewMode = 'side' | 'front';

export type JointName =
  | 'nose'
  | 'left_shoulder'
  | 'right_shoulder'
  | 'left_elbow'
  | 'right_elbow'
  | 'left_hip'
  | 'right_hip'
  | 'left_knee'
  | 'right_knee'
  | 'left_ankle'
  | 'right_ankle';

export interface Keypoint2D {
  name: JointName;
  x: number; // normalized 0..1
  y: number; // normalized 0..1
  score: number; // confidence / visibility 0..1
}

export interface PoseFrameInput {
  timestampMs: number;
  keypoints: Keypoint2D[];
  /** Strictly in-memory; never retained or transmitted off-device. */
  zeroVideoUpload: true;
}

export interface AngleReading {
  jointLabel: string;
  rawDegrees: number;
  smoothedDegrees: number;
  targetMinDeg: number;
  targetMaxDeg: number;
  inRange: boolean;
}

export interface PoseEvaluationResult {
  backend: PoseBackendKind;
  viewMode: CameraViewMode;
  occluded: boolean;
  occlusionReason: string | null;
  pauseTimerRecommended: boolean;
  averageConfidence: number;
  angles: AngleReading[];
  coachingCue: string;
  zeroVideoUploadVerified: true;
}

export interface PoseEvaluatorConfig {
  backend: PoseBackendKind;
  viewMode: CameraViewMode;
  minConfidenceThreshold: number;
  smoothingWindowSize: number;
  emaAlpha: number;
}

export type PoseFrameSourceMode = 'expo_go_simulation' | 'vision_camera_dev_client';

/**
 * Raw normalized landmark packet emitted by a native frame-processor plugin
 * (e.g., react-native-vision-camera + TFLite MoveNet Lightning 17-pt or MediaPipe 33-pt).
 * Pixel buffers, base64 images, and file URIs are intentionally excluded.
 */
export interface NativePosePacket {
  timestampMs: number;
  backend: PoseBackendKind;
  /** Normalized [x, y, score] tuples in COCO-17 (MoveNet) or MediaPipe-33 order */
  landmarks: Array<[number, number, number]>;
}

export interface NativeFrameProcessorAdapter {
  readonly sourceMode: PoseFrameSourceMode;
  toPoseFrame(packet: NativePosePacket): PoseFrameInput;
}
