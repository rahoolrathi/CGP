import { palette, radius, spacing, typography } from '@cgb/ui-tokens';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';
import { useTheme } from '../../../shared/theme/ThemeProvider';
import { avatarColor, initialsOf } from '../../../shared/ui/avatar';
import { BottomSheet } from '../../../shared/ui/BottomSheet';
import { BrandLoader } from '../../../shared/ui/BrandLoader';
import { Icon } from '../../../shared/ui/Icon';
import { PressableScale } from '../../../shared/ui/PressableScale';
import { AuthError, authRepository } from '../../auth/data';
import { checkPassword } from '../../auth/data/password';
import { sessionActions } from '../../auth/data/session';
import { useCurrentEmployee } from '../../identity/currentEmployee';
import { AuthField, RevealButton } from '../../auth/ui/AuthField';
import { PasswordChecklist } from '../../auth/ui/PasswordChecklist';
import { ErrorBanner } from '../../auth/ui/parts';
import { PrimaryButton } from '../../auth/ui/PrimaryButton';
import type { Device } from '../data';
import { profileActions } from '../data/profileStore';

export type AccountSheet = 'password' | 'devices' | 'signOut';

interface AccountSheetsProps {
  sheet: AccountSheet | null;
  devices: Device[];
  onClose: () => void;
  onToast: (message: string) => void;
}

export function AccountSheets({ sheet, devices, onClose, onToast }: AccountSheetsProps) {
  const { t } = useTranslation();
  return (
    <>
      <BottomSheet
        visible={sheet === 'password'}
        onClose={onClose}
        title={t('profile.changePassword')}
      >
        <PasswordForm
          onDone={() => {
            onClose();
            onToast(t('profile.passwordChanged'));
          }}
        />
      </BottomSheet>
      <BottomSheet visible={sheet === 'devices'} onClose={onClose} title={t('profile.devices')}>
        <DeviceList devices={devices} onToast={onToast} />
      </BottomSheet>
      <BottomSheet visible={sheet === 'signOut'} onClose={onClose}>
        <SignOutConfirm onCancel={onClose} />
      </BottomSheet>
    </>
  );
}

