import type { BiomeKey } from "@/lib/biomeTheme";

/**
 * Ikon vektor seragam (strokeWidth 1.8) yang merepresentasikan 7 ekosistem habitat Indonesia.
 */
export function HabitatIcon({
  biome,
  className = "h-3.5 w-3.5 shrink-0",
}: {
  biome: BiomeKey;
  className?: string;
}) {
  switch (biome) {
    case "rainforest":
    case "forest":
      return (
        <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
          <path d="M10 17V9" />
          <path d="M10 3C6.5 3.5 4.2 6.2 4.5 9.2c1.2.9 3.2 1.1 5.5.8 2.3.3 4.3.1 5.5-.8.3-3-2-5.7-5.5-6.2Z" />
          <path d="M6.5 13.5c-1.5 0-2.5-.8-2.5-2" />
          <path d="M13.5 13.5c1.5 0 2.5-.8 2.5-2" />
        </svg>
      );
    case "montane":
      return (
        <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
          <path d="M2.5 16L7.5 6.5L11.5 12.5L14 9L17.5 16H2.5Z" />
          <path d="M5.5 10.2C6.8 10.8 8.2 10.6 9.3 9.7" />
        </svg>
      );
    case "mangrove":
      return (
        <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
          <path d="M10 3C7.2 3 5.2 4.8 5.2 7.2c0 1.4.8 2.6 2 3.3h5.6c1.2-.7 2-1.9 2-3.3C14.8 4.8 12.8 3 10 3Z" />
          <path d="M10 10.5v2.5" />
          <path d="M10 12.5C8 14 6.2 15.6 5.2 17.5" />
          <path d="M10 12.5C12 14 13.8 15.6 14.8 17.5" />
          <path d="M10 13v4.5" />
        </svg>
      );
    case "savanna":
      return (
        <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
          <path d="M3 16h14" />
          <path d="M10 16v-4.5" />
          <path d="M4.8 11c2.2-1.8 8.2-1.8 10.4 0" />
          <circle cx="14.5" cy="5.5" r="2.2" />
        </svg>
      );
    case "freshwater":
      return (
        <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
          <path d="M10 5C8.5 7 8 9 10 11c2-2 1.5-4 0-6Z" />
          <path d="M6.2 7.2C6 9.5 7.4 11 10 11.2" />
          <path d="M13.8 7.2C14 9.5 12.6 11 10 11.2" />
          <path d="M3 14.2c2.2 1 4.8 1 7 0s4.8-1 7 0" />
          <path d="M4.5 17c1.8.8 3.8.8 5.5 0s3.7-.8 5.5 0" />
        </svg>
      );
    case "coast":
      return (
        <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
          <path d="M6.5 15c.5-3.5 1.8-6.2 3.8-8.2" />
          <path d="M10.3 6.8C8.3 5.8 6 6.2 4.5 7.5" />
          <path d="M10.3 6.8c2-.8 4.2-.3 5.4 1.2" />
          <path d="M2.5 15.8c2.4-1.2 4.8-1.2 7.2 0s4.8 1.2 7.8 0" />
        </svg>
      );
    case "reef":
    case "coastal":
      return (
        <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
          <path d="M10 17v-6.5" />
          <path d="M10 13.5c-2.2-.8-3.4-2.5-3.2-5" />
          <path d="M10 12c2.2-.8 3.4-2.5 3.2-5.2" />
          <circle cx="5.2" cy="5.5" r="1.1" />
          <circle cx="15" cy="4.8" r="1" />
        </svg>
      );
    default:
      return (
        <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
          <circle cx="10" cy="10" r="6.5" />
          <path d="M4 10h12" />
          <path d="M10 3.5c2 2 2 11 0 13" />
        </svg>
      );
  }
}

/**
 * Siluet suasana habitat ringkas di sisi kanan pita header kartu Detail atau pratinjau Upload.
 */
