import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import StatusBadge from "@/components/StatusBadge";
import { conservationStatuses, statusLabels } from "@/config/appConfig";

const expectedTokenByCode: Record<string, string[]> = {
  EX: ["bg-bark-700", "text-white"],
  EW: ["bg-bark-600", "text-white"],
  CR: ["bg-danger-700", "text-white"],
  EN: ["bg-danger-600", "text-white"],
  VU: ["bg-warn-300", "text-bark-700"],
  NT: ["bg-warn-100", "text-bark-700"],
  LC: ["bg-coastal-600", "text-white"],
  DD: ["bg-surface-subtle", "text-ink"],
  NE: ["bg-canvas", "text-ink-muted"],
};

describe("StatusBadge", () => {
  it.each(conservationStatuses)(
    "merender status IUCN %s dengan title bahasa Indonesia dan token semantik",
    (code) => {
      render(<StatusBadge code={code} />);
      const badge = screen.getByText(code);
      expect(badge).toHaveAttribute("title", statusLabels[code]);
      expect(badge).toHaveAttribute("aria-label", `${code} — ${statusLabels[code]}`);
      expect(badge).toHaveClass(...expectedTokenByCode[code]);
    },
  );

  it("memakai fallback netral untuk kode tak dikenal", () => {
    render(<StatusBadge code="UNK" />);
    const badge = screen.getByText("UNK");
    expect(badge).toHaveAttribute("title", "UNK");
    expect(badge).toHaveClass("bg-surface-subtle", "text-ink-muted");
  });
});
