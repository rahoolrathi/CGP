import { palette, spacing, typography } from '@cgb/ui-tokens';
import * as ImagePicker from 'expo-image-picker';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { useTheme } from '../../../shared/theme/ThemeProvider';
import { BottomSheet } from '../../../shared/ui/BottomSheet';
import { Icon, type IconName } from '../../../shared/ui/Icon';
import { PressableScale } from '../../../shared/ui/PressableScale';
import { profileActions } from '../data/profileStore';

/** Max side after the crop, to keep the upload small; the server also enforces a 5 MB cap. */
const MAX_PHOTO_BYTES = 5 * 1024 * 1024;

interface PhotoEditSheetProps {
  visible: boolean;
  onClose: () => void;
  hasPhoto: boolean;
  onToast: (message: string) => void;
}

/** A sheet with "Choose photo" and, once one is set, "Remove photo". */
export function PhotoEditSheet({ visible, onClose, hasPhoto, onToast }: PhotoEditSheetProps) {
  const { t } = useTranslation();
  const [busy, setBusy] = useState(false);

  const choose = async () => {
    const granted = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!granted.granted) {
      onClose();
      onToast(t('profile.photo.noAccess'));
      return;
    }

    const picked = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.6,
      base64: true,
    });
    if (picked.canceled) return;

    const asset = picked.assets[0];
    if (!asset?.base64) {
      onClose();
      onToast(t('profile.photo.failed'));
      return;
    }

    // Base64 inflates size by ~1/3; check before sending rather than let the server reject it.
    if (asset.base64.length * 0.75 > MAX_PHOTO_BYTES) {
      onClose();
      onToast(t('profile.photo.tooLarge'));
      return;
    }

    setBusy(true);
    const ok = await profileActions.setPhoto(asset.base64, 'image/jpeg');
    setBusy(false);
    onClose();
    onToast(t(ok ? 'profile.photo.updated' : 'profile.photo.failed'));
  };

  const remove = async () => {
    setBusy(true);
    const ok = await profileActions.removePhoto();
    setBusy(false);
    onClose();
    onToast(t(ok ? 'profile.photo.removed' : 'profile.photo.failed'));
  };

  return (
    <BottomSheet visible={visible} onClose={busy ? () => undefined : onClose}>
      {busy ? (
        <View style={styles.busy}>
          <ActivityIndicator />
        </View>
      ) : (
        <View style={styles.list}>
          <Action icon="pencil" label={t('profile.photo.choose')} onPress={() => void choose()} />
          {hasPhoto ? (
            <Action
              icon="trash"
              label={t('profile.photo.remove')}
              danger
              onPress={() => void remove()}
            />
          ) : null}
        </View>
      )}
    </BottomSheet>
  );
}

function Action({
  icon,
  label,
  danger,
  onPress,
}: {
  icon: IconName;
  label: string;
  danger?: boolean;
  onPress: () => void;
}) {
  const { colors } = useTheme();
  const tint = danger ? palette.danger : colors.textPrimary;
  return (
    <PressableScale style={styles.row} onPress={onPress}>
      <Icon name={icon} size={20} color={tint} />
      <Text style={[styles.rowText, { color: tint }]}>{label}</Text>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  list: { gap: spacing.xs, paddingBottom: spacing.sm },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.md,
    minHeight: 48,
  },
  rowText: { fontSize: 16, fontWeight: typography.weight.semibold },
  busy: { paddingVertical: spacing.xl, alignItems: 'center' },
});
