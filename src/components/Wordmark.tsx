export function Wordmark({ className = "" }: { className?: string }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 text-[22px] font-extrabold leading-none tracking-tight ${className}`}
      style={{ fontStretch: "78%" }}
    >
      <span aria-hidden className="inline-block size-2.5 rounded-full bg-ball ring-1 ring-ink/80" />
      <span>
        Por<span className="text-court">3</span>
      </span>
    </span>
  );
}
