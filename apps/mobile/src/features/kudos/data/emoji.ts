/**
 * Emojis people can react with. Names are i18n keys (`kudos.emoji.<key>`) so search works
 * in English and Arabic. The server accepts any single emoji; the picker offers this set.
 */
export interface EmojiEntry {
  emoji: string;
  key: string;
}

export interface EmojiSection {
  /** i18n key under `kudos.picker.sections`. */
  id: 'frequent' | 'smileys' | 'wins' | 'qatar' | 'hearts';
  items: EmojiEntry[];
}

const e = (emoji: string, key: string): EmojiEntry => ({ emoji, key });

export const emojiSections: EmojiSection[] = [
  {
    id: 'frequent',
    items: [
      e('👏', 'applause'),
      e('❤️', 'love'),
      e('🔥', 'fire'),
      e('🙌', 'raisedHands'),
      e('💯', 'hundred'),
      e('🎉', 'party'),
      e('👍', 'thumbsUp'),
      e('🇶🇦', 'qatar'),
    ],
  },
  {
    id: 'smileys',
    items: [
      e('😀', 'grin'),
      e('😂', 'laughing'),
      e('🥹', 'touched'),
      e('😍', 'heartEyes'),
      e('🤩', 'starStruck'),
      e('😎', 'cool'),
      e('🥳', 'celebrate'),
      e('🤗', 'hug'),
      e('👀', 'eyes'),
      e('🤯', 'mindBlown'),
      e('🙏', 'thankYou'),
      e('💪', 'strong'),
      e('🫡', 'salute'),
      e('👌', 'perfect'),
      e('🤝', 'handshake'),
      e('✌️', 'peace'),
    ],
  },
  {
    id: 'wins',
    items: [
      e('🏆', 'trophy'),
      e('🥇', 'goldMedal'),
      e('🏅', 'medal'),
      e('🎯', 'bullseye'),
      e('🚀', 'rocket'),
      e('⭐', 'star'),
      e('✨', 'sparkles'),
      e('⚡', 'lightning'),
      e('🏃', 'running'),
      e('🚶', 'walking'),
      e('👟', 'trainer'),
      e('⚽', 'football'),
      e('📈', 'trendingUp'),
      e('💎', 'gem'),
      e('🧠', 'bigBrain'),
      e('🎊', 'confetti'),
    ],
  },
  {
    id: 'qatar',
    items: [
      e('🐪', 'camel'),
      e('☕', 'karak'),
      e('🌴', 'palm'),
      e('🌙', 'crescent'),
      e('🏜️', 'desert'),
      e('🕌', 'mosque'),
      e('🦅', 'falcon'),
      e('⛵', 'dhow'),
    ],
  },
  {
    id: 'hearts',
    items: [
      e('🧡', 'orangeHeart'),
      e('💛', 'yellowHeart'),
      e('💚', 'greenHeart'),
      e('💙', 'blueHeart'),
      e('💜', 'purpleHeart'),
      e('🤍', 'whiteHeart'),
      e('🩷', 'pinkHeart'),
      e('💖', 'sparklingHeart'),
    ],
  },
];

const byEmoji = new Map<string, EmojiEntry>();
for (const section of emojiSections) {
  for (const item of section.items) if (!byEmoji.has(item.emoji)) byEmoji.set(item.emoji, item);
}

/** The catalogue entry for an emoji, if it is one we offer. */
export function emojiEntry(emoji: string): EmojiEntry | undefined {
  return byEmoji.get(emoji);
}

/** Every distinct emoji we offer, in catalogue order. */
export const allEmojis: EmojiEntry[] = [...byEmoji.values()];
