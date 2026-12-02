import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import PetalBurst from "@/components/PetalBurst";

describe("PetalBurst", () => {
  it("tidak merender partikel saat burstKey adalah 0", () => {
    const { container } = render(<PetalBurst burstKey={0} />);
    expect(container.firstChild).toBeNull();
  });

  it("merender 8 partikel kelopak dekoratif (aria-hidden) saat dipicu", () => {
    const { container } = render(<PetalBurst burstKey={1} />);
    const root = container.firstChild as HTMLElement;
    expect(root).toBeInTheDocument();
    expect(root).toHaveAttribute("aria-hidden", "true");
    expect(root.querySelectorAll(".nf-petal")).toHaveLength(8);
  });
});
