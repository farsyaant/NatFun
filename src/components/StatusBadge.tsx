import { statusLabels } from "@/config/appConfig";

const colors: Record<string, string> = {
  EX: "bg-bark-700 text-white",
  EW: "bg-bark-600 text-white",
  CR: "bg-danger-700 text-white",
  EN: "bg-danger-600 text-white",
  VU: "bg-warn-300 text-bark-700",
  NT: "bg-warn-100 text-bark-700 border border-warn-300",
  LC: "bg-coastal-600 text-white",
  DD: "bg-surface-subtle text-ink",
  NE: "bg-canvas text-ink-muted border border-border-strong",
};

export default function StatusBadge({ code }: { code: string }) {
  const label = statusLabels[code] ?? code;
  const ariaLabel = label !== code ? `${code} — ${label}` : code;
  return (
    <span
      title={label}
      aria-label={ariaLabel}
      className={`nf-badge-bounce inline-block shrink-0 rounded px-1.5 py-0.5 text-xs font-semibold ${colors[code] ?? "bg-surface-subtle text-ink-muted"}`}
    >
      {code}
    </span>
  );
}
