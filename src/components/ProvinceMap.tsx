import { useCallback, useId, useLayoutEffect, useRef, useState } from "react";
import { PROVINCE_VIEWBOX, provinceShapes } from "@/config/provinceMapShapes";
import { provinceSeed, type ProvinceDetail } from "@/config/provinceSeed";
import { BIOME_META, resolveBiome } from "@/lib/biomeTheme";
import Modal from "@/components/Modal";
import "./ProvinceMap.css";

interface Props {
  /** jumlah entri per nama provinsi (nilai asli menimpa total di tooltip) */
  counts: Record<string, number>;
  selected: string | null;
  onSelect: (province: string | null) => void;
  /** detail tooltip per nama provinsi; default: data contoh (seed) dari mockup */
  details?: Record<string, ProvinceDetail>;
}

const STATUS_LABEL = { CR: "Kritis", EN: "Terancam", VU: "Rentan" } as const;

const EMPTY_DETAIL: ProvinceDetail = { a: 0, u: 0, f: 0, l: 0, s: null, lt: null, st: null };

/**
 * FR-BRW-04: peta provinsi interaktif (mouse, sentuh, dan keyboard/pembaca layar).
 * Provinsi diidentifikasi lewat `data-i` (indeks di provinceShapes) -> provinceShapes[i].name.
 */
function InteractiveMap({ counts, selected, onSelect, details = provinceSeed }: Props) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, "");
  const pid = (i: number) => `pm${uid}-p${i}`;

  const stageRef = useRef<HTMLDivElement>(null);
  const tipRef = useRef<HTMLDivElement>(null);
  const pos = useRef({ x: 0, y: 0 });
  const pointerType = useRef<string>("mouse");

  const [cur, setCur] = useState<number | null>(null);
  const [last, setLast] = useState<number | null>(null);

  const place = useCallback(() => {
    const stage = stageRef.current;
    const tip = tipRef.current;
    if (!stage || !tip) return;
    const r = stage.getBoundingClientRect();
    const w = tip.offsetWidth;
    const h = tip.offsetHeight;
    let x = pos.current.x - r.left + 14;
    let y = pos.current.y - r.top + 14;
    if (x + w > r.width - 8) x = pos.current.x - r.left - w - 14;
    if (y + h > r.height - 8) y = pos.current.y - r.top - h - 14;
    tip.style.left = `${Math.max(8, x)}px`;
    tip.style.top = `${Math.max(8, y)}px`;
  }, []);

  useLayoutEffect(() => {
    if (cur !== null) place();
  }, [cur, place]);

  const show = (i: number, x: number, y: number) => {
    pos.current = { x, y };
    if (i !== cur) {
      setCur(i);
      setLast(i);
    } else {
      place();
    }
  };

  const showAtElement = (i: number, el: Element) => {
    const rect = el.getBoundingClientRect();
    show(i, rect.left + rect.width / 2, rect.top + rect.height / 2);
  };

  const hide = () => setCur(null);

  const idxOf = (target: EventTarget | null) => {
    const n = (target as Element | null)?.closest?.("[data-i]") as HTMLElement | null;
    return n ? Number(n.dataset.i) : -1;
  };

  const selIdx = selected ? provinceShapes.findIndex((p) => p.name === selected) : -1;
  const shown = last !== null ? provinceShapes[last] : null;
  const detail = shown ? details[shown.name] ?? EMPTY_DETAIL : undefined;

  return (
    <div className="pm-root">
      <div className="pm-stage" ref={stageRef}>
        <svg
          viewBox={PROVINCE_VIEWBOX}
          role="group"
          aria-label="Peta interaktif 34 provinsi Indonesia"
          className={`${cur !== null ? "on" : ""} ${selIdx >= 0 ? "has-sel" : ""}`.trim()}
          onPointerDown={(e) => {
            pointerType.current = e.pointerType;
          }}
          onPointerMove={(e) => {
            if (e.pointerType !== "mouse") return;
            const i = idxOf(e.target);
            if (i < 0) hide();
            else show(i, e.clientX, e.clientY);
          }}
          onPointerLeave={(e) => {
            if (e.pointerType === "mouse") hide();
          }}
          onClick={(e) => {
            const i = idxOf(e.target);
            if (pointerType.current === "mouse") {
              if (i >= 0) onSelect(provinceShapes[i].name === selected ? null : provinceShapes[i].name);
              return;
            }
            if (i < 0) return hide();
            if (i === cur) {
              onSelect(provinceShapes[i].name === selected ? null : provinceShapes[i].name);
              hide();
            } else {
              show(i, e.clientX, e.clientY);
            }
          }}
        >
          <defs>
            {provinceShapes.map((p, i) => (
              <path key={i} id={pid(i)} d={p.d} />
            ))}
          </defs>

          <g>
            {provinceShapes.map((p, i) => {
              const d = details[p.name] ?? EMPTY_DETAIL;
              const entryTotal = counts[p.name] ?? d.a + d.u;
              const isSelected = i === selIdx;
              return (
                <g
                  key={p.name}
                  className="r"
                  data-i={i}
                  tabIndex={0}
                  role="button"
                  aria-pressed={isSelected}
                  aria-label={`${p.name} — ${entryTotal} entri`}
                  onFocus={(e) => showAtElement(i, e.currentTarget)}
                  onBlur={() => hide()}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      e.stopPropagation();
                      onSelect(p.name === selected ? null : p.name);
                    }
                  }}
                >
                  <use
                    href={`#${pid(i)}`}
                    className={`pm-prov${isSelected ? " pm-is-sel" : ""}`}
                    fill={p.fill}
                  />
                </g>
              );
            })}
          </g>

          <g>
            {provinceShapes.map((p, i) =>
              p.hit ? <use key={p.name} href={`#${pid(i)}`} className="pm-hit" data-i={i} /> : null,
            )}
          </g>

          {selIdx >= 0 && <use href={`#${pid(selIdx)}`} className="pm-selring" />}

          <g className="pm-lift">
            {cur !== null && (
              <>
                <use href={`#${pid(cur)}`} className="pm-sh" />
                <use href={`#${pid(cur)}`} className="pm-up" fill={provinceShapes[cur].fill} />
              </>
            )}
          </g>
        </svg>

        <div ref={tipRef} className={`pm-tip${cur !== null ? " show" : ""}`} aria-hidden="true">
          {shown && detail && <Tip name={shown.name} color={shown.fill} d={detail} total={counts[shown.name]} />}
        </div>
      </div>

      <p className="sr-only" aria-live="polite">
        {shown && detail
          ? `${shown.name}: ${counts[shown.name] ?? detail.a + detail.u} entri (${detail.a} resmi, ${detail.u} komunitas, ${detail.f} fauna endemik, ${detail.l} flora endemik${detail.hb ? `, habitat contoh ${detail.hb}` : ""}).`
          : "Pilih provinsi pada peta untuk menyaring katalog."}
      </p>

      <p className="pm-foot">
        Arahkan kursor, ketuk, atau tekan Tab + Enter pada provinsi untuk menyaring katalog. Peta: © Vemaps.com
        (34 provinsi; batas Kalimantan Utara perkiraan, belum mencakup pemekaran Papua 2022).
      </p>
    </div>
  );
}