export function HabitatBannerArt({
  biome,
  className = "h-12 w-36 shrink-0 opacity-85",
}: {
  biome: BiomeKey;
  className?: string;
}) {
  switch (biome) {
    case "rainforest":
    case "forest":
      return (
        <svg viewBox="0 0 160 56" fill="none" className={className} aria-hidden="true">
          <polygon points="34,0 56,0 92,56 54,56" fill="currentColor" opacity="0.09" />
          <polygon points="82,0 100,0 138,56 108,56" fill="currentColor" opacity="0.07" />
          <path d="M18 56C22 30 34 18 52 14C46 28 38 42 30 56Z" fill="currentColor" opacity="0.2" />
          <path d="M108 56C116 32 132 16 154 10C146 28 136 42 126 56Z" fill="currentColor" opacity="0.24" />
          <circle cx="72" cy="18" r="2.2" fill="currentColor" opacity="0.35" />
          <circle cx="128" cy="24" r="1.8" fill="currentColor" opacity="0.3" />
        </svg>
      );
    case "montane":
      return (
        <svg viewBox="0 0 160 56" fill="none" className={className} aria-hidden="true">
          <path d="M4 56L42 14L72 40L106 8L156 56H4Z" fill="currentColor" opacity="0.16" />
          <path d="M36 56L74 22L108 44L134 24L160 56H36Z" fill="currentColor" opacity="0.24" />
          <path d="M84 18C94 14 102 18 112 22" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" opacity="0.3" />
          <path d="M26 16c4-4 9-4 13 0 4-4 9-4 13 0" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" opacity="0.35" />
        </svg>
      );
    case "mangrove":
      return (
        <svg viewBox="0 0 160 56" fill="none" className={className} aria-hidden="true">
          <ellipse cx="64" cy="18" rx="34" ry="14" fill="currentColor" opacity="0.2" />
          <ellipse cx="116" cy="22" rx="28" ry="12" fill="currentColor" opacity="0.16" />
          <path d="M64 26v12M64 34C50 38 40 46 34 56M64 34C58 42 54 49 52 56M64 34C74 42 82 48 88 56M116 28C110 40 102 48 96 56M116 28C124 40 132 48 138 56" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" opacity="0.38" />
          <path d="M12 52h136" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" opacity="0.22" />
        </svg>
      );
    case "savanna":
      return (
        <svg viewBox="0 0 160 56" fill="none" className={className} aria-hidden="true">
          <circle cx="128" cy="18" r="14" fill="currentColor" opacity="0.22" />
          <path d="M66 56V32M66 38L52 28M66 36L82 27" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" opacity="0.35" />
          <ellipse cx="66" cy="23" rx="36" ry="8" fill="currentColor" opacity="0.22" />
          <path d="M18 56C16 46 12 39 8 34M22 56C24 46 28 38 32 34M106 56C104 47 100 41 96 36" stroke="currentColor" strokeWidth="2" strokeLinecap="round" opacity="0.28" />
        </svg>
      );
    case "freshwater":
      return (
        <svg viewBox="0 0 160 56" fill="none" className={className} aria-hidden="true">
          <ellipse cx="94" cy="45" rx="18" ry="5" fill="currentColor" opacity="0.22" />
          <path d="M90 42c1-7 7-7 8 0" fill="currentColor" opacity="0.34" />
          <path d="M24 56C22 40 18 26 12 14M32 56C34 38 38 22 42 10M136 56C134 42 130 30 124 18" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" opacity="0.3" />
          <path d="M8 50c20 3 40-3 60 0s40 3 60 0" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" opacity="0.24" />
        </svg>
      );
    case "coast":
      return (
        <svg viewBox="0 0 160 56" fill="none" className={className} aria-hidden="true">
          <circle cx="132" cy="16" r="11" fill="currentColor" opacity="0.2" />
          <path d="M34 56C36 40 42 28 52 18" stroke="currentColor" strokeWidth="3" strokeLinecap="round" opacity="0.32" />
          <path d="M52 18C38 14 26 18 18 26M52 18C66 13 78 16 86 24M52 18C52 8 60 4 70 4" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" opacity="0.28" />
          <path d="M4 46C34 38 64 52 96 44C122 38 140 46 158 44V56H4V46Z" fill="currentColor" opacity="0.18" />
        </svg>
      );
    case "reef":
    case "coastal":
      return (
        <svg viewBox="0 0 160 56" fill="none" className={className} aria-hidden="true">
          <path d="M114 56V34M114 44C102 40 98 32 102 22M114 40C126 36 132 26 128 18" stroke="currentColor" strokeWidth="4.2" strokeLinecap="round" opacity="0.26" />
          <ellipse cx="64" cy="24" rx="11" ry="6" fill="currentColor" opacity="0.22" />
          <path d="M53 24L44 18V30L53 24Z" fill="currentColor" opacity="0.22" />
          <circle cx="32" cy="16" r="3" stroke="currentColor" strokeWidth="1.5" opacity="0.3" />
          <circle cx="40" cy="30" r="2.2" stroke="currentColor" strokeWidth="1.5" opacity="0.26" />
          <circle cx="144" cy="14" r="3.4" stroke="currentColor" strokeWidth="1.5" opacity="0.3" />
        </svg>
      );
    default:
      return null;
  }
}

/**
 * Motif sudut halus di kartu katalog agar tiap kartu langsung membedakan suasana habitatnya.
 */
export function HabitatCardMotif({ biome }: { biome: BiomeKey }) {
  return (
    <div className="pointer-events-none absolute right-1 bottom-1 opacity-45" aria-hidden="true">
      <HabitatBannerArt biome={biome} className="h-10 w-24" />
    </div>
  );
}