function PasswordForm({ onDone }: { onDone: () => void }) {
  const { t } = useTranslation();
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  const [shown, setShown] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [shakeKey, setShakeKey] = useState(0);
  const check = checkPassword(next, confirm);
  const ready = current.length > 0 && check.valid;

  const save = async () => {
    if (!ready || busy) return;
    setBusy(true);
    setError(null);
    try {
      await authRepository.changePassword(current, next);
      onDone();
    } catch (caught) {
      setShakeKey((k) => k + 1);
      const code = caught instanceof AuthError ? caught.code : 'network';
      setError(
        t(
          code === 'invalid'
            ? 'profile.wrongPassword'
            : code === 'weakPassword' || code === 'breachedPassword'
              ? `auth.errors.${code}`
              : 'auth.errors.network',
        ),
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={styles.form}>
      {error ? <ErrorBanner message={error} shakeKey={shakeKey} /> : null}
      <AuthField
        icon="lock"
        label={t('profile.currentPassword')}
        value={current}
        onChangeText={setCurrent}
        secureTextEntry={!shown}
        autoCapitalize="none"
        autoComplete="current-password"
        trailing={
          <RevealButton
            shown={shown}
            onToggle={() => setShown((v) => !v)}
            label={t(shown ? 'auth.fields.hide' : 'auth.fields.show')}
          />
        }
      />
      <AuthField
        icon="key"
        label={t('auth.fields.newPassword')}
        value={next}
        onChangeText={setNext}
        secureTextEntry={!shown}
        autoCapitalize="none"
        autoComplete="new-password"
      />
      <AuthField
        icon="copy"
        label={t('auth.fields.confirm')}
        value={confirm}
        onChangeText={setConfirm}
        secureTextEntry={!shown}
        autoCapitalize="none"
        autoComplete="new-password"
        invalid={check.mismatch}
        valid={check.matches}
      />
      <PasswordChecklist check={check} length={next.length} />
      <PrimaryButton
        label={t('profile.updatePassword')}
        onPress={() => void save()}
        disabled={!ready}
        busy={busy}
      />
    </View>
  );
}

function DeviceList({ devices, onToast }: { devices: Device[]; onToast: (m: string) => void }) {
  const { t, i18n } = useTranslation();
  const { colors } = useTheme();
  const [removing, setRemoving] = useState<string | null>(null);

  const remove = async (device: Device) => {
    setRemoving(device.id);
    const ok = await profileActions.removeDevice(device.id);
    setRemoving(null);
    onToast(t(ok ? 'profile.deviceRemoved' : 'auth.errors.network'));
  };

  return (
    <View style={styles.form}>
      {devices.map((device) => (
        <View key={device.id} style={[styles.device, { backgroundColor: colors.background }]}>
          <View
            style={[
              styles.deviceIcon,
              { backgroundColor: device.current ? colors.primaryMuted : colors.surfaceMuted },
            ]}
          >
            <Icon
              name="phone"
              color={device.current ? colors.primary : colors.textSecondary}
              size={20}
            />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[styles.deviceName, { color: colors.textPrimary }]}>{device.name}</Text>
            <Text
              style={[
                styles.deviceSub,
                { color: device.current ? colors.success : colors.textSecondary },
              ]}
            >
              {device.current
                ? t('profile.thisDevice')
                : new Date(device.lastActiveAt).toLocaleDateString(i18n.language, {
                    day: 'numeric',
                    month: 'short',
                  })}
            </Text>
          </View>
          {!device.current ? (
            <PressableScale
              onPress={() => void remove(device)}
              disabled={removing === device.id}
              accessibilityRole="button"
              accessibilityLabel={t('profile.removeDevice', { name: device.name })}
              style={[
                styles.removeButton,
                { borderColor: colors.danger, opacity: removing === device.id ? 0.4 : 1 },
              ]}
            >
              <Icon name="logout" color={colors.danger} size={18} />
            </PressableScale>
          ) : null}
        </View>
      ))}
    </View>
  );
}

export function SignOutConfirm({ onCancel }: { onCancel: () => void }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const [busy, setBusy] = useState(false);
  const employee = useCurrentEmployee();

  const signOut = async () => {
    setBusy(true);
    try {
      await authRepository.signOut();
    } catch {
      // Signing out on this phone must always work, even offline.
    }
    profileActions.clear();
    sessionActions.signOut();
  };

  return (
    <View style={[styles.form, styles.center]}>
      <View style={[styles.signOutHalo, { borderColor: colors.primaryMuted }]}>
        <View style={[styles.signOutIcon, { backgroundColor: colors.primaryMuted }]}>
          <Icon name="logout" color={colors.primary} size={28} strokeWidth={2.2} />
        </View>
      </View>
      <Text style={[styles.confirmTitle, { color: colors.textPrimary }]} accessibilityRole="header">
        {t('profile.signOutQuestion')}
      </Text>
      {employee.fullName ? (
        <View style={[styles.who, { backgroundColor: colors.surfaceMuted }]}>
          <View style={[styles.whoAvatar, { backgroundColor: avatarColor(employee.id) }]}>
            <Text style={styles.whoInitials}>{initialsOf(employee.fullName)}</Text>
          </View>
          <Text style={[styles.whoName, { color: colors.textPrimary }]} numberOfLines={1}>
            {employee.fullName}
          </Text>
        </View>
      ) : null}
      <View style={styles.confirmRow}>
        <PressableScale
          onPress={onCancel}
          accessibilityRole="button"
          style={[styles.confirmButton, { backgroundColor: colors.surfaceMuted }]}
        >
          <Text style={[styles.confirmText, { color: colors.textPrimary }]}>
            {t('common.cancel')}
          </Text>
        </PressableScale>
        <PressableScale
          onPress={() => void signOut()}
          disabled={busy}
          accessibilityRole="button"
          accessibilityState={{ busy }}
          style={[
            styles.confirmButton,
            {
              backgroundColor: palette.maroon500,
              boxShadow: busy ? undefined : '0 10px 22px rgba(138, 21, 56, 0.28)',
            },
          ]}
        >
          {busy ? (
            <BrandLoader variant="mark" color={palette.neutral0} size={26} label={false} />
          ) : (
            <Text style={[styles.confirmText, { color: palette.neutral0 }]}>
              {t('profile.signOut')}
            </Text>
          )}
        </PressableScale>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  form: { paddingHorizontal: spacing.xl, paddingTop: spacing.sm, gap: spacing.md },
  center: { alignItems: 'center' },
  device: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 12,
    borderRadius: radius.md + 4,
  },
  deviceIcon: {
    width: 42,
    height: 42,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  deviceName: { fontSize: 15, fontWeight: typography.weight.heavy, textAlign: 'left' },
  deviceSub: { fontSize: 13, fontWeight: typography.weight.semibold, textAlign: 'left' },
  removeButton: {
    width: 44,
    height: 44,
    borderRadius: radius.pill,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  signOutHalo: {
    padding: 6,
    borderRadius: radius.pill,
    borderWidth: 1.5,
    marginTop: spacing.sm,
  },
  signOutIcon: {
    width: 64,
    height: 64,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  who: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    maxWidth: '100%',
    paddingStart: 4,
    paddingEnd: 14,
    height: 40,
    borderRadius: radius.pill,
  },
  whoAvatar: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  whoInitials: { color: palette.neutral0, fontSize: 12, fontWeight: typography.weight.heavy },
  whoName: { flexShrink: 1, fontSize: 14, fontWeight: typography.weight.bold },
  confirmTitle: { fontSize: 20, fontWeight: typography.weight.heavy },
  confirmRow: { flexDirection: 'row', gap: 10, alignSelf: 'stretch', marginTop: spacing.sm },
  confirmButton: {
    flex: 1,
    height: 56,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  confirmText: { fontSize: 16, fontWeight: typography.weight.heavy },
});
