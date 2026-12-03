import { palette } from '@cgb/ui-tokens';
import type { TFunction } from 'i18next';
import { daysBetween } from '../../../shared/dates';
import type { IconName } from '../../../shared/ui/Icon';
import { STEPS_PER_KM, type ChallengeSummary, type ChallengeTheme, type EmblemIcon } from '../data';

interface ThemeLook {
  /** Banner and card gradient, top-left to bottom-right. */
  banner: [string, string];
  emblem: [string, string];
  /** Small caps label on the dark gradient. */
  tag: string;
  ring: string;
  shadow: string;
}

export const looks: Record<ChallengeTheme, ThemeLook> = {
  maroon: {
    banner: [palette.maroon400, palette.maroon700],
    emblem: ['#C2416A', '#7A1230'],
    tag: palette.gold300,
    ring: palette.gold300,
    shadow: 'rgba(94, 14, 38, 0.3)',
  },
  teal: {
    banner: ['#2F8A8A', '#164545'],
    emblem: ['#3FA0A0', '#1D5A5A'],
    tag: '#CDEBEB',
    ring: '#9FE0DA',
    shadow: 'rgba(22, 69, 69, 0.3)',
  },
  gold: {
    banner: ['#C9A227', '#7A5E0C'],
    emblem: ['#E7C766', '#A8851A'],
    tag: '#FFF3CF',
    ring: palette.neutral0,
    shadow: 'rgba(140, 111, 18, 0.3)',
  },
};

export const emblemIconNames: Record<EmblemIcon, IconName> = {
  flag: 'flag',
  mapPin: 'mapPin',
  zap: 'zap',
  trophy: 'trophy',
  star: 'star',
  footprints: 'footprints',
};

/** "15 days left", "Last day", "Starts tomorrow", "Starts in 29 days" or "Ended". */
export function timeLabel(c: ChallengeSummary, today: string, t: TFunction): string {
  if (c.status === 'finished') return t('challenges.time.ended');
  const toStart = daysBetween(today, c.startsOn);
  if (toStart > 0) return t('challenges.time.startsIn', { count: toStart });
  const left = daysBetween(today, c.endsOn);
  return left <= 0 ? t('challenges.time.lastDay') : t('challenges.time.left', { count: left });
}

export interface ProgressView {
  /** 0..1 for the ring. */
  share: number;
  /** Short text inside the ring, e.g. "#2" or "69%". */
  center: string;
  /** One line under the title, e.g. "Finance · 911 behind IT". */
  stat: string;
}

export function progressView(c: ChallengeSummary, t: TFunction, lang: string): ProgressView {
  const p = c.progress;
  if (p.kind === 'departmentRace') {
    if (!p.myDepartment) return { share: 0, center: '–', stat: t('challenges.progress.noRank') };
    const { rank, name, averageSteps } = p.myDepartment;
    const share = p.ahead ? averageSteps / (averageSteps + p.ahead.gap) : 1;
    return {
      share,
      center: `#${rank.toLocaleString(lang)}`,
      stat: p.ahead
        ? t('challenges.progress.behind', {
            department: name,
            steps: p.ahead.gap.toLocaleString(lang),
            ahead: p.ahead.name,
          })
        : t('challenges.progress.leading', { department: name }),
    };
  }
  if (p.kind === 'teamGoal') {
    const share = Math.min(p.doneKm / p.targetKm, 1);
    return {
      share,
      center: `${Math.floor(share * 100).toLocaleString(lang)}%`,
      stat: t('challenges.progress.km', {
        done: Math.round(p.doneKm).toLocaleString(lang),
        target: p.targetKm.toLocaleString(lang),
      }),
    };
  }
  const share = Math.min(p.steps / p.targetSteps, 1);
  return {
    share,
    center: `${Math.floor(share * 100).toLocaleString(lang)}%`,
    stat: t('challenges.progress.steps', {
      done: p.steps.toLocaleString(lang),
      target: p.targetSteps.toLocaleString(lang),
    }),
  };
}

/** One line on what it takes, e.g. "Walk 600 km together". */
export function goalText(c: ChallengeSummary, t: TFunction, lang: string): string {
  const p = c.progress;
  if (p.kind === 'teamGoal') {
    return t('challenges.goal.teamGoal', { km: p.targetKm.toLocaleString(lang) });
  }
  if (p.kind === 'personalGoal') {
    return t('challenges.goal.personalGoal', { steps: p.targetSteps.toLocaleString(lang) });
  }
  return t('challenges.goal.departmentRace');
}

export const kmOf = (steps: number) => Math.round((steps / STEPS_PER_KM) * 10) / 10;
