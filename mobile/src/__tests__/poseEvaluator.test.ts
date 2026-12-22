import { SlidingWindowAngleSmoother } from '../pose/angleSmoothing';
import {
  buildSamplePoseFrame,
  OnDevicePoseEvaluator,
  VisionCameraPoseBridge,
} from '../pose/PoseEvaluator';
import { decodeMoveNetOutputTensor } from '../pose/VisionCameraFrameProcessor';
import { NativePosePacket } from '../pose/types';

jest.mock('react-native', () => ({
  NativeModules: {},
}));

describe('VisionCameraPoseBridge & MoveNet decoder', () => {
  test('decodes [y, x, score] MoveNet tensor and enforces zeroVideoUpload: true', () => {
    const rawTensor = new Array(17 * 3).fill(0);
    // COCO index 0 (nose): y=0.2, x=0.45, score=0.95
    rawTensor[0] = 0.2;
    rawTensor[1] = 0.45;
    rawTensor[2] = 0.95;
    // COCO index 11 (left_hip): y=0.6, x=0.5, score=0.91
    rawTensor[11 * 3] = 0.6;
    rawTensor[11 * 3 + 1] = 0.5;
    rawTensor[11 * 3 + 2] = 0.91;
    // Out-of-bounds values should clamp safely
    rawTensor[5 * 3] = 1.4;
    rawTensor[5 * 3 + 1] = -0.2;
    rawTensor[5 * 3 + 2] = 1.2;

    const landmarks = decodeMoveNetOutputTensor(rawTensor);
    expect(landmarks).toHaveLength(17);
    expect(landmarks[0]).toEqual([0.45, 0.2, 0.95]);

    const bridge = new VisionCameraPoseBridge();
    const packet: NativePosePacket = {
      timestampMs: 12345,
      backend: 'movenet_lightning',
      landmarks,
    };

    const poseFrame = bridge.toPoseFrame(packet);
    expect(poseFrame.zeroVideoUpload).toBe(true);
    expect(Object.keys(poseFrame)).toEqual(['timestampMs', 'keypoints', 'zeroVideoUpload']);

    const nose = poseFrame.keypoints.find((k) => k.name === 'nose');
    expect(nose).toEqual({ name: 'nose', x: 0.45, y: 0.2, score: 0.95 });

    const leftShoulder = poseFrame.keypoints.find((k) => k.name === 'left_shoulder');
    expect(leftShoulder).toEqual({ name: 'left_shoulder', x: 0, y: 1, score: 1 });
  });

  test('maps MediaPipe 33-landmark layout cleanly', () => {
    const landmarks: Array<[number, number, number]> = new Array(33)
      .fill(null)
      .map(() => [0.5, 0.5, 0.9]);
    landmarks[23] = [0.44, 0.57, 0.93]; // left_hip
    const bridge = new VisionCameraPoseBridge();
    const frame = bridge.toPoseFrame({
      timestampMs: 999,
      backend: 'mediapipe_pose',
      landmarks,
    });
    expect(frame.zeroVideoUpload).toBe(true);
    expect(frame.keypoints.find((k) => k.name === 'left_hip')).toEqual({
      name: 'left_hip',
      x: 0.44,
      y: 0.57,
      score: 0.93,
    });
  });
});

describe('SlidingWindowAngleSmoother', () => {
  test('dampens noisy spikes over sliding window and resets cleanly', () => {
    const smoother = new SlidingWindowAngleSmoother(3, 0.5);
    const s1 = smoother.update('Hip Hinge / Bridge', 120);
    const s2 = smoother.update('Hip Hinge / Bridge', 122);
    const spike = smoother.update('Hip Hinge / Bridge', 150);

    expect(s1).toBe(120);
    expect(s2).toBe(120.5);
    // Window mean (120+122+150)/3 = 130.67, EMA with 0.5 = 125.6 -> heavily damped vs 150
    expect(spike).toBeLessThan(132);
    expect(spike).toBeGreaterThan(121);

    smoother.reset();
    expect(smoother.update('Hip Hinge / Bridge', 95)).toBe(95);
  });
});

describe('OnDevicePoseEvaluator occlusion pause & zeroVideoUpload', () => {
  test('evaluates side-view cleanly and pauses timer on occlusion', () => {
    const evaluator = new OnDevicePoseEvaluator({
      backend: 'movenet_lightning',
      viewMode: 'side',
      minConfidenceThreshold: 0.45,
    });

    const clearFrame = buildSamplePoseFrame('side', false);
    const clearResult = evaluator.evaluateFrame(clearFrame);
    expect(clearResult.occluded).toBe(false);
    expect(clearResult.pauseTimerRecommended).toBe(false);
    expect(clearResult.zeroVideoUploadVerified).toBe(true);
    expect(clearResult.angles.length).toBe(3);

    const occludedFrame = buildSamplePoseFrame('side', true);
    const occludedResult = evaluator.evaluateFrame(occludedFrame);
    expect(occludedResult.occluded).toBe(true);
    expect(occludedResult.pauseTimerRecommended).toBe(true);
    expect(occludedResult.zeroVideoUploadVerified).toBe(true);
    expect(occludedResult.angles).toEqual([]);
    expect(occludedResult.occlusionReason).toContain('left hip');
  });
});
