/* eslint-disable @next/next/no-img-element */
export type AvatarInfo = { id: string; name: string; avatarVersion?: Date | string | null };

export function avatarUrl(p: AvatarInfo) {
  return p.avatarVersion ? `/api/avatar/${p.id}?v=${new Date(p.avatarVersion).getTime()}` : null;
}

export function Avatar({ player, size = 28, className = "" }: { player: AvatarInfo; size?: number; className?: string }) {
  const url = avatarUrl(player);
  const initials = player.name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join("");
  const style = { width: size, height: size, fontSize: Math.max(10, size * 0.38) };
  return url ? (
    <img src={url} alt="" width={size} height={size} style={style} className={`shrink-0 rounded-full object-cover ${className}`} />
  ) : (
    <span style={style} className={`inline-flex shrink-0 items-center justify-center rounded-full bg-navy font-bold text-lime ${className}`}>
      {initials}
    </span>
  );
}
