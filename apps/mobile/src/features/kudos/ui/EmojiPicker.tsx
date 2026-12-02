import { radius, spacing, typography } from '@cgb/ui-tokens';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useTheme } from '../../../shared/theme/ThemeProvider';
import { Icon } from '../../../shared/ui/Icon';
import { PressableScale } from '../../../shared/ui/PressableScale';
import { emojiSections, type EmojiEntry } from '../data/emoji';
import { BottomSheet } from '../../../shared/ui/BottomSheet';

const COLUMNS = 8;

interface EmojiPickerProps {
  visible: boolean;
  /** Emojis I already used on this post or comment; picking one again removes it. */
  mine: string[];
  onPick: (emoji: string) => void;
  onClose: () => void;
}

/** Any-emoji reaction picker with search, in sections like Slack's. */
export function EmojiPicker({ visible, mine, onPick, onClose }: EmojiPickerProps) {
  const { t } = useTranslation();
  const { colors, scheme } = useTheme();
  const [query, setQuery] = useState('');
  const dark = scheme === 'dark';

  const sections = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q)
      return emojiSections.map((s) => ({
        id: s.id,
        title: t(`kudos.picker.sections.${s.id}`),
        items: s.items,
      }));
    const seen = new Set<string>();
    const hits: EmojiEntry[] = [];
    for (const section of emojiSections) {
      for (const item of section.items) {
        if (seen.has(item.emoji)) continue;
        const name = t(`kudos.emoji.${item.key}`).toLowerCase();
        if (name.includes(q) || item.key.toLowerCase().includes(q)) {
          seen.add(item.emoji);
          hits.push(item);
        }
      }
    }
    return hits.length ? [{ id: 'results', title: t('kudos.picker.results'), items: hits }] : [];
  }, [query, t]);

  const close = () => {
    setQuery('');
    onClose();
  };

  return (
    <BottomSheet
      visible={visible}
      onClose={close}
      title={t('kudos.picker.title')}
      titleAside={mine.length ? t('kudos.picker.yours', { emojis: mine.join(' ') }) : undefined}
      heightRatio={0.72}
      header={
        <View style={[styles.search, { backgroundColor: colors.surfaceMuted }]}>
          <Icon name="search" color={colors.textSecondary} size={18} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder={t('kudos.picker.search')}
            placeholderTextColor={colors.textSecondary}
            accessibilityLabel={t('kudos.picker.search')}
            autoCorrect={false}
            style={[styles.searchInput, { color: colors.textPrimary }]}
          />
        </View>
      }
    >
      <ScrollView
        style={styles.list}
        contentContainerStyle={styles.listContent}
        keyboardShouldPersistTaps="handled"
      >
        {sections.map((section) => (
          <View key={section.id}>
            <Text style={[styles.sectionTitle, { color: colors.textSecondary }]}>
              {section.title}
            </Text>
            <View style={styles.grid}>
              {section.items.map((item) => {
                const on = mine.includes(item.emoji);
                return (
                  <PressableScale
                    key={item.emoji}
                    onPress={() => {
                      setQuery('');
                      onPick(item.emoji);
                    }}
                    pressedScale={0.8}
                    accessibilityRole="button"
                    accessibilityState={{ selected: on }}
                    accessibilityLabel={t(`kudos.emoji.${item.key}`)}
                    style={[
                      styles.cell,
                      on && {
                        backgroundColor: dark ? 'rgba(201,97,127,0.18)' : colors.primaryMuted,
                        borderColor: colors.primary,
                      },
                    ]}
                  >
                    <Text style={styles.emoji} allowFontScaling={false}>
                      {item.emoji}
                    </Text>
                  </PressableScale>
                );
              })}
            </View>
          </View>
        ))}
        {sections.length === 0 && (
          <Text style={[styles.empty, { color: colors.textSecondary }]}>
            {t('kudos.picker.none', { query: query.trim() })}
          </Text>
        )}
      </ScrollView>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  search: {
    height: 44,
    borderRadius: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 14,
  },
  searchInput: { flex: 1, fontSize: 15, paddingVertical: 0, textAlign: 'left' },
  list: { flex: 1 },
  listContent: { paddingHorizontal: spacing.md, paddingBottom: spacing.lg },
  sectionTitle: {
    fontSize: 12,
    fontWeight: typography.weight.bold,
    paddingHorizontal: 6,
    paddingTop: 12,
    paddingBottom: 6,
    textAlign: 'left',
  },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  cell: {
    width: `${100 / COLUMNS}%`,
    height: 48,
    borderRadius: radius.md,
    borderWidth: 1.5,
    borderColor: 'transparent',
    alignItems: 'center',
    justifyContent: 'center',
  },
  emoji: { fontSize: 26 },
  empty: { textAlign: 'center', paddingVertical: 48, fontSize: 14 },
});