function Tip({ name, color, d, total }: { name: string; color: string; d: ProvinceDetail; total?: number }) {
  const sum = d.a + d.u;
  const p = sum ? Math.round((d.a / sum) * 100) : 0;
  return (
    <>
      <h2>
        <span className="pm-sw" style={{ background: color }} />
        {name}
      </h2>
      <div className="pm-k">Entri</div>
      <div className="pm-row">
        <span className="pm-big">{total ?? sum}</span>
        <span />
      </div>
      <div className="pm-bar">
        <i style={{ width: `${p}%` }} />
        <i style={{ width: `${sum ? 100 - p : 0}%` }} />
      </div>
      <div className="pm-lg">
        <span>Resmi: {d.a}</span>
        <span>Komunitas: {d.u}</span>
      </div>
      <div className="pm-k">Spesies endemik tercatat</div>
      <div className="pm-row">
        <span>
          Fauna: <b>{d.f}</b>
        </span>
        <span>
          Flora: <b>{d.l}</b>
        </span>
      </div>
      <div className="pm-k">Contoh terancam punah</div>
      {d.st && d.s ? (
        <div>
          <b>{d.s}</b>
          <br />
          <em>{d.lt}</em>{" "}
          <span className={`pm-bd pm-${d.st}`}>
            {STATUS_LABEL[d.st]} ({d.st})
          </span>
          {d.hb && (
            <div className="mt-1.5">
              <span
                className={`inline-flex rounded-full border px-2 py-0.5 text-[10px] font-semibold ${BIOME_META[resolveBiome("", d.hb)].badgeClass}`}
              >
                {d.hb}
              </span>
            </div>
          )}
        </div>
      ) : (
        <div>
          <em>Belum ada entri terancam</em>
        </div>
      )}
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Preview kecil (klik area mana saja atau tombol) -> modal layar penuh */
/* ------------------------------------------------------------------ */

export default function ProvinceMap(props: Props) {
  const [open, setOpen] = useState(false);
  const btnRef = useRef<HTMLButtonElement>(null);
  const selIdx = props.selected ? provinceShapes.findIndex((p) => p.name === props.selected) : -1;

  const close = useCallback(() => {
    setOpen(false);
    btnRef.current?.focus();
  }, []);

  return (
    <div className="pm-root">
      <div
        className="pm-stage pm-preview"
        onClick={() => setOpen(true)}
        role="presentation"
      >
        <svg
          viewBox={PROVINCE_VIEWBOX}
          role="img"
          aria-label={
            props.selected
              ? `Pratinjau peta provinsi Indonesia, dipilih: ${props.selected}`
              : "Pratinjau peta 34 provinsi Indonesia"
          }
          className={selIdx >= 0 ? "has-sel" : ""}
        >
          <g>
            {provinceShapes.map((p, i) => (
              <path key={p.name} d={p.d} fill={p.fill} className={`pm-ps${i === selIdx ? " pm-is-sel" : ""}`} />
            ))}
          </g>
          {selIdx >= 0 && <path d={provinceShapes[selIdx].d} className="pm-selring" />}
        </svg>

        <button
          ref={btnRef}
          type="button"
          className="pm-expand"
          onClick={(e) => {
            e.stopPropagation();
            setOpen(true);
          }}
          aria-label="Perbesar peta"
          title="Perbesar peta"
        >
          <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" />
          </svg>
        </button>
      </div>
      <p className="pm-foot">Ketuk peta untuk memperbesar (34 provinsi) · © Vemaps.com</p>

      {open && (
        <Modal
          onClose={close}
          ariaLabel="Peta provinsi (layar penuh)"
          closeLabel="Tutup peta"
          backdropClassName="pm-modal pm-root"
          panelClassName="pm-modal-body"
          closeClassName="pm-close"
        >
          <h2 className="pm-title text-xl font-semibold tracking-tight antialiased sm:text-2xl">
            Peta Persebaran Flora dan Fauna
          </h2>
          <InteractiveMap
            {...props}
            onSelect={(name) => {
              props.onSelect(name);
              close();
            }}
          />
        </Modal>
      )}
    </div>
  );
}
