import React, { useState } from 'react';
import { Pressable, SafeAreaView, StyleSheet, Text, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { NextDayDiffScreen } from './src/screens/NextDayDiffScreen';
import { OnboardingScreen } from './src/screens/OnboardingScreen';
import { TodayPlanScreen } from './src/screens/TodayPlanScreen';
import { WorkoutPlayerScreen } from './src/screens/WorkoutPlayerScreen';
import { useWorkoutStore, WorkoutProvider } from './src/store/workoutStore';
import { COLORS, EDITORIAL, RADII, SPACING } from './src/theme/tokens';

type TabScreen = 'today' | 'player' | 'diff';

const AppShell: React.FC = () => {
  const { hydrated, onboardingCompleted, currentPlan } = useWorkoutStore();
  const [activeTab, setActiveTab] = useState<TabScreen>('today');

  if (!hydrated) {
    return (
      <SafeAreaView style={styles.onboardingSafeArea}>
        <StatusBar style="dark" />
        <View style={styles.loadingWrap}>
          <Text style={styles.loadingText}>Preparing MattePosture Studio...</Text>
        </View>
      </SafeAreaView>
    );
  }

  // Gate all session screens behind Fresh Setup / Onboarding until user configures a plan
  if (!onboardingCompleted || !currentPlan) {
    return (
      <SafeAreaView style={styles.onboardingSafeArea}>
        <StatusBar style="dark" />
        <OnboardingScreen />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar style="light" />
      <View style={styles.navBar}>
        {(['today', 'player', 'diff'] as TabScreen[]).map((tab) => {
          const labels: Record<TabScreen, string> = {
            today: 'Today Plan',
            player: 'Guided Player',
            diff: 'Next-Day Diff',
          };
          const selected = activeTab === tab;
          return (
            <Pressable
              key={tab}
              onPress={() => setActiveTab(tab)}
              style={[styles.navTab, selected && styles.navTabActive]}
            >
              <Text style={[styles.navText, selected && styles.navTextActive]}>
                {labels[tab]}
              </Text>
            </Pressable>
          );
        })}
      </View>

      <View style={styles.screenHost}>
        {activeTab === 'today' && (
          <TodayPlanScreen
            onStartPlayer={() => setActiveTab('player')}
            onOpenDiff={() => setActiveTab('diff')}
          />
        )}
        {activeTab === 'player' && (
          <WorkoutPlayerScreen
            onBackToPlan={() => setActiveTab('today')}
            onOpenDiff={() => setActiveTab('diff')}
          />
        )}
        {activeTab === 'diff' && (
          <NextDayDiffScreen onBackToPlan={() => setActiveTab('today')} />
        )}
      </View>
    </SafeAreaView>
  );
};

export default function App() {
  return (
    <WorkoutProvider>
      <AppShell />
    </WorkoutProvider>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: COLORS.canvas },
  onboardingSafeArea: { flex: 1, backgroundColor: EDITORIAL.linen },
  loadingWrap: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  loadingText: { color: EDITORIAL.inkSecondary, fontSize: 14, fontWeight: '600' },
  navBar: {
    flexDirection: 'row',
    gap: 8,
    paddingHorizontal: SPACING.md,
    paddingVertical: 10,
    backgroundColor: COLORS.card,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.hairlineBorder,
  },
  navTab: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: RADII.pill,
    borderWidth: 1,
    borderColor: COLORS.hairlineBorder,
    backgroundColor: COLORS.panel,
    alignItems: 'center',
  },
  navTabActive: {
    borderColor: COLORS.accentTeal,
    backgroundColor: 'rgba(42, 157, 143, 0.16)',
  },
  navText: { fontSize: 12, fontWeight: '600', color: COLORS.textSecondary },
  navTextActive: { color: COLORS.textPrimary },
  screenHost: { flex: 1 },
});
