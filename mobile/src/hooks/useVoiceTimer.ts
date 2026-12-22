import { useCallback, useEffect, useRef, useState } from 'react';
import * as Speech from 'expo-speech';

interface VoiceTimerOptions {
  initialSeconds: number;
  exerciseName: string;
  breathingCue: string;
  ttsEnabled: boolean;
  externalPaused?: boolean;
  onComplete?: () => void;
}

export function useVoiceTimer({
  initialSeconds,
  exerciseName,
  breathingCue,
  ttsEnabled,
  externalPaused = false,
  onComplete,
}: VoiceTimerOptions) {
  const [secondsLeft, setSecondsLeft] = useState(initialSeconds);
  const [isRunning, setIsRunning] = useState(false);
  const [lastSpokenCue, setLastSpokenCue] = useState<string>('');
  const completedRef = useRef(false);

  const speak = useCallback(
    (message: string) => {
      setLastSpokenCue(message);
      if (!ttsEnabled) return;
      try {
        Speech.stop();
        Speech.speak(message, { rate: 0.92, pitch: 0.96, language: 'en-US' });
      } catch {
        // Silent fallback on headless environments without native speech bridge
      }
    },
    [ttsEnabled]
  );

  useEffect(() => {
    setSecondsLeft(initialSeconds);
    setIsRunning(false);
    completedRef.current = false;
  }, [initialSeconds, exerciseName]);

  useEffect(() => {
    if (!isRunning || externalPaused) return;
    const id = setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          clearInterval(id);
          setIsRunning(false);
          if (!completedRef.current) {
            completedRef.current = true;
            speak(`Completed ${exerciseName}. Prepare calmly for the next step.`);
            onComplete?.();
          }
          return 0;
        }
        const next = prev - 1;
        if (next === Math.floor(initialSeconds / 2)) {
          speak(`Halfway. ${breathingCue}`);
        } else if (next === 10) {
          speak('Ten seconds remaining.');
        }
        return next;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [isRunning, externalPaused, exerciseName, breathingCue, initialSeconds, onComplete, speak]);

  const toggle = useCallback(() => {
    setIsRunning((prev) => {
      const next = !prev;
      if (next) {
        speak(`Starting ${exerciseName}. ${breathingCue}`);
      } else {
        speak('Paused.');
      }
      return next;
    });
  }, [exerciseName, breathingCue, speak]);

  const reset = useCallback(() => {
    setIsRunning(false);
    completedRef.current = false;
    setSecondsLeft(initialSeconds);
  }, [initialSeconds]);

  return {
    secondsLeft,
    isRunning,
    lastSpokenCue,
    toggle,
    reset,
    speak,
  };
}
