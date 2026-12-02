import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import ModerationBadge from "@/components/ModerationBadge";

describe("ModerationBadge", () => {
  it("merender status moderasi dengan label bahasa Indonesia dan token yang tepat", () => {
    const { rerender } = render(<ModerationBadge status="Approved" />);
    expect(screen.getByText("Disetujui")).toHaveClass("bg-coastal-100", "text-coastal-800");

    rerender(<ModerationBadge status="Rejected" />);
    expect(screen.getByText("Ditolak")).toHaveClass("bg-danger-50", "text-danger-700");

    rerender(<ModerationBadge status="Pending" />);
    expect(screen.getByText("Menunggu")).toHaveClass("bg-warn-100", "text-bark-700");

    rerender(<ModerationBadge status="Unlisted" />);
    expect(screen.getByText("Disembunyikan")).toHaveClass("bg-surface-subtle", "text-ink-muted");
  });
});
