import { palette } from '@cgb/ui-tokens';

const avatarColors = ['#A8264D', '#2F5D8A', '#8C6F12', '#3F6B4F', '#6A3D8A', '#5E0E26', '#7A4B2A'];

/** Stable colour per person, so the same colleague always looks the same. */
export function avatarColor(id: string): string {
  let hash = 0;
  for (let i = 0; i < id.length; i += 1) hash = (hash * 31 + id.charCodeAt(i)) | 0;
  return avatarColors[Math.abs(hash) % avatarColors.length] ?? palette.maroon500;
}

export function initialsOf(fullName: string): string {
  return fullName
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');
}
