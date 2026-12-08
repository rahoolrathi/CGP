import { radius, spacing, typography } from '@cgb/ui-tokens';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { useOnline } from '../network/connectivity';
import { offlineNotice } from '../network/offlineNotice';
import { useTheme } from '../theme/ThemeProvider';
import { Icon } from './Icon';
import { PressableScale } from './PressableScale';
import { Spinner } from './Spinner';

/**
 * The one "couldn't load" state used across the app. When the phone is offline it says so
 * plainly, and it retries by itself as soon as the connection comes back.
 */
export function ErrorState({
  message,
  onRetry,
  compact,
  style,
}: {
  /** What failed, shown when the phone is online (the server or something else failed). */
  message: string;
  onRetry: () => void;
  /** Smaller layout for sheets and cards. */
  compact?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const online = useOnline();
  const [wasOnline, setWasOnline] = useState(online);
  const [reconnects, setReconnects] = useState(0);

  if (online !== wasOnline) {
    setWasOnline(online);
    if (online) setReconnects((n) => n + 1);
  }

  useEffect(() => {
    if (reconnects > 0) onRetry();
    // Only when the connection comes back, not when the caller's callback changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reconnects]);

  const [checking, setChecking] = useState(false);
  useEffect(() => {
    if (!checking) return;
    const timer = setTimeout(() => {
      setChecking(false);
      offlineNotice.show();
    }, 1200);
    return () => clearTimeout(timer);
  }, [checking]);

  const retry = () => {
    if (checking) return;
    if (online) onRetry();
    else setChecking(true);
  };

  const tile = compact ? 52 : 76;

  return (
    <View style={[styles.wrap, compact && styles.compact, style]} accessibilityLiveRegion="polite">
      <View
        style={[
          styles.tile,
          {
            width: tile,
            height: tile,
            borderRadius: tile * 0.32,
            backgroundColor: online ? colors.surfaceMuted : colors.primaryMuted,
          },
        ]}
      >
        <Icon
          name={online ? 'alert' : 'cloudOff'}
          color={online ? colors.textSecondary : colors.primary}
          size={compact ? 24 : 34}
          strokeWidth={2}
        />
      </View>
      <Text style={[styles.title, compact && styles.titleCompact, { color: colors.textPrimary }]}>
        {online ? message : t('network.offlineTitle')}
      </Text>
      {online ? null : (
        <Text style={[styles.body, { color: colors.textSecondary }]}>
          {t('network.offlineBody')}
        </Text>
      )}
      <PressableScale
        onPress={retry}
        accessibilityRole="button"
        accessibilityState={{ busy: checking }}
        style={[styles.button, { backgroundColor: colors.primary }]}
      >
        {checking ? (
          <Spinner color={colors.onPrimary} />
        ) : (
          <Icon name="sync" color={colors.onPrimary} size={16} strokeWidth={2.4} />
        )}
        <Text style={[styles.buttonText, { color: colors.onPrimary }]}>{t('common.retry')}</Text>
      </PressableScale>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.xxl,
  },
  compact: { paddingVertical: spacing.lg },
  tile: { alignItems: 'center', justifyContent: 'center', marginBottom: spacing.sm },
  title: {
    fontSize: 17,
    fontWeight: typography.weight.heavy,
    textAlign: 'center',
  },
  titleCompact: { fontSize: 15 },
  body: { fontSize: 14, lineHeight: 20, textAlign: 'center', maxWidth: 280 },
  button: {
    marginTop: spacing.md,
    height: 48,
    paddingHorizontal: 22,
    borderRadius: radius.pill,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  buttonText: { fontSize: 15, fontWeight: typography.weight.bold },
});
