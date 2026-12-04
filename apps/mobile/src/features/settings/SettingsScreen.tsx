import { supportedLanguages } from '@cgb/i18n';
import { radius, spacing, typography } from '@cgb/ui-tokens';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Animated,
  I18nManager,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type LayoutChangeEvent,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ScreenHeader } from '../../shared/navigation/ScreenHeader';
import { changeLanguage, currentLanguage } from '../../shared/i18n';
import { themePreferences, useTheme } from '../../shared/theme/ThemeProvider';
import { Icon, type IconName } from '../../shared/ui/Icon';
import { useReduceMotion } from '../../shared/useReduceMotion';
import { Section } from '../profile/ui/controls';

const THEME_ICON: Record<(typeof themePreferences)[number], IconName> = {
  system: 'settings',
  light: 'sun',
  dark: 'moon',
};

export function SettingsScreen() {
  const { t } = useTranslation();
  const { preference, setPreference } = useTheme();
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <ScreenHeader title={t('settings.title')} />
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + spacing.xl }]}
        overScrollMode="never"
        bounces={false}
      >
        <Section title={t('common.language')}>
          <Segmented
            label={t('common.language')}
            selected={currentLanguage()}
            onSelect={(language) => void changeLanguage(language)}
            options={supportedLanguages.map((value) => ({
              value,
              label: t(`settings.languages.${value}`),
              icon: 'globe' as const,
            }))}
          />
        </Section>
        <Section title={t('common.theme')}>
          <Segmented
            label={t('common.theme')}
            selected={preference}
            onSelect={setPreference}
            options={themePreferences.map((value) => ({
              value,
              label: t(`settings.themes.${value}`),
              icon: THEME_ICON[value],
            }))}
          />
        </Section>
      </ScrollView>
    </View>
  );
}

/** Segmented control with a thumb that slides to the chosen option. */
function Segmented<T extends string>({
  label,
  options,
  selected,
  onSelect,
}: {
  label: string;
  options: { value: T; label: string; icon: IconName }[];
  selected: T;
  onSelect: (value: T) => void;
}) {
  const { colors, scheme } = useTheme();
  const reduceMotion = useReduceMotion();
  const [width, setWidth] = useState(0);
  const index = Math.max(
    options.findIndex((o) => o.value === selected),
    0,
  );
  const [slide] = useState(() => new Animated.Value(index));

  useEffect(() => {
    if (reduceMotion) slide.setValue(index);
    else Animated.spring(slide, { toValue: index, useNativeDriver: true, speed: 18 }).start();
  }, [index, slide, reduceMotion]);

  const segment = width > 0 ? (width - PAD * 2) / options.length : 0;
  const dir = I18nManager.isRTL ? -1 : 1;
  const onLayout = (e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width);

  return (
    <View
      onLayout={onLayout}
      style={[styles.track, { backgroundColor: colors.surfaceMuted }]}
      accessibilityRole="radiogroup"
      accessibilityLabel={label}
    >
      {segment > 0 ? (
        <Animated.View
          style={[
            styles.thumb,
            {
              width: segment,
              backgroundColor: scheme === 'dark' ? colors.primary : colors.surface,
              transform: [
                {
                  translateX: slide.interpolate({
                    inputRange: [0, Math.max(options.length - 1, 1)],
                    outputRange: [0, dir * segment * Math.max(options.length - 1, 1)],
                  }),
                },
              ],
            },
          ]}
        />
      ) : null}
      {options.map((option) => {
        const on = option.value === selected;
        const ink = on
          ? scheme === 'dark'
            ? colors.onPrimary
            : colors.primary
          : colors.textSecondary;
        return (
          <Pressable
            key={option.value}
            onPress={() => onSelect(option.value)}
            accessibilityRole="radio"
            accessibilityState={{ selected: on }}
            accessibilityLabel={option.label}
            style={styles.option}
          >
            <Icon name={option.icon} color={ink} size={17} strokeWidth={2.3} />
            <Text style={[styles.optionText, { color: ink }]} numberOfLines={1}>
              {option.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const PAD = 4;

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { padding: spacing.lg, gap: spacing.md },
  track: { flexDirection: 'row', borderRadius: radius.pill, padding: PAD },
  thumb: {
    position: 'absolute',
    top: PAD,
    bottom: PAD,
    start: PAD,
    borderRadius: radius.pill,
    boxShadow: '0 2px 8px rgba(0,0,0,0.10)',
  },
  option: {
    flex: 1,
    height: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  optionText: { fontSize: 14, fontWeight: typography.weight.bold },
});
