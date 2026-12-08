import { radius, spacing, typography } from '@cgb/ui-tokens';
import * as Notifications from 'expo-notifications';
import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AppState, Linking, StyleSheet, Text, View } from 'react-native';
import { PrimaryButton } from '../../features/auth/ui/PrimaryButton';
import { Row, Section, Toggle } from '../../features/profile/ui/controls';
import { ensureReminderPermission, type ReminderKind } from '../reminders/scheduler';
import { REMINDER_MAX, formatTime, normalizeTimes, suggestTime } from '../reminders/times';
import { useTheme } from '../theme/ThemeProvider';
import { BottomSheet } from '../ui/BottomSheet';
import { Icon } from '../ui/Icon';
import { FadeUp } from '../ui/motion';
import { PressableScale } from '../ui/PressableScale';
import { TimeWheel } from '../ui/TimeWheel';
import type { TrackerPalette } from './HistoryCard';

export interface ReminderPatch {
  reminders?: boolean;
  reminderTimes?: string[];
}

interface ReminderCardProps {
  kind: ReminderKind;
  enabled: boolean;
  times: string[];
  tint: TrackerPalette;
  /** Saves on the server; resolves false when it failed (the store has rolled back). */
  onSave: (patch: ReminderPatch) => Promise<boolean>;
  onError: (text: string) => void;
}

type Permission = 'granted' | 'ask' | 'blocked';

async function readPermission(): Promise<Permission> {
  try {
    const p = await Notifications.getPermissionsAsync();
    return p.granted ? 'granted' : p.canAskAgain ? 'ask' : 'blocked';
  } catch {
    return 'granted';
  }
}

