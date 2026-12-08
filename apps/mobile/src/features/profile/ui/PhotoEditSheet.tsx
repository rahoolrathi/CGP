import { palette, radius, spacing, typography } from '@cgb/ui-tokens';
import * as ImagePicker from 'expo-image-picker';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';
import { useTheme } from '../../../shared/theme/ThemeProvider';
import { BottomSheet } from '../../../shared/ui/BottomSheet';
import { Icon, type IconName } from '../../../shared/ui/Icon';
import { PressableScale } from '../../../shared/ui/PressableScale';
import { Spinner } from '../../../shared/ui/Spinner';
import { profileActions } from '../data/profileStore';

/** Max side after the crop, to keep the upload small; the server also enforces a 5 MB cap. */
const MAX_PHOTO_BYTES = 5 * 1024 * 1024;

interface PhotoEditSheetProps {
  visible: boolean;
  onClose: () => void;
  hasPhoto: boolean;
  onToast: (message: string) => void;
}

/** "Take photo", "Choose photo" and, once one is set, "Remove photo". */
export function PhotoEditSheet({ visible, onClose, hasPhoto, onToast }: PhotoEditSheetProps) {
  const { t } = useTranslation();
  const [busy, setBusy] = useState(false);

  const choose = async (source: 'camera' | 'library') => {
    const granted =
      source === 'camera'
        ? await ImagePicker.requestCameraPermissionsAsync()
        : await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!granted.granted) {
      onClose();
      onToast(t(source === 'camera' ? 'profile.photo.noCamera' : 'profile.photo.noAccess'));
      return;
    }

    const options: ImagePicker.ImagePickerOptions = {
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.6,
      base64: true,
    };
    const picked =
      source === 'camera'
        ? await ImagePicker.launchCameraAsync({
            ...options,
            cameraType: ImagePicker.CameraType.front,
          })
        : await ImagePicker.launchImageLibraryAsync(options);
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
          <Spinner color={palette.maroon500} size={28} />
        </View>
      ) : (
        <View style={styles.list}>
          <Action
            icon="camera"
            label={t('profile.photo.take')}
            onPress={() => void choose('camera')}
          />
          <Action
            icon="file"
            label={t('profile.photo.choose')}
            onPress={() => void choose('library')}
          />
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
  const tint = danger ? colors.danger : colors.textPrimary;
  return (
    <PressableScale style={styles.row} onPress={onPress} accessibilityRole="button">
      <View
        style={[
          styles.rowIcon,
          { backgroundColor: danger ? 'rgba(198,40,40,0.1)' : colors.primaryMuted },
        ]}
      >
        <Icon name={icon} size={20} color={danger ? colors.danger : colors.primary} />
      </View>
      <Text style={[styles.rowText, { color: tint }]}>{label}</Text>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  list: { gap: spacing.xs, paddingHorizontal: spacing.xl, paddingBottom: spacing.sm },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.sm,
    minHeight: 56,
  },
  rowIcon: {
    width: 40,
    height: 40,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowText: { fontSize: 16, fontWeight: typography.weight.semibold },
  busy: { paddingVertical: spacing.xl, alignItems: 'center' },
});
