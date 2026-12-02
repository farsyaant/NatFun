import AuthImage from "@/components/AuthImage";
import BiomeBackdrop from "@/components/BiomeBackdrop";
import { useCallback, useEffect, useState, type CSSProperties } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "@/context/AuthContext";
import { readFollowingList } from "@/lib/social";
import { fetchObservationDocument, thumbnailUrlOf } from "@/lib/catalog";
import { can } from "@/lib/permissions";

export default function Profile() {
  const { state } = useAuth();
  const [entryCount, setEntryCount] = useState(0);
  const [followingCount, setFollowingCount] = useState(0);
  const [entries, setEntries] = useState<Array<{ id: string; thumb: string; name: string }>>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    if (!state) return;
    setLoading(true);
    try {
      const mine = state.catalog.items.filter(
        (e) => e.ownerWebId.split("#")[0] === state.profile.webId.split("#")[0],
      );
      setEntryCount(mine.length);
      setEntries(
        await Promise.all(
          mine.map(async (e) => {
            const obs = await fetchObservationDocument(e.observationUrl);
            return {
              id: e.id,
              thumb: obs ? thumbnailUrlOf(e.observationUrl, obs) : e.thumbnailUrl,
              name: String(obs?.["dwc:vernacularName"] ?? e.localName),
            };
          }),
        ),
      );
      if (state.podPaths) {
        const l = await readFollowingList(state.podPaths);
        setFollowingCount(l.items.length);
      }
    } finally {
      setLoading(false);
    }
  }, [state]);

  useEffect(() => {
    // oxlint-disable-next-line react/set-state-in-effect -- fetch data eksternal di mount
    load();
  }, [load]);

  if (!state) return null;

  const actor = { role: state.role, parentWebId: state.parentWebId };
  const canUpload = can(actor, "upload");
  const roleText = state.role === "Admin" ? "Admin" : state.role === "Parent" ? "Orang Tua" : "Anak";

  return (
    <BiomeBackdrop biome="default">
      <div className="mx-auto max-w-2xl space-y-6 p-4 pb-10">
        <div className="rounded-2xl border border-border bg-surface/95 p-6 backdrop-blur-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h1 className="text-2xl font-bold tracking-tight text-ink">
              {state.profile.name ?? state.profile.webId}
            </h1>
            <span className="nf-badge-bounce rounded-full bg-coastal-100 px-3 py-0.5 text-xs font-semibold text-coastal-800">
              Peran: {roleText}
            </span>
          </div>
          <p className="mt-1 break-all text-xs text-ink-subtle">{state.profile.webId}</p>
          <div className="mt-4 flex flex-wrap gap-6 text-sm text-ink-muted tabular-nums">
            <span>
              <strong className="text-ink">{entryCount}</strong> entri disetujui
            </span>
            <span>
              <strong className="text-ink">{followingCount}</strong> mengikuti
            </span>
          </div>
        </div>

        <section className="space-y-3">
          <h2 className="text-base font-semibold text-ink">Koleksi saya</h2>
          {loading ? (
            <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3" aria-busy="true">
              {Array.from({ length: 3 }).map((_, i) => (
                <li key={i} className="overflow-hidden rounded-xl border border-border bg-surface">
                  <div className="h-28 animate-pulse bg-surface-subtle" />
                  <div className="m-2.5 h-4 w-2/3 animate-pulse rounded bg-surface-subtle" />
                </li>
              ))}
            </ul>
          ) : entries.length > 0 ? (
            <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {entries.map((e, idx) => (
                <li
                  key={e.id}
                  className="nf-flora-enter nf-stagger-card"
                  style={{ "--stagger-i": Math.min(idx, 8) } as CSSProperties}
                >
                  <Link to={`/entry/${encodeURIComponent(e.id)}`} className="nf-card group block">
                    <div className="nf-card-surface overflow-hidden rounded-xl border border-border bg-surface group-hover:border-coastal-500">
                      <div className="overflow-hidden">
                        {e.thumb && (
                          <AuthImage src={e.thumb} alt={e.name} className="nf-card-media h-28 w-full object-cover" />
                        )}
                      </div>
                      <p className="p-2.5 text-sm font-medium text-ink group-hover:text-coastal-700">{e.name}</p>
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <div className="rounded-xl border border-border bg-surface/95 p-5 text-sm text-ink-muted">
              <p>Belum ada observasi Anda yang terpublikasi di katalog.</p>
              <Link
                to={canUpload ? "/upload" : "/browse"}
                className="mt-2 inline-block font-semibold text-coastal-700 hover:underline"
              >
                {canUpload ? "Unggah observasi pertama →" : "Jelajahi katalog →"}
              </Link>
            </div>
          )}
        </section>
      </div>
    </BiomeBackdrop>
  );
}
