import type { CSSProperties } from "react";

interface PetalSpec {
  tx: string;
  ty: string;
  rot: string;
  color: string;
  delay: string;
}

const PETALS: PetalSpec[] = [
  { tx: "-28px", ty: "-26px", rot: "-35deg", color: "#FDA6AB", delay: "0ms" },
  { tx: "0px", ty: "-34px", rot: "12deg", color: "#FAC977", delay: "25ms" },
  { tx: "28px", ty: "-24px", rot: "42deg", color: "#C6E9C8", delay: "15ms" },
  { tx: "34px", ty: "2px", rot: "75deg", color: "#FDA6AB", delay: "40ms" },
  { tx: "22px", ty: "24px", rot: "125deg", color: "#61A07D", delay: "20ms" },
  { tx: "-22px", ty: "24px", rot: "-120deg", color: "#FAC977", delay: "35ms" },
  { tx: "-34px", ty: "2px", rot: "-75deg", color: "#C6E9C8", delay: "10ms" },
  { tx: "12px", ty: "-30px", rot: "28deg", color: "#FDA6AB", delay: "45ms" },
];

/**
 * Efek kelopak botani ringan (CSS murni) untuk momen selebrasi saat aksi berhasil.
 * Ganti `burstKey` (> 0) untuk memicu ulang animasi tanpa interval JS.
 */
export default function PetalBurst({ burstKey }: { burstKey: number }) {
  if (burstKey <= 0) return null;

  return (
    <span
      key={burstKey}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 flex items-center justify-center overflow-visible"
    >
      {PETALS.map((p, i) => (
        <span
          key={i}
          className="nf-petal"
          style={
            {
              "--tx": p.tx,
              "--ty": p.ty,
              "--rot": p.rot,
              "--petal-color": p.color,
              "--petal-delay": p.delay,
            } as CSSProperties
          }
        />
      ))}
    </span>
  );
}
