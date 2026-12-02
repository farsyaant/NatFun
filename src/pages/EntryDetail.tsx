import AuthImage from "@/components/AuthImage";
import { useCallback, useEffect, useState } from "react";
import { useParams, Link, useNavigate } from "react-router-dom";
import { useAuth } from "@/context/AuthContext";
import { fetchObservationDocument } from "@/lib/catalog";
import {
  verifiedInteractions,
  likeEntry,
  commentEntry,
  findMyLike,
  removeLike,
  removeInteractionRef,
  deleteStaleRefs,
  type InteractionItem,
} from "@/lib/interactions";
import { fetchProfile, displayName, storageRootOf } from "@/lib/profile";
import { followUser, unfollowUser, isFollowing } from "@/lib/social";
import { natfunRoot } from "@/lib/podInit";
import { appConfig, licenses, statusLabels } from "@/config/appConfig";
import StatusBadge from "@/components/StatusBadge";
import KingdomBadge from "@/components/KingdomBadge";
import BiomeBackdrop from "@/components/BiomeBackdrop";
import { HabitatBannerArt, HabitatIcon } from "@/components/biome/HabitatArt";
import PetalBurst from "@/components/PetalBurst";
import { ChatIcon, HeartIcon, UserIcon } from "@/components/Icons";
import { BIOME_META, getHabitatProfile, resolveBiome, resolveEntryHabitat } from "@/lib/biomeTheme";
import { readObsField } from "@/lib/vocab";
import type { UserPodPaths } from "@/lib/podInit";
import { can, assertCan } from "@/lib/permissions";

interface OwnerCtx {
  profile: { webId: string; name: string | null };
  paths: UserPodPaths;
}

