import { radius, spacing, typography } from '@cgb/ui-tokens';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';
import { z } from 'zod';
import { apiRequest, OfflineError } from '../../../shared/api';
import { useTheme } from '../../../shared/theme/ThemeProvider';
import { BottomSheet } from '../../../shared/ui/BottomSheet';
import { Icon } from '../../../shared/ui/Icon';
import { PressableScale } from '../../../shared/ui/PressableScale';

export interface ReportTarget {
  postId: string;
  commentId?: string;
}

const reasons = ['offensive', 'harassment', 'spam', 'other'] as const;

/** Reports a kudos post or comment to the admins, with one tap on a reason. */
export function ReportSheet({
  target,
  onClose,
  onDone,
}: {
  target: ReportTarget | null;
  onClose: () => void;
  /** Called with whether the report reached the server. */
  onDone: (ok: boolean) => void;
}) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const [busy, setBusy] = useState<string | null>(null);

  const send = async (reason: (typeof reasons)[number]) => {
    if (!target || busy) return;
    setBusy(reason);
    try {
      await apiRequest('POST', `/kudos/${target.postId}/reports`, z.unknown(), {
        commentId: target.commentId ?? null,
        reason,
      });
      onDone(true);
    } catch (error) {
      // Offline already explains itself.
      if (!(error instanceof OfflineError)) onDone(false);
    } finally {
      setBusy(null);
    }
  };

  return (
    <BottomSheet
      visible={target !== null}
      onClose={onClose}
      title={t(target?.commentId ? 'kudos.report.commentTitle' : 'kudos.report.postTitle')}
    >
      <View style={styles.body}>
        <Text style={[styles.hint, { color: colors.textSecondary }]}>{t('kudos.report.hint')}</Text>
        {reasons.map((reason) => (
          <PressableScale
            key={reason}
            onPress={() => void send(reason)}
            disabled={busy !== null}
            accessibilityRole="button"
            accessibilityState={{ busy: busy === reason }}
            style={[
              styles.row,
              { backgroundColor: colors.surfaceMuted, opacity: busy && busy !== reason ? 0.5 : 1 },
            ]}
          >
            <Text style={[styles.rowText, { color: colors.textPrimary }]}>
              {t(`kudos.report.reasons.${reason}`)}
            </Text>
            <Icon
              name={busy === reason ? 'sync' : 'chevron'}
              color={colors.textSecondary}
              size={18}
            />
          </PressableScale>
        ))}
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  body: { paddingHorizontal: spacing.xl, gap: spacing.sm },
  hint: { fontSize: 14, lineHeight: 20, marginBottom: spacing.xs },
  row: {
    minHeight: 52,
    borderRadius: radius.lg,
    paddingHorizontal: spacing.lg,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  rowText: { fontSize: 15, fontWeight: typography.weight.semibold },
});
