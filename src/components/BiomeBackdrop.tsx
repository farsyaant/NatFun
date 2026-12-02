import { useEffect, useRef, useState, type ReactNode } from "react";
import type { BiomeKey } from "@/lib/biomeTheme";
import BiomeScene from "@/components/biome/BiomeScenes";

interface BiomeBackdropProps {
  biome?: BiomeKey;
  children: ReactNode;
  className?: string;
}

const SURFACE_CLASS: Record<BiomeKey, string> = {
  default: "nf-biome-default",
  forest: "nf-biome-forest",
  savanna: "nf-biome-savanna",
  coastal: "nf-biome-coastal",
};

/**
 * Latar belakang diorama alam adaptif untuk halaman eksplorasi anak (Landing, Browse, Detail, Profil).
 * Menjalankan animasi GPU ringan saat terlihat dan otomatis menjeda loop ketika tab/kanvas tersembunyi.
 */
export default function BiomeBackdrop({
  biome = "default",
  children,
  className = "",
}: BiomeBackdropProps) {
  const stageRef = useRef<HTMLDivElement>(null);
  const [tabHidden, setTabHidden] = useState(() =>
    typeof document !== "undefined" ? document.hidden : false,
  );
  const [offscreen, setOffscreen] = useState(false);

  useEffect(() => {
    const onVisibilityChange = () => {
      setTabHidden(document.hidden);
    };
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => document.removeEventListener("visibilitychange", onVisibilityChange);
  }, []);

  useEffect(() => {
    const node = stageRef.current;
    if (!node || typeof IntersectionObserver === "undefined") {
      return;
    }
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry) {
          setOffscreen(!entry.isIntersecting);
        }
      },
      { threshold: 0 },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  const motionPaused = tabHidden || offscreen;

  return (
    <div
      ref={stageRef}
      data-biome={biome}
      data-motion-paused={String(motionPaused)}
      className={`nf-biome-stage relative isolate min-h-full overflow-x-clip ${SURFACE_CLASS[biome]} ${className}`}
    >
      <div
        data-backdrop-layer
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-10 overflow-hidden select-none"
      >
        <BiomeScene biome={biome} />
      </div>

      {children}
    </div>
  );
}
