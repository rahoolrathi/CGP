import { palette, radius, spacing, typography } from '@cgb/ui-tokens';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Defs, RadialGradient, Rect, Stop } from 'react-native-svg';
import { useTheme } from '../../shared/theme/ThemeProvider';
import { BottomSheet } from '../../shared/ui/BottomSheet';
import { Icon } from '../../shared/ui/Icon';
import { PressableScale } from '../../shared/ui/PressableScale';
import { announcementText } from './data/model';
import { timeAgo } from './timeAgo';

export interface AnnouncementView {
  titleEn: string;
  titleAr: string;
  bodyEn: string;
  bodyAr: string;
  publishedAt: string;
  /** Unknown when opened from an old notification. */
  forEveryone?: boolean;
}

/** The full announcement, opened from the Home card or from Notifications. */
export function AnnouncementSheet({
  announcement,
  onClose,
}: {
  announcement: AnnouncementView | null;
  onClose: () => void;
}) {
  const { t, i18n } = useTranslation();
  const { colors } = useTheme();
  // Keeps the last one on screen while the sheet slides away.
  const [shown, setShown] = useState(announcement);
  if (announcement && announcement !== shown) setShown(announcement);
  const text = shown ? announcementText(shown, i18n.language) : null;

  return (
    <BottomSheet visible={announcement !== null} onClose={onClose}>
      {shown && text ? (
        <View style={styles.content} accessibilityLabel={text.title}>
          <View style={styles.art}>
            <Svg
              style={StyleSheet.absoluteFill}
              viewBox="0 0 340 150"
              preserveAspectRatio="xMidYMid slice"
            >
              <Defs>
                <RadialGradient id="annArt" cx="300" cy="0" r="340" gradientUnits="userSpaceOnUse">
                  <Stop offset="0" stopColor="#B3294F" />
                  <Stop offset="0.5" stopColor={palette.maroon500} />
                  <Stop offset="1" stopColor={palette.maroon900} />
                </RadialGradient>
              </Defs>
              <Rect width="340" height="150" fill="url(#annArt)" />
            </Svg>
            <Icon name="megaphone" size={64} color="#E7C766" strokeWidth={1.6} />
          </View>
          <View style={styles.metaRow}>
            {shown.forEveryone !== undefined && (
              <Text
                style={[
                  styles.chip,
                  { backgroundColor: colors.primaryMuted, color: colors.primary },
                ]}
              >
                {t(shown.forEveryone ? 'announcements.everyone' : 'announcements.yourDepartment')}
              </Text>
            )}
            <Text style={[styles.when, { color: colors.textSecondary }]}>
              {timeAgo(shown.publishedAt, t)}
            </Text>
          </View>
          <Text style={[styles.title, { color: colors.textPrimary }]} accessibilityRole="header">
            {text.title}
          </Text>
          <Text style={[styles.body, { color: colors.textSecondary }]}>{text.body}</Text>
          <PressableScale
            onPress={onClose}
            accessibilityRole="button"
            style={[styles.button, { backgroundColor: colors.primary }]}
          >
            <Text style={[styles.buttonText, { color: colors.onPrimary }]}>
              {t('announcements.gotIt')}
            </Text>
          </PressableScale>
        </View>
      ) : null}
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: spacing.xl, paddingBottom: spacing.lg },
  art: {
    height: 150,
    borderRadius: 22,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginTop: 18 },
  chip: {
    paddingHorizontal: 10,
    paddingVertical: spacing.xs,
    borderRadius: radius.pill,
    overflow: 'hidden',
    fontSize: 12,
    fontWeight: typography.weight.heavy,
  },
  when: { fontSize: 12, fontWeight: typography.weight.semibold },
  title: {
    marginTop: 10,
    fontSize: 22,
    fontWeight: typography.weight.heavy,
    textAlign: 'left',
  },
  body: { marginTop: 10, fontSize: 15, lineHeight: 24, textAlign: 'left' },
  button: {
    marginTop: 22,
    height: 54,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttonText: { fontSize: 16, fontWeight: typography.weight.heavy },
});