export default function EntryDetail() {
  const { entryId } = useParams();
  const navigate = useNavigate();
  const { state } = useAuth();
  const [obs, setObs] = useState<Record<string, unknown> | null>(null);
  const [obsUrl, setObsUrl] = useState<string | null>(null);
  const [owner, setOwner] = useState<OwnerCtx | null>(null);
  const [likes, setLikes] = useState<InteractionItem[]>([]);
  const [comments, setComments] = useState<InteractionItem[]>([]);
  const [myLikeUrl, setMyLikeUrl] = useState<string | null>(null);
  const [followingOwner, setFollowingOwner] = useState<boolean | null>(null);
  const [commentText, setCommentText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [likeBurst, setLikeBurst] = useState(0);
  const [commentBurst, setCommentBurst] = useState(0);

  const actor = state ? { role: state.role, parentWebId: state.parentWebId } : null;
  const canLike = can(actor, "like");
  const canComment = can(actor, "comment");
  const canFollow = can(actor, "follow");
  const canChat = can(actor, "chat");

  const load = useCallback(async () => {
    if (!state || !entryId) return;
    const entry = state.catalog.items.find((e) => e.id === entryId);
    if (!entry) {
      setError("Entri tidak ditemukan di katalog.");
      return;
    }
    const url = entry.observationUrl;
    const doc = await fetchObservationDocument(url);
    if (!doc) {
      setError("Dokumen observasi tidak dapat diakses (mungkin telah dihapus atau izin dicabut).");
      return;
    }
    setObs(doc);
    setObsUrl(url);

    try {
      const op = await fetchProfile(entry.ownerWebId);
      const ownerStorage = storageRootOf(entry.ownerWebId, op.storage);
      const paths: UserPodPaths =
        entry.ownerWebId.split("#")[0] === state.profile.webId.split("#")[0] && state.podPaths
          ? state.podPaths
          : ({
              ...(state.podPaths as UserPodPaths),
              interactions: `${natfunRoot(ownerStorage)}interactions/`,
            } as UserPodPaths);
      setOwner({ profile: { webId: entry.ownerWebId, name: op.name }, paths });

      const vi = await verifiedInteractions(paths, url);
      setLikes(vi.likes);
      setComments(vi.comments);

      const creatorId = readObsField(doc, "dcterms:creator");
      if (state.profile.webId.split("#")[0] === creatorId.split("#")[0] && vi.staleRefs.length > 0) {
        void deleteStaleRefs(vi.staleRefs);
      }

      if (canLike && state.podPaths) {
        const mine = await findMyLike(state.profile.webId, state.podPaths, url);
        setMyLikeUrl(mine);
        const ownerBase = entry.ownerWebId.split("#")[0];
        const adminBase = appConfig.adminWebId.split("#")[0];
        if (canFollow && ownerBase !== state.profile.webId.split("#")[0] && ownerBase !== adminBase) {
          setFollowingOwner(await isFollowing(state.podPaths, entry.ownerWebId));
        } else {
          setFollowingOwner(null);
        }
      }
    } catch {
      setError("Gagal memuat interaksi.");
    }
  }, [state, entryId, canLike, canFollow]);

  useEffect(() => {
    // oxlint-disable-next-line react/set-state-in-effect -- fetch data eksternal di mount
    load();
  }, [load]);

  const doLike = async () => {
    if (!state?.podPaths || !obsUrl || !owner) return;
    setBusy(true);
    try {
      assertCan(actor, "like");
      await likeEntry(state.profile.webId, state.podPaths, obsUrl, owner.paths);
      setLikeBurst((n) => n + 1);
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gagal menyukai.");
    } finally {
      setBusy(false);
    }
  };

  const doUnlike = async () => {
    if (!myLikeUrl || !obsUrl || !owner || !state?.podPaths) return;
    setBusy(true);
    try {
      const myRef = likes.find((l) => l.resourceUrl === myLikeUrl);
      const isOwner = owner.profile.webId.split("#")[0] === state.profile.webId.split("#")[0];
      await removeLike(myLikeUrl, myRef?.refUrl ?? "", isOwner);
      setMyLikeUrl(null);
      setError(null);
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gagal membatalkan suka.");
    } finally {
      setBusy(false);
    }
  };

  const doComment = async () => {
    if (!state?.podPaths || !obsUrl || !owner || !commentText.trim()) return;
    setBusy(true);
    try {
      assertCan(actor, "comment");
      await commentEntry(state.profile.webId, state.podPaths, obsUrl, owner.paths, commentText.trim());
      setCommentText("");
      setCommentBurst((n) => n + 1);
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gagal berkomentar.");
    } finally {
      setBusy(false);
    }
  };

  const doFollowOwner = async () => {
    if (!state?.podPaths || !state.officialRoot || !owner || busy) return;
    setBusy(true);
    try {
      assertCan(actor, "follow");
      await followUser(state.podPaths, state.profile.webId, owner.profile.webId, state.officialRoot, {
        actor: actor!,
      });
      setFollowingOwner(true);
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gagal mengikuti.");
    } finally {
      setBusy(false);
    }
  };

  const doUnfollowOwner = async () => {
    if (!state?.podPaths || !owner || busy) return;
    setBusy(true);
    try {
      await unfollowUser(state.podPaths, owner.profile.webId);
      setFollowingOwner(false);
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gagal berhenti mengikuti.");
    } finally {
      setBusy(false);
    }
  };

  const hideComment = async (refUrl: string) => {
    if (busy) return;
    setBusy(true);
    try {
      await removeInteractionRef(refUrl);
      setError(null);
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gagal menyembunyikan komentar.");
    } finally {
      setBusy(false);
    }
  };

  if (error && !obs) {
    return (
      <div className="mx-auto max-w-xl space-y-4 p-8 text-center">
        <p role="alert" className="rounded-xl border border-danger-200 bg-danger-50 p-4 text-sm text-danger-700">
          {error}
        </p>
        <Link to="/browse" className="inline-block text-sm font-semibold text-coastal-700 hover:underline">
          ← Kembali ke katalog
        </Link>
      </div>
    );
  }

  if (!obs) {
    return (
      <div className="mx-auto max-w-4xl space-y-4 p-4" aria-busy="true">
        <p className="sr-only">Memuat…</p>
        <div className="h-4 w-36 animate-pulse rounded bg-surface-subtle" />
        <div className="overflow-hidden rounded-2xl border border-border bg-surface">
          <div className="h-72 animate-pulse bg-surface-subtle" />
          <div className="space-y-3 p-5">
            <div className="h-7 w-1/3 animate-pulse rounded bg-surface-subtle" />
            <div className="h-4 w-1/4 animate-pulse rounded bg-surface-subtle" />
          </div>
        </div>
      </div>
    );
  }

  const catalogEntry = state?.catalog.items.find((e) => e.id === entryId);
  const val = (k: string): string => readObsField(obs, k);

  const localNameVal = val("dwc:vernacularName") || catalogEntry?.localName || "";
  const scientificNameVal = val("dwc:scientificName") || catalogEntry?.scientificName || "";
  const kingdomVal = val("dwc:kingdom") || catalogEntry?.kingdom || "";
  const classVal = val("dwc:class") || catalogEntry?.taxonClass || "";
  const familyVal = val("dwc:family") || catalogEntry?.family || "";
  const provinceVal = val("natfun:province") || catalogEntry?.province || "";
  const fallbackHabitat = catalogEntry && catalogEntry.localName === localNameVal ? catalogEntry.habitat : "";
  const habitatInfo = resolveEntryHabitat({
    habitat: val("natfun:habitat") || fallbackHabitat,
    localName: localNameVal,
    scientificName: scientificNameVal,
    kingdom: kingdomVal,
    taxonClass: classVal,
    family: familyVal,
    province: provinceVal,
    source: catalogEntry?.source,
  });
  const habitatVal = habitatInfo.habitat;
  const entryBiome = resolveBiome(kingdomVal, habitatVal);
  const biomeMeta = BIOME_META[entryBiome];
  const habitatProfile = getHabitatProfile(habitatVal);
  const entryAnimCls = kingdomVal === "Plantae" ? "nf-flora-enter" : "nf-fauna-enter";
  const statusCode = val("natfun:conservationStatus") || catalogEntry?.conservationStatus || "";
  const licenseId = licenses.find((l) => l.url === val("dcterms:license"))?.id ?? val("dcterms:license");
  const rawImg = val("schema:image") || val("schema:thumbnailUrl");
  const img = rawImg ? new URL(rawImg, obsUrl!).toString() : "";
  const creatorId = val("dcterms:creator");
  const isMyEntry = !!obsUrl && state?.profile.webId.split("#")[0] === creatorId.split("#")[0];
  const ownerHost = (() => {
    try {
      return new URL(owner?.profile.webId ?? creatorId).host;
    } catch {
      return "";
    }
  })();

  return (
    <BiomeBackdrop biome={entryBiome}>
      <div className="mx-auto max-w-4xl p-4 pb-10">
        <Link
          to="/browse"
          className={`inline-flex min-h-[36px] items-center text-sm font-medium hover:underline ${biomeMeta.accentTextClass}`}
        >
          ← Kembali ke katalog
        </Link>

        <article className={`${entryAnimCls} mt-2 overflow-hidden rounded-2xl border ${biomeMeta.panelClass}`}>
          <div
            data-testid="habitat-atmosphere-banner"
            className={`flex items-center justify-between gap-3 border-b px-5 py-3 sm:px-6 ${biomeMeta.headerBandClass}`}
          >
            <div className="flex min-w-0 items-center gap-2.5">
              <span className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border ${biomeMeta.badgeClass}`}>
                <HabitatIcon biome={entryBiome} className="h-4.5 w-4.5" />
              </span>
              <div className="min-w-0">
                <p className="truncate text-sm font-bold leading-tight">{biomeMeta.label}</p>
                <p className="truncate text-xs opacity-90">{biomeMeta.subtitle}</p>
              </div>
            </div>
            <HabitatBannerArt biome={entryBiome} className="hidden h-11 w-32 shrink-0 sm:block" />
          </div>

          {img && (
            <AuthImage
              src={img}
              alt={localNameVal}
              className="max-h-[440px] w-full border-b border-border bg-surface-subtle object-contain"
            />
          )}

          <div className="p-5 sm:p-6">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <h1 className="text-2xl font-bold tracking-tight text-ink sm:text-3xl">
                  {localNameVal}
                </h1>
                <p className="mt-0.5 italic text-ink-muted">{scientificNameVal}</p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${biomeMeta.badgeClass}`}
                >
                  <HabitatIcon biome={entryBiome} />
                  <span>{habitatVal}</span>
                </span>
                <KingdomBadge kingdom={kingdomVal} />
                <div className="inline-flex items-center gap-1.5">
                  <StatusBadge code={statusCode} />
                  {statusLabels[statusCode] && (
                    <span className="text-xs font-medium text-ink-muted">{statusLabels[statusCode]}</span>
                  )}
                </div>
              </div>
            </div>

            <dl className="mt-5 grid grid-cols-2 gap-x-6 gap-y-3 border-t border-border pt-4 text-sm sm:grid-cols-3">
              <Row k="Kingdom" v={kingdomVal} />
              <Row k="Kelas" v={classVal} />
              <Row k="Famili" v={familyVal} />
              <Row k="Provinsi" v={provinceVal} />
              <Row
                k="Habitat"
                v={
                  <span className="inline-flex flex-wrap items-center gap-1.5">
                    <span
                      className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs font-semibold ${biomeMeta.badgeClass}`}
                    >
                      <HabitatIcon biome={entryBiome} className="h-3 w-3" />
                      <span>{habitatVal}</span>
                    </span>
                    {habitatInfo.inferred && (
                      <span className="text-xs text-ink-subtle">(diperkirakan)</span>
                    )}
                  </span>
                }
              />
              <Row k="Lisensi" v={licenseId} />
              <Row
                k="Kontributor"
                v={
                  owner ? (
                    <span title={owner.profile.webId}>
                      {displayName({ ...owner.profile, storage: null })}
                      {ownerHost && (
                        <span className="ml-1 text-xs text-ink-subtle">({ownerHost})</span>
                      )}
                    </span>
                  ) : (
                    creatorId
                  )
                }
              />
            </dl>

            {canLike && (
              <div className="mt-6 flex flex-wrap items-center gap-2.5 border-t border-border pt-4">
                {myLikeUrl ? (
                  <button
                    disabled={busy}
                    onClick={doUnlike}
                    className={`relative inline-flex min-h-[40px] items-center gap-1.5 rounded-full bg-blossom-300 px-4 py-2 text-sm font-semibold text-bark-700 tabular-nums transition-all hover:bg-blossom-300/85 active:scale-95 disabled:opacity-50 ${likeBurst > 0 ? "nf-pop" : ""}`}
                  >
                    <PetalBurst burstKey={likeBurst} />
                    <HeartIcon filled />
                    <span>Disukai ({likes.length}) — batal</span>
                  </button>
                ) : (
                  <button
                    disabled={busy}
                    onClick={doLike}
                    className="relative inline-flex min-h-[40px] items-center gap-1.5 rounded-full border border-border-strong bg-surface px-4 py-2 text-sm font-semibold text-ink tabular-nums transition-all hover:border-blossom-300 hover:bg-blossom-100 active:scale-95 disabled:opacity-50"
                  >
                    <PetalBurst burstKey={likeBurst} />
                    <HeartIcon />
                    <span>Suka ({likes.length})</span>
                  </button>
                )}

                {owner && followingOwner !== null && (
                  followingOwner ? (
                    <button
                      disabled={busy}
                      onClick={doUnfollowOwner}
                      className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full bg-coastal-100 px-4 py-2 text-sm font-semibold text-coastal-800 transition-all hover:bg-coastal-200/70 active:scale-95 disabled:opacity-50"
                    >
                      <UserIcon />
                      <span>Mengikuti pemilik — berhenti</span>
                    </button>
                  ) : (
                    <button
                      disabled={busy}
                      onClick={doFollowOwner}
                      className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full border border-border-strong bg-surface px-4 py-2 text-sm font-semibold text-ink transition-all hover:bg-surface-subtle active:scale-95 disabled:opacity-50"
                    >
                      <UserIcon />
                      <span>Ikuti pemilik</span>
                    </button>
                  )
                )}

                {canChat && obsUrl && (
                  <button
                    type="button"
                    onClick={() =>
                      navigate("/messages", {
                        state: { shareUrl: obsUrl, shareLabel: localNameVal },
                      })
                    }
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full border border-border-strong bg-surface px-4 py-2 text-sm font-semibold text-ink transition-all hover:bg-surface-subtle active:scale-95"
                  >
                    <ChatIcon />
                    <span>Bagikan ke mutual</span>
                  </button>
                )}
              </div>
            )}

            {!canLike && (
              <p className="mt-5 flex items-center gap-1.5 border-t border-border pt-4 text-sm text-ink-muted tabular-nums">
                <HeartIcon filled className="h-4 w-4 text-bark-600" />
                <span>
                  {likes.length} suka
                  {state?.role === "Child" && (
                    <>
                      {" "}
                      ·{" "}
                      <Link to="/family" className="font-medium text-coastal-700 hover:underline">
                        Tautkan akun ke orang tua di menu Keluarga
                      </Link>{" "}
                      untuk menyukai dan berkomentar.
                    </>
                  )}
                </span>
              </p>
            )}
          </div>
        </article>

        {habitatProfile && (
          <section
            aria-labelledby="habitat-section-heading"
            data-testid="habitat-section"
            className={`mt-4 rounded-2xl border p-5 sm:p-6 ${biomeMeta.panelClass}`}
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 id="habitat-section-heading" className="text-lg font-bold tracking-tight text-ink">
                  Bagian Habitat: {habitatVal}
                </h2>
                <p className="mt-1 max-w-[65ch] text-sm text-ink-muted">{habitatProfile.summary}</p>
              </div>
              <Link
                to={`/browse?habitat=${encodeURIComponent(habitatVal)}`}
                className={`inline-flex min-h-[44px] items-center rounded-lg px-4 py-2 text-sm font-semibold transition-transform active:scale-95 ${biomeMeta.buttonClass}`}
              >
                Jelajahi habitat ini →
              </Link>
            </div>

            {habitatInfo.inferred && habitatInfo.reason && (
              <p className="mt-3 rounded-lg border border-border bg-surface/85 px-3 py-2 text-xs text-ink-muted">
                <strong>Catatan data:</strong> Habitat tidak tercatat di dokumen observasi asli, sehingga ditetapkan
                otomatis: {habitatInfo.reason}
              </p>
            )}

            <dl className="mt-4 grid gap-4 border-t border-border/80 pt-4 text-sm sm:grid-cols-3">
              <div>
                <dt className="text-xs font-semibold uppercase tracking-wide text-ink-subtle">Zona Hidup</dt>
                <dd className="mt-1 text-ink">{habitatProfile.zone}</dd>
              </div>
              <div>
                <dt className="text-xs font-semibold uppercase tracking-wide text-ink-subtle">Iklim &amp; Kondisi</dt>
                <dd className="mt-1 text-ink">{habitatProfile.climate}</dd>
              </div>
              <div>
                <dt className="text-xs font-semibold uppercase tracking-wide text-ink-subtle">
                  Peran {kingdomVal === "Plantae" ? "Flora" : "Fauna"} di Ekosistem
                </dt>
                <dd className="mt-1 text-ink">
                  {kingdomVal === "Plantae" ? habitatProfile.floraRole : habitatProfile.faunaRole}
                </dd>
              </div>
            </dl>

            <ul className="mt-4 flex flex-wrap gap-2" aria-label="Ciri ekosistem habitat">
              {habitatProfile.features.map((feat) => (
                <li
                  key={feat}
                  className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold ${biomeMeta.tagClass}`}
                >
                  <HabitatIcon biome={entryBiome} className="h-3 w-3" />
                  <span>{feat}</span>
                </li>
              ))}
            </ul>
          </section>
        )}

        <section className="mt-4 rounded-2xl border border-border bg-surface p-5 sm:p-6">
          <h2 className="font-semibold text-ink tabular-nums">Komentar ({comments.length})</h2>
          {error && obs && (
            <p role="alert" className="mt-3 rounded-lg border border-danger-200 bg-danger-50 p-3 text-sm text-danger-700">
              {error}
            </p>
          )}
          {canComment && (
            <div className="mt-3 space-y-1.5">
              <div className="flex gap-2">
                <input
                  value={commentText}
                  onChange={(e) => setCommentText(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.shiftKey && commentText.trim() && !busy) {
                      e.preventDefault();
                      void doComment();
                    }
                  }}
                  maxLength={500}
                  placeholder="Tulis komentar (maks 500 karakter)…"
                  className="flex-1 rounded-md border border-border-strong bg-surface px-3 py-2 text-sm text-ink placeholder:text-ink-subtle"
                />
                <button
                  disabled={busy || !commentText.trim()}
                  onClick={doComment}
                  className={`relative min-h-[40px] rounded-md px-4 text-sm font-semibold transition-all active:scale-95 disabled:opacity-50 ${biomeMeta.buttonClass}`}
                >
                  <PetalBurst burstKey={commentBurst} />
                  Kirim
                </button>
              </div>
              <p className="text-right text-xs text-ink-subtle tabular-nums">{commentText.length}/500</p>
            </div>
          )}
          <ul className="mt-4 space-y-3">
            {comments.map((c) => (
              <li key={c.refUrl} className="rounded-lg border border-border/70 bg-canvas p-3.5 text-sm">
                <div className="flex items-start justify-between gap-2">
                  <p className="max-w-[65ch] whitespace-pre-wrap break-words text-ink">{c.content}</p>
                  {isMyEntry && (
                    <button
                      title="Sembunyikan komentar"
                      onClick={() => hideComment(c.refUrl)}
                      className="min-h-[32px] shrink-0 rounded px-2 py-1 text-xs text-ink-subtle hover:bg-danger-50 hover:text-danger-600"
                    >
                      ✕ sembunyikan
                    </button>
                  )}
                </div>
                <p className="mt-1.5 text-xs text-ink-subtle tabular-nums">
                  {c.actor.split("/")[2]} · {new Date(c.published).toLocaleString("id-ID")}
                </p>
              </li>
            ))}
            {comments.length === 0 && <li className="text-sm text-ink-subtle">Belum ada komentar.</li>}
          </ul>
        </section>
      </div>
    </BiomeBackdrop>
  );
}

function Row({ k, v }: { k: string; v: React.ReactNode }) {
  return (
    <div>
      <dt className="text-xs font-medium uppercase tracking-wide text-ink-subtle">{k}</dt>
      <dd className="mt-0.5 break-words text-ink">{v}</dd>
    </div>
  );
}