/** Reminders switch, the day's times as chips, and a wheel sheet to add or change one. */
export function ReminderCard({ kind, enabled, times, tint, onSave, onError }: ReminderCardProps) {
  const { t, i18n } = useTranslation();
  const { colors, scheme } = useTheme();
  const [permission, setPermission] = useState<Permission>('granted');
  // null: closed. index -1: a new time.
  const [editing, setEditing] = useState<{ index: number; value: string } | null>(null);

  const refreshPermission = useCallback(() => {
    void readPermission().then(setPermission);
  }, []);

  useEffect(() => {
    refreshPermission();
    // Coming back from system settings may have turned notifications on.
    const sub = AppState.addEventListener('change', (s) => s === 'active' && refreshPermission());
    return () => sub.remove();
  }, [refreshPermission]);

  const save = async (patch: ReminderPatch) => {
    if (!(await onSave(patch))) onError(t('auth.errors.network'));
  };

  const toggle = async (next: boolean) => {
    if (next) {
      const result = await ensureReminderPermission();
      refreshPermission();
      if (result === 'blocked') return;
    }
    void save(
      next && times.length === 0
        ? { reminders: true, reminderTimes: [suggestTime([])] }
        : { reminders: next },
    );
  };

  const commit = () => {
    if (!editing) return;
    const next =
      editing.index < 0
        ? [...times, editing.value]
        : times.map((time, i) => (i === editing.index ? editing.value : time));
    setEditing(null);
    void save({ reminderTimes: normalizeTimes(next) });
  };

  const remove = () => {
    if (!editing || editing.index < 0) return;
    const next = times.filter((_, i) => i !== editing.index);
    setEditing(null);
    // The last time gone means no reminders.
    void save(next.length ? { reminderTimes: next } : { reminders: false, reminderTimes: [] });
  };

  const soft = scheme === 'dark' ? colors.surfaceMuted : tint.soft;
  const ink = scheme === 'dark' ? tint.mid : tint.strong;
  const label = t(`${kind}.reminders`);

  return (
    <Section>
      <Row
        icon="bell"
        label={label}
        value={enabled ? t('reminders.perDay', { count: times.length }) : t(`${kind}.remindersOff`)}
        end={<Toggle value={enabled} label={label} onChange={(next) => void toggle(next)} />}
      />

      {enabled && permission !== 'granted' ? (
        <PressableScale
          onPress={() =>
            permission === 'ask'
              ? void ensureReminderPermission().then(refreshPermission)
              : void Linking.openSettings()
          }
          accessibilityRole="button"
          accessibilityLabel={`${t('reminders.blocked')} ${t('reminders.turnOn')}`}
          style={[styles.warning, { backgroundColor: 'rgba(198,40,40,0.08)' }]}
        >
          <Icon name="alert" color={colors.danger} size={18} />
          <Text style={[styles.warningText, { color: colors.textPrimary }]}>
            {t('reminders.blocked')}
          </Text>
          <Text style={[styles.warningAction, { color: colors.danger }]}>
            {t('reminders.turnOn')}
          </Text>
        </PressableScale>
      ) : null}

      {enabled ? (
        <FadeUp style={styles.chips}>
          {times.map((time, index) => (
            <PressableScale
              key={time}
              onPress={() => setEditing({ index, value: time })}
              accessibilityRole="button"
              accessibilityLabel={formatTime(time, i18n.language)}
              accessibilityHint={t('reminders.editTime')}
              style={[styles.chip, { backgroundColor: soft }]}
            >
              <Icon name="clock" color={ink} size={14} strokeWidth={2.4} />
              <Text style={[styles.chipText, { color: ink }]}>
                {formatTime(time, i18n.language)}
              </Text>
            </PressableScale>
          ))}
          {times.length < REMINDER_MAX ? (
            <PressableScale
              onPress={() => setEditing({ index: -1, value: suggestTime(times) })}
              accessibilityRole="button"
              accessibilityLabel={t('reminders.add')}
              style={[styles.chip, styles.addChip, { borderColor: colors.border }]}
            >
              <Icon name="plus" color={colors.textSecondary} size={16} strokeWidth={2.6} />
            </PressableScale>
          ) : null}
        </FadeUp>
      ) : null}

      <BottomSheet
        visible={editing !== null}
        onClose={() => setEditing(null)}
        title={editing && editing.index >= 0 ? t('reminders.editTime') : t('reminders.newTime')}
      >
        {editing ? (
          <View style={styles.sheet}>
            <TimeWheel
              value={editing.value}
              onChange={(value) => setEditing((e) => (e ? { ...e, value } : e))}
              bandColor={soft}
            />
            <PrimaryButton label={t('reminders.save')} onPress={commit} />
            {editing.index >= 0 ? (
              <PressableScale
                onPress={remove}
                accessibilityRole="button"
                accessibilityLabel={t('reminders.remove')}
                style={styles.removeLink}
              >
                <Icon name="trash" color={colors.danger} size={18} />
                <Text style={[styles.removeText, { color: colors.danger }]}>
                  {t('reminders.remove')}
                </Text>
              </PressableScale>
            ) : null}
          </View>
        ) : null}
      </BottomSheet>
    </Section>
  );
}

const styles = StyleSheet.create({
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  chip: {
    minHeight: 40,
    paddingHorizontal: 14,
    borderRadius: radius.pill,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  addChip: {
    width: 48,
    justifyContent: 'center',
    paddingHorizontal: 0,
    borderWidth: 1.5,
    borderStyle: 'dashed',
  },
  chipText: { fontSize: 14, fontWeight: typography.weight.heavy, fontVariant: ['tabular-nums'] },
  warning: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radius.md,
  },
  warningText: { flex: 1, fontSize: 13, fontWeight: typography.weight.semibold, textAlign: 'left' },
  warningAction: { fontSize: 13, fontWeight: typography.weight.heavy },
  sheet: { gap: spacing.lg, paddingBottom: spacing.sm },
  removeLink: {
    height: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: -spacing.sm,
  },
  removeText: { fontSize: 15, fontWeight: typography.weight.bold },
});
