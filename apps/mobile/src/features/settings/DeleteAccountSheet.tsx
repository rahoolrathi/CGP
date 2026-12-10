import { palette, radius, spacing, typography } from '@cgb/ui-tokens';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';
import { z } from 'zod';
import { ApiError, OfflineError, apiRequest } from '../../shared/api';
import { useTheme } from '../../shared/theme/ThemeProvider';
import { BottomSheet } from '../../shared/ui/BottomSheet';
import { Icon } from '../../shared/ui/Icon';
import { PressableScale } from '../../shared/ui/PressableScale';
import { sessionEnd } from '../auth/data/sessionEnd';
import { AuthField, RevealButton } from '../auth/ui/AuthField';
import { ErrorBanner } from '../auth/ui/parts';
import { useKeyboardHeight } from '../../shared/useKeyboardHeight';

type Failure = 'password' | 'admin' | 'network' | null;

/**
 * Deletes the person's account and everything they logged, after they confirm with their
 * password. Their roster entry stays, so they can sign up again later.
 */
export function DeleteAccountSheet({
  visible,
  onClose,
}: {
  visible: boolean;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const [password, setPassword] = useState('');
  const [shown, setShown] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<Failure>(null);
  const [shake, setShake] = useState(0);
  const [wasVisible, setWasVisible] = useState(visible);

  if (visible !== wasVisible) {
    setWasVisible(visible);
    if (visible) {
      setPassword('');
      setShown(false);
      setFailure(null);
    }
  }

  const remove = async () => {
    if (!password || busy) return;
    setBusy(true);
    setFailure(null);
    sessionEnd.selfDeleting(true);
    try {
      await apiRequest('POST', '/me/account/delete', z.unknown(), { password });
      // Signs out and shows "Your account is deleted" (unless the server's event got there first).
      sessionEnd.end('selfDeleted');
      sessionEnd.selfDeleting(false);
    } catch (error) {
      sessionEnd.selfDeleting(false);
      setBusy(false);
      setShake((n) => n + 1);
      if (error instanceof ApiError && error.status === 400) setFailure('password');
      else if (error instanceof ApiError && error.status === 409) setFailure('admin');
      else if (!(error instanceof OfflineError)) setFailure('network');
    }
  };

  const points = ['steps', 'social', 'roster'] as const;
  const keyboard = useKeyboardHeight();

  return (
    <BottomSheet visible={visible} onClose={busy ? () => undefined : onClose}>
      <View style={styles.body}>
        <View style={[styles.badge, { backgroundColor: `${colors.danger}1F` }]}>
          <Icon name="trash" color={colors.danger} size={28} strokeWidth={2.2} />
        </View>
        <Text style={[styles.title, { color: colors.textPrimary }]} accessibilityRole="header">
          {t('settings.deleteAccount.title')}
        </Text>
        {/* With the keyboard up there is little room: drop the list so the error and the
            button stay visible above it. */}
        {keyboard === 0 && (
          <View style={styles.points}>
            {points.map((p) => (
              <View key={p} style={styles.point}>
                <View style={[styles.dot, { backgroundColor: colors.danger }]} />
                <Text style={[styles.pointText, { color: colors.textSecondary }]}>
                  {t(`settings.deleteAccount.${p}`)}
                </Text>
              </View>
            ))}
          </View>
        )}
        {failure ? (
          <ErrorBanner message={t(`settings.deleteAccount.errors.${failure}`)} shakeKey={shake} />
        ) : null}
        <View style={styles.actions}>
          <AuthField
            icon="lock"
            label={t('auth.fields.password')}
            value={password}
            onChangeText={setPassword}
            secureTextEntry={!shown}
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="current-password"
            textContentType="password"
            returnKeyType="done"
            onSubmitEditing={() => void remove()}
            trailing={
              <RevealButton
                shown={shown}
                onToggle={() => setShown((v) => !v)}
                label={t(shown ? 'auth.fields.hide' : 'auth.fields.show')}
              />
            }
          />
          <PressableScale
            onPress={() => void remove()}
            disabled={!password || busy}
            accessibilityRole="button"
            accessibilityState={{ busy, disabled: !password || busy }}
            style={[
              styles.danger,
              { backgroundColor: colors.danger, opacity: !password || busy ? 0.5 : 1 },
            ]}
          >
            <Text style={styles.dangerText}>
              {t(busy ? 'settings.deleteAccount.deleting' : 'settings.deleteAccount.confirm')}
            </Text>
          </PressableScale>
          <PressableScale
            onPress={busy ? undefined : onClose}
            accessibilityRole="button"
            style={styles.cancel}
          >
            <Text style={[styles.cancelText, { color: colors.textSecondary }]}>
              {t('common.cancel')}
            </Text>
          </PressableScale>
        </View>
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  body: {
    alignItems: 'center',
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.sm,
    gap: spacing.sm,
  },
  badge: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: { fontSize: 20, fontWeight: typography.weight.heavy, textAlign: 'center' },
  points: { alignSelf: 'stretch', gap: 8, marginTop: spacing.xs },
  point: { flexDirection: 'row', gap: 10, alignItems: 'flex-start' },
  dot: { width: 6, height: 6, borderRadius: 3, marginTop: 8 },
  pointText: { flex: 1, fontSize: 14, lineHeight: 20 },
  actions: { alignSelf: 'stretch', marginTop: spacing.md, gap: spacing.sm },
  danger: {
    height: 52,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dangerText: { color: palette.neutral0, fontSize: 16, fontWeight: typography.weight.heavy },
  cancel: { height: 48, borderRadius: radius.lg, alignItems: 'center', justifyContent: 'center' },
  cancelText: { fontSize: 15, fontWeight: typography.weight.bold },
});
