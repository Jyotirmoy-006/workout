import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import {
  buildSamplePoseFrame,
  createNativePoseFrameAdapter,
  OnDevicePoseEvaluator,
} from '../pose/PoseEvaluator';
import { useMoveNetFrameProcessor } from '../pose/VisionCameraFrameProcessor';
import {
  CameraViewMode,
  NativePosePacket,
  PoseBackendKind,
  PoseEvaluationResult,
  PoseFrameInput,
} from '../pose/types';
import { COLORS, RADII, SPACING, TYPOGRAPHY } from '../theme/tokens';

interface PoseHudOverlayProps {
  initialViewMode: CameraViewMode;
  nativePosePacket?: NativePosePacket | null;
  onOcclusionChange?: (occluded: boolean) => void;
}

export const PoseHudOverlay: React.FC<PoseHudOverlayProps> = ({
  initialViewMode,
  nativePosePacket = null,
  onOcclusionChange,
}) => {
  const [viewMode, setViewMode] = useState<CameraViewMode>(initialViewMode);
  const [backend, setBackend] = useState<PoseBackendKind>('movenet_lightning');
  const [simulateOcclusion, setSimulateOcclusion] = useState(false);
  const [liveNativeFrame, setLiveNativeFrame] = useState<PoseFrameInput | null>(null);

  const evaluator = useMemo(() => new OnDevicePoseEvaluator({ backend, viewMode }), []);
  const handleNativeFrame = useCallback((frame: PoseFrameInput) => {
    setLiveNativeFrame(frame);
  }, []);
  const nativeHook = useMoveNetFrameProcessor(backend, handleNativeFrame);

  const frameBridge = useMemo(
    () => createNativePoseFrameAdapter(nativePosePacket !== null || nativeHook.available),
    [nativePosePacket, nativeHook.available]
  );

  useEffect(() => {
    setViewMode(initialViewMode);
    evaluator.configure({ viewMode: initialViewMode });
  }, [initialViewMode, evaluator]);

  useEffect(() => {
    evaluator.configure({ backend, viewMode });
  }, [backend, viewMode, evaluator]);

  const evaluation: PoseEvaluationResult = useMemo(() => {
    const frame = simulateOcclusion
      ? buildSamplePoseFrame(viewMode, true)
      : liveNativeFrame
      ? liveNativeFrame
      : nativePosePacket && frameBridge.adapter
      ? frameBridge.adapter.toPoseFrame(nativePosePacket)
      : buildSamplePoseFrame(viewMode, false);
    return evaluator.evaluateFrame(frame);
  }, [evaluator, frameBridge, liveNativeFrame, nativePosePacket, viewMode, simulateOcclusion]);

  useEffect(() => {
    onOcclusionChange?.(evaluation.occluded);
  }, [evaluation.occluded, onOcclusionChange]);

  return (
    <View style={styles.container}>
      <View style={styles.headerRow}>
        <Text style={styles.headerTitle}>
          ON-DEVICE POSE HUD ·{' '}
          {frameBridge.sourceMode === 'vision_camera_dev_client'
            ? 'NATIVE BRIDGE'
            : 'EXPO GO SIM'}
        </Text>
        <View style={styles.privacyPill}>
          <Text style={styles.privacyText}>ZERO VIDEO UPLOAD</Text>
        </View>
      </View>

      <View style={styles.controlsRow}>
        <Pressable
          onPress={() => setViewMode((v) => (v === 'side' ? 'front' : 'side'))}
          style={styles.toggleBtn}
        >
          <Text style={styles.toggleText}>View: {viewMode.toUpperCase()}</Text>
        </Pressable>

        <Pressable
          onPress={() =>
            setBackend((b) =>
              b === 'movenet_lightning' ? 'mediapipe_pose' : 'movenet_lightning'
            )
          }
          style={styles.toggleBtn}
        >
          <Text style={styles.toggleText}>
            {backend === 'movenet_lightning' ? 'MoveNet Lightning' : 'MediaPipe Pose'}
          </Text>
        </Pressable>

        <Pressable
          onPress={() => setSimulateOcclusion((o) => !o)}
          style={[styles.toggleBtn, simulateOcclusion && styles.occlusionBtnActive]}
        >
          <Text style={styles.toggleText}>
            {simulateOcclusion ? 'Occluded (Paused)' : 'Test Occlusion'}
          </Text>
        </Pressable>
      </View>

      {evaluation.occluded ? (
        <View style={styles.occlusionBanner}>
          <Text style={styles.occlusionTitle}>OCCLUSION PAUSE ACTIVE</Text>
          <Text style={styles.occlusionBody}>{evaluation.occlusionReason}</Text>
        </View>
      ) : (
        <View style={styles.anglesGrid}>
          {evaluation.angles.map((a) => (
            <View key={a.jointLabel} style={styles.angleCell}>
              <Text style={styles.angleLabel}>{a.jointLabel}</Text>
              <Text
                style={[
                  styles.angleValue,
                  { color: a.inRange ? COLORS.accentTeal : COLORS.accentAmber },
                ]}
              >
                {a.smoothedDegrees}°
              </Text>
              <Text style={styles.angleMeta}>
                Target {a.targetMinDeg}-{a.targetMaxDeg}°
              </Text>
            </View>
          ))}
        </View>
      )}

      <Text style={styles.cueText}>{evaluation.coachingCue}</Text>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    backgroundColor: COLORS.panel,
    borderRadius: RADII.md,
    borderWidth: 1,
    borderColor: COLORS.hairlineBorder,
    borderTopColor: COLORS.metallicRimTop,
    padding: SPACING.sm,
    marginBottom: SPACING.md,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  headerTitle: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1.0,
    color: COLORS.textSecondary,
  },
  privacyPill: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: RADII.pill,
    backgroundColor: 'rgba(61, 107, 94, 0.25)',
    borderWidth: 1,
    borderColor: COLORS.metallicForestSage,
  },
  privacyText: {
    fontSize: 9,
    fontWeight: '700',
    color: COLORS.textPrimary,
    letterSpacing: 0.6,
  },
  controlsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginBottom: 10,
  },
  toggleBtn: {
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.hairlineBorder,
    borderRadius: RADII.sm,
    paddingHorizontal: 9,
    paddingVertical: 5,
  },
  occlusionBtnActive: {
    borderColor: COLORS.alertTerracotta,
    backgroundColor: 'rgba(201, 93, 75, 0.16)',
  },
  toggleText: {
    fontSize: 11,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  occlusionBanner: {
    backgroundColor: 'rgba(201, 93, 75, 0.14)',
    borderWidth: 1,
    borderColor: COLORS.alertTerracotta,
    borderRadius: RADII.sm,
    padding: 10,
    marginBottom: 8,
  },
  occlusionTitle: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.alertTerracotta,
  },
  occlusionBody: {
    ...TYPOGRAPHY.caption,
    marginTop: 2,
  },
  anglesGrid: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 8,
  },
  angleCell: {
    flex: 1,
    backgroundColor: COLORS.card,
    borderRadius: RADII.sm,
    borderWidth: 1,
    borderColor: COLORS.hairlineBorder,
    padding: 8,
  },
  angleLabel: {
    fontSize: 10,
    color: COLORS.textSecondary,
    fontWeight: '600',
  },
  angleValue: {
    fontSize: 16,
    fontWeight: '700',
    marginTop: 2,
  },
  angleMeta: {
    fontSize: 9,
    color: COLORS.textMuted,
    marginTop: 2,
  },
  cueText: {
    ...TYPOGRAPHY.caption,
    color: COLORS.textSecondary,
  },
});
