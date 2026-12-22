import { useCallback, useMemo } from 'react';
import { NativeModules } from 'react-native';
import { VisionCameraPoseBridge } from './PoseEvaluator';
import { NativePosePacket, PoseBackendKind, PoseFrameInput, PoseFrameSourceMode } from './types';

// Bundled MoveNet SinglePose Lightning TFLite asset (resolved via metro.config.js + tflite.d.ts)
// eslint-disable-next-line @typescript-eslint/no-var-requires
export const MOVENET_LIGHTNING_MODEL_ASSET: number = require('../../assets/models/movenet_singlepose_lightning.tflite');

/**
 * Decodes MoveNet SinglePose Lightning [1, 1, 17, 3] output tensor ([y, x, score])
 * into canonical normalized [x, y, score] tuples expected by VisionCameraPoseBridge.
 */
export function decodeMoveNetOutputTensor(
  rawTensor: ArrayLike<number>
): Array<[number, number, number]> {
  const landmarks: Array<[number, number, number]> = [];
  const totalKeypoints = Math.min(17, Math.floor(rawTensor.length / 3));
  for (let i = 0; i < totalKeypoints; i += 1) {
    const base = i * 3;
    const y = Number(rawTensor[base]) || 0;
    const x = Number(rawTensor[base + 1]) || 0;
    const score = Number(rawTensor[base + 2]) || 0;
    landmarks.push([x, y, score]);
  }
  return landmarks;
}

/**
 * Checks whether native react-native-vision-camera + react-native-fast-tflite
 * modules are linked (Custom Expo Dev Client) vs absent (Expo Go / Jest).
 */
export function isNativeFrameProcessorAvailable(): boolean {
  try {
    const modules = NativeModules as Record<string, unknown> | undefined;
    return Boolean(modules?.CameraView && modules?.Tflite);
  } catch {
    return false;
  }
}

export interface MoveNetFrameProcessorHookResult {
  available: boolean;
  sourceMode: PoseFrameSourceMode;
  modelState: 'unlinked_expo_go' | 'loading' | 'loaded' | 'error';
  frameProcessor: unknown;
}

/**
 * Custom Expo Dev Client frame-processor hook binding react-native-vision-camera
 * and react-native-fast-tflite into VisionCameraPoseBridge.toPoseFrame().
 * Never captures, saves, or uploads raw video frames (zeroVideoUpload: true).
 */
export function useMoveNetFrameProcessor(
  backend: PoseBackendKind,
  onPoseFrame: (frame: PoseFrameInput) => void
): MoveNetFrameProcessorHookResult {
  const nativeAvailable = isNativeFrameProcessorAvailable();
  const bridge = useMemo(() => new VisionCameraPoseBridge(), []);

  const dispatchLandmarks = useCallback(
    (landmarks: Array<[number, number, number]>, timestampMs: number) => {
      const packet: NativePosePacket = {
        timestampMs,
        backend,
        landmarks,
      };
      const poseFrame = bridge.toPoseFrame(packet);
      onPoseFrame(poseFrame);
    },
    [backend, bridge, onPoseFrame]
  );

  if (!nativeAvailable) {
    return {
      available: false,
      sourceMode: 'expo_go_simulation',
      modelState: 'unlinked_expo_go',
      frameProcessor: undefined,
    };
  }

  try {
    // Dynamic requires prevent Expo Go / Node Jest from crashing on native JSI bindings
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const visionCamera = require('react-native-vision-camera') as typeof import('react-native-vision-camera');
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const fastTflite = require('react-native-fast-tflite') as typeof import('react-native-fast-tflite');
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const worklets = require('react-native-worklets-core') as typeof import('react-native-worklets-core');

    const plugin = fastTflite.useTensorflowModel(MOVENET_LIGHTNING_MODEL_ASSET);
    const runOnJsDispatch = worklets.Worklets.createRunOnJS(dispatchLandmarks);

    const frameProcessor = visionCamera.useFrameProcessor(
      (frame) => {
        'worklet';
        if (plugin.state !== 'loaded' || !plugin.model) {
          return;
        }
        // Only normalized keypoint coordinates leave the frame processor worklet;
        // raw camera pixel buffers are never retained, serialized, or uploaded.
        const outputs = plugin.model.runSync([frame as unknown as Uint8Array]);
        if (!outputs || outputs.length === 0) {
          return;
        }
        const raw = outputs[0] as unknown as ArrayLike<number>;
        const landmarks = decodeMoveNetOutputTensor(raw);
        runOnJsDispatch(landmarks, Date.now());
      },
      [plugin.state, plugin.model, runOnJsDispatch]
    );

    return {
      available: true,
      sourceMode: 'vision_camera_dev_client',
      modelState: plugin.state,
      frameProcessor,
    };
  } catch {
    return {
      available: false,
      sourceMode: 'expo_go_simulation',
      modelState: 'error',
      frameProcessor: undefined,
    };
  }
}
