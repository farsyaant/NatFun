export type ModerationStatus = "Pending" | "Approved" | "Rejected" | "Unlisted" | string;

const styleByStatus: Record<string, { label: string; cls: string }> = {
  Approved: {
    label: "Disetujui",
    cls: "border-coastal-500/40 bg-coastal-100 text-coastal-800",
  },
  Rejected: {
    label: "Ditolak",
    cls: "border-danger-200 bg-danger-50 text-danger-700",
  },
  Pending: {
    label: "Menunggu",
    cls: "border-warn-300 bg-warn-100 text-bark-700",
  },
  Unlisted: {
    label: "Disembunyikan",
    cls: "border-border bg-surface-subtle text-ink-muted",
  },
};

/**
 * Badge status moderasi observasi agar tidak meminjam kode kepunahan IUCN.
 */
export default function ModerationBadge({ status }: { status: ModerationStatus }) {
  const entry = styleByStatus[status] ?? {
    label: status,
    cls: "border-border bg-surface-subtle text-ink-muted",
  };
  return (
    <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${entry.cls}`}>
      {entry.label}
    </span>
  );
}
