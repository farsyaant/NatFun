import { useCallback, useEffect, useState } from "react";
import { Link, useInRouterContext } from "react-router-dom";
import { useAuth } from "@/context/AuthContext";
import { readFollowingList, followUser, unfollowUser, isMutual, type FollowingList } from "@/lib/social";
import { fetchProfileCached, displayName } from "@/lib/profile";
import { mapLimit } from "@/lib/concurrency";
import BiomeBackdrop from "@/components/BiomeBackdrop";

export default function Following() {
  const { state } = useAuth();
  const [list, setList] = useState<FollowingList | null>(null);
  const [mutuals, setMutuals] = useState<Record<string, boolean>>({});
  const [names, setNames] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [followInput, setFollowInput] = useState("");

  const inRouter = useInRouterContext();
  const podPaths = state?.podPaths ?? null;
  const myWebId = state?.profile.webId ?? "";
  const load = useCallback(async () => {
    if (!podPaths) {
      setLoading(false);
      return;
    }
    try {
      const l = await readFollowingList(podPaths);
      setList(l);
      const m: Record<string, boolean> = {};
      const n: Record<string, string> = {};
      await mapLimit(l.items, 6, async (item) => {
        const target = String(item.object);
        m[target] = await isMutual(myWebId, target);
        try {
          n[target] = displayName(await fetchProfileCached(target));
        } catch {
          n[target] = target;
        }
      });
      setMutuals(m);
      setNames(n);
    } catch {
      setError("Gagal membaca daftar mengikuti.");
    } finally {
      setLoading(false);
    }
  }, [podPaths, myWebId]);

  useEffect(() => {
    // oxlint-disable-next-line react/set-state-in-effect -- fetch data eksternal di mount
    load();
  }, [load]);

  const follow = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!state?.podPaths || !state.officialRoot || !followInput.trim() || busy) return;
    setBusy(true);
    try {
      const actor = { role: state.role, parentWebId: state.parentWebId };
      await followUser(state.podPaths, state.profile.webId, followInput.trim(), state.officialRoot, { actor });
      setFollowInput("");
      setError(null);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal mengikuti.");
    } finally {
      setBusy(false);
    }
  };

  const unfollow = async (target: string) => {
    if (!state?.podPaths || busy) return;
    setBusy(true);
    try {
      await unfollowUser(state.podPaths, target);
      setError(null);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal berhenti mengikuti.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <BiomeBackdrop biome="default">
      <div className="mx-auto max-w-2xl space-y-5 p-4 pb-10">
        <div className="rounded-2xl border border-border bg-surface/95 p-5 backdrop-blur-xs">
          <h1 className="text-2xl font-bold tracking-tight text-ink">Mengikuti</h1>
          <p className="mt-1 max-w-[65ch] text-sm text-ink-muted">
            Daftar akun yang Anda ikuti tersimpan di ruang pribadi Anda. Label{" "}
            <strong className="text-ink">Saling</strong> muncul otomatis jika kalian saling mengikuti
            untuk berkirim pesan langsung.
          </p>

          <form onSubmit={follow} className="mt-4 flex gap-2">
            <input
              value={followInput}
              onChange={(e) => setFollowInput(e.target.value)}
              placeholder="WebID Parent atau Child tertaut yang mau diikuti…"
              className="flex-1 rounded-md border border-border-strong bg-surface px-3 py-2 text-sm text-ink placeholder:text-ink-subtle"
            />
            <button
              disabled={busy || !followInput.trim()}
              className="min-h-[40px] rounded-md bg-coastal-600 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-coastal-700 disabled:opacity-50"
            >
              Ikuti
            </button>
          </form>
        </div>

        {error && (
          <p role="alert" className="rounded-lg border border-danger-200 bg-danger-50 p-3 text-sm text-danger-700">
            {error}
          </p>
        )}

        {loading ? (
          <ul className="space-y-2" aria-busy="true">
            {Array.from({ length: 2 }).map((_, i) => (
              <li key={i} className="h-16 animate-pulse rounded-xl border border-border bg-surface/95" />
            ))}
          </ul>
        ) : (
          <ul className="space-y-2">
            {list?.items.map((item) => {
              const target = String(item.object);
              return (
                <li
                  key={target}
                  className="flex items-center justify-between gap-3 rounded-xl border border-border bg-surface/95 p-3.5 text-sm backdrop-blur-xs"
                >
                  <div className="min-w-0">
                    <p className="font-semibold text-ink">{names[target] ?? target}</p>
                    <p className="break-all text-xs text-ink-subtle">{target}</p>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    {mutuals[target] && (
                      <span className="rounded-full bg-coastal-100 px-2.5 py-0.5 text-xs font-semibold text-coastal-800">
                        Saling
                      </span>
                    )}
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void unfollow(target)}
                      className="min-h-[36px] rounded-md px-2.5 py-1 text-xs font-medium text-danger-600 hover:bg-danger-50 disabled:opacity-50"
                    >
                      Berhenti
                    </button>
                  </div>
                </li>
              );
            })}
            {list && list.items.length === 0 && (
              <li className="rounded-xl border border-border bg-surface/95 p-5 text-sm text-ink-muted backdrop-blur-xs">
                <p>Belum mengikuti siapa pun. Ikuti pemilik entri dari halaman katalog.</p>
                {inRouter && (
                  <Link to="/browse" className="mt-2 inline-block font-semibold text-coastal-700 hover:underline">
                    Jelajahi katalog →
                  </Link>
                )}
              </li>
            )}
          </ul>
        )}
      </div>
    </BiomeBackdrop>
  );
}
