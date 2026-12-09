import { spacing, typography } from '@cgb/ui-tokens';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Animated, StyleSheet, Text, View } from 'react-native';
import { useTheme } from '../../../shared/theme/ThemeProvider';
import { BottomSheet } from '../../../shared/ui/BottomSheet';
import { Icon, type IconName } from '../../../shared/ui/Icon';
import { useReduceMotion } from '../../../shared/useReduceMotion';
import { sessionEnd, useSessionEndReason, type SessionEndReason } from '../data/sessionEnd';
import { PrimaryButton } from './PrimaryButton';

const ICONS: Record<SessionEndReason, IconName> = {
  accountRemoved: 'user',
  selfDeleted: 'check',
  signedOut: 'logout',
  passwordReset: 'key',
  expired: 'clock',
};

/** Rises over Sign in after the server ended the session, saying why. */
export function SessionEndedSheet() {
  const { t } = useTranslation();
  const { colors, scheme } = useTheme();
  const reason = useSessionEndReason();
  const reduceMotion = useReduceMotion();
  const [pop] = useState(() => new Animated.Value(1));
  // Keep the last reason while the sheet slides away.
  const [shown, setShown] = useState<SessionEndReason>('expired');
  if (reason && reason !== shown) setShown(reason);

  useEffect(() => {
    if (!reason) return;
    if (reduceMotion) return;
    pop.setValue(0.6);
    const animation = Animated.spring(pop, {
      toValue: 1,
      speed: 14,
      bounciness: 12,
      useNativeDriver: true,
    });
    animation.start();
    return () => animation.stop();
  }, [reason, reduceMotion, pop]);

  const danger = shown === 'accountRemoved';
  const tint = danger ? colors.danger : colors.primary;

  return (
    <BottomSheet visible={reason !== null} onClose={sessionEnd.dismiss}>
      <View style={styles.body} accessibilityLiveRegion="assertive">
        <Animated.View
          style={[
            styles.badge,
            {
              backgroundColor: danger
                ? scheme === 'dark'
                  ? 'rgba(239,107,107,0.14)'
                  : 'rgba(198,40,40,0.10)'
                : colors.primaryMuted,
              transform: [{ scale: pop }],
            },
          ]}
        >
          <Icon name={ICONS[shown]} color={tint} size={36} strokeWidth={2.2} />
          {danger ? (
            <View style={[styles.mark, { backgroundColor: tint, borderColor: colors.surface }]}>
              <Icon name="close" color={colors.onPrimary} size={14} strokeWidth={3} />
            </View>
          ) : null}
        </Animated.View>
        <Text style={[styles.title, { color: colors.textPrimary }]} accessibilityRole="header">
          {t(`auth.sessionEnded.${shown}.title`)}
        </Text>
        <Text style={[styles.text, { color: colors.textSecondary }]}>
          {t(`auth.sessionEnded.${shown}.body`)}
        </Text>
        <View style={styles.actions}>
          <PrimaryButton label={t('auth.sessionEnded.ok')} onPress={sessionEnd.dismiss} />
        </View>
      </View>
    </BottomSheet>
  );
}

const BADGE = 84;

const styles = StyleSheet.create({
  body: {
    alignItems: 'center',
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.md,
    gap: spacing.sm,
  },
  badge: {
    width: BADGE,
    height: BADGE,
    borderRadius: BADGE / 2,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.sm,
  },
  mark: {
    position: 'absolute',
    bottom: 2,
    end: 2,
    width: 26,
    height: 26,
    borderRadius: 13,
    borderWidth: 3,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: { fontSize: 20, fontWeight: typography.weight.heavy, textAlign: 'center' },
  text: { fontSize: 14, lineHeight: 20, textAlign: 'center', maxWidth: 300 },
  actions: { alignSelf: 'stretch', marginTop: spacing.lg },
});
