import { FaunaIcon, FloraIcon } from "@/components/Icons";

interface KingdomBadgeProps {
  kingdom: string;
  compact?: boolean;
}

/**
 * Membedakan taksonomi Flora (Plantae) dan Fauna (Animalia) lewat kombinasi
 * ikon, label tekstual, dan palet peran agar tidak bergantung pada warna saja.
 */
export default function KingdomBadge({ kingdom, compact = false }: KingdomBadgeProps) {
  const normalized = kingdom.trim();
  if (!normalized) return null;

  if (normalized === "Plantae") {
    return (
      <span className="nf-badge-bounce inline-flex items-center gap-1 rounded-full border border-coastal-500/40 bg-coastal-100 px-2 py-0.5 text-xs font-semibold text-coastal-800">
        <FloraIcon className="h-3 w-3 shrink-0" />
        {compact ? "Flora" : "Flora · Plantae"}
      </span>
    );
  }

  if (normalized === "Animalia") {
    return (
      <span className="nf-badge-bounce inline-flex items-center gap-1 rounded-full border border-bark-300 bg-bark-100 px-2 py-0.5 text-xs font-semibold text-bark-700">
        <FaunaIcon className="h-3 w-3 shrink-0" />
        {compact ? "Fauna" : "Fauna · Animalia"}
      </span>
    );
  }

  return (
    <span className="inline-flex items-center rounded-full border border-border bg-surface-subtle px-2 py-0.5 text-xs font-medium text-ink-muted">
      {normalized}
    </span>
  );
}
