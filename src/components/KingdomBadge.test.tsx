import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import KingdomBadge from "@/components/KingdomBadge";

describe("KingdomBadge", () => {
  it("merender Flora untuk Plantae dengan surface coastal-100 dan ikon non-emoji", () => {
    const { container } = render(<KingdomBadge kingdom="Plantae" />);
    const badge = screen.getByText("Flora · Plantae");
    expect(badge).toBeInTheDocument();
    expect(badge.closest("span")).toHaveClass("bg-coastal-100", "text-coastal-800");
    expect(container.querySelector("svg")).toBeInTheDocument();
  });

  it("merender label ringkas Flora dan Fauna saat mode compact", () => {
    const { rerender } = render(<KingdomBadge kingdom="Plantae" compact />);
    expect(screen.getByText("Flora")).toBeInTheDocument();

    rerender(<KingdomBadge kingdom="Animalia" compact />);
    const fauna = screen.getByText("Fauna");
    expect(fauna).toBeInTheDocument();
    expect(fauna.closest("span")).toHaveClass("bg-bark-100", "text-bark-700");
  });

  it("merender Fauna untuk Animalia pada mode penuh", () => {
    render(<KingdomBadge kingdom="Animalia" />);
    const badge = screen.getByText("Fauna · Animalia");
    expect(badge).toBeInTheDocument();
    expect(badge.closest("span")).toHaveClass("bg-bark-100", "text-bark-700");
  });

  it("menampilkan fallback aman untuk kingdom tak dikenal atau kosong", () => {
    const { container, rerender } = render(<KingdomBadge kingdom="Fungi" />);
    const fallback = screen.getByText("Fungi");
    expect(fallback).toBeInTheDocument();
    expect(fallback.closest("span")).toHaveClass("bg-surface-subtle", "text-ink-muted");

    rerender(<KingdomBadge kingdom="" />);
    expect(container.firstChild).toBeNull();
  });
});
