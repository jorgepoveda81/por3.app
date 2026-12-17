const COLORS = { gold: "#E7B416", silver: "#A9B4C2", bronze: "#C27C3E" } as const;
export type Medal = keyof typeof COLORS;
export const MEDALS: Medal[] = ["gold", "silver", "bronze"];
const LABEL = { gold: "Campeón", silver: "Subcampeón", bronze: "Tercer lugar" } as const;

export function Crown({ medal, size = 18 }: { medal: Medal; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" role="img" aria-label={LABEL[medal]} className="shrink-0">
      <title>{LABEL[medal]}</title>
      <path
        d="M3 8.5 7.5 12 12 5l4.5 7L21 8.5 19 18H5L3 8.5Z"
        fill={COLORS[medal]}
        stroke="#071B35"
        strokeWidth="1.4"
        strokeLinejoin="round"
      />
      <rect x="5" y="19" width="14" height="2.2" rx="1" fill="#071B35" />
    </svg>
  );
}

export function PodiumCount({ gold, silver, bronze }: { gold: number; silver: number; bronze: number }) {
  const items = [
    ["gold", gold],
    ["silver", silver],
    ["bronze", bronze],
  ] as const;
  if (!gold && !silver && !bronze) return null;
  return (
    <span className="inline-flex items-center gap-2">
      {items
        .filter(([, n]) => n > 0)
        .map(([m, n]) => (
          <span key={m} className="inline-flex items-center gap-0.5 font-mono text-xs font-bold">
            <Crown medal={m} size={15} />
            {n > 1 && n}
          </span>
        ))}
    </span>
  );
}
