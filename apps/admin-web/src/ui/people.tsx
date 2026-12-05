const avatarColors = ['#A8264D', '#2F5D8A', '#8C6F12', '#3F6B4F', '#6A3D8A', '#5E0E26', '#7A4B2A'];
const tileColors = [
  '#8A1538',
  '#2F5D8A',
  '#3F6B4F',
  '#7A4B2A',
  '#6A3D8A',
  '#45535F',
  '#8C6F12',
  '#1F6B6B',
];

function hashOf(id: string) {
  let hash = 0;
  for (let i = 0; i < id.length; i += 1) hash = (hash * 31 + id.charCodeAt(i)) | 0;
  return Math.abs(hash);
}

/** Stable colour per person, so the same colleague always looks the same (as in the app). */
export const avatarColor = (id: string) => avatarColors[hashOf(id) % avatarColors.length];

export function initialsOf(name: string) {
  return name
    .split(/\s+/)
    .filter((part) => part && !/^(al|el)-?$/i.test(part))
    .slice(0, 2)
    .map((part) => part.replace(/^(al|el)-/i, '')[0]?.toUpperCase() ?? '')
    .join('');
}

export function Avatar({ id, name, size = 36 }: { id: string; name: string; size?: number }) {
  return (
    <span
      className="avatar"
      aria-hidden="true"
      style={{
        width: size,
        height: size,
        background: avatarColor(id),
        fontSize: Math.round(size * 0.38),
      }}
    >
      {initialsOf(name)}
    </span>
  );
}

/** Up to `max` overlapping avatars and a "+n" bubble, like the kudos wall. */
export function AvatarStack({
  people,
  max = 3,
  size = 32,
}: {
  people: { id: string; fullName: string }[];
  max?: number;
  size?: number;
}) {
  const extra = people.length - max;
  return (
    <span className="avatars" aria-hidden="true">
      {people.slice(0, max).map((p) => (
        <Avatar key={p.id} id={p.id} name={p.fullName} size={size} />
      ))}
      {extra > 0 && (
        <span
          className="avatar"
          style={{ width: size, height: size, background: '#8A1538', fontSize: size * 0.34 }}
        >
          +{extra}
        </span>
      )}
    </span>
  );
}

/** Rounded square with a department's initials, in its own colour. */
export function DepartmentTile({
  id,
  name,
  size = 36,
}: {
  id: string;
  name: string;
  size?: number;
}) {
  return (
    <span
      className="tile"
      aria-hidden="true"
      style={{
        width: size,
        height: size,
        borderRadius: size * 0.3,
        background: tileColors[hashOf(id) % tileColors.length],
        fontSize: Math.round(size * 0.34),
      }}
    >
      {initialsOf(name).slice(0, 3)}
    </span>
  );
}

export function Person({
  id,
  name,
  sub,
  size,
}: {
  id: string;
  name: string;
  sub?: string;
  size?: number;
}) {
  return (
    <span className="person">
      <Avatar id={id} name={name} size={size} />
      <span className="person__text">
        <span className="person__name">{name}</span>
        {sub && <span className="person__sub">{sub}</span>}
      </span>
    </span>
  );
}
