import { useEffect, useMemo, useRef, useState } from "react";
import { NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "@/context/AuthContext";
import { displayName } from "@/lib/profile";
import { can, type Action } from "@/lib/permissions";
import { BrandMark, ChevronDownIcon, CloseIcon, MenuIcon } from "@/components/Icons";

interface NavEntry {
  to: string;
  label: string;
  action: Action;
}

interface NavGroup {
  id: string;
  label: string;
  items: NavEntry[];
}

const RAW_GROUPS: NavGroup[] = [
  {
    id: "browse",
    label: "Jelajahi",
    items: [{ to: "/browse", label: "Jelajahi", action: "view" }],
  },
  {
    id: "contribute",
    label: "Kontribusi",
    items: [
      { to: "/upload", label: "Unggah Observasi", action: "upload" },
      { to: "/submissions", label: "Kirimanku", action: "upload" },
    ],
  },
  {
    id: "community",
    label: "Komunitas",
    items: [
      { to: "/following", label: "Mengikuti", action: "follow" },
      { to: "/messages", label: "Pesan", action: "chat" },
    ],
  },
  {
    id: "family",
    label: "Keluarga",
    items: [
      { to: "/family", label: "Keluarga", action: "family" },
      { to: "/monitor", label: "Pantau Anak", action: "monitorChildren" },
      { to: "/apply-parent", label: "Jadi Parent", action: "requestParent" },
    ],
  },
  {
    id: "moderation",
    label: "Moderasi",
    items: [
      { to: "/admin", label: "Antrean Observasi", action: "moderate" },
      { to: "/admin/parents", label: "Pengajuan Parent", action: "moderate" },
    ],
  },
];

export default function Layout() {
  const { state, logout, session } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [openMenu, setOpenMenu] = useState<string | null>(null);
  const [mobileOpen, setMobileOpen] = useState(false);
  const navRef = useRef<HTMLElement>(null);

  const actor = state ? { role: state.role, parentWebId: state.parentWebId } : null;
  const canProfile = !!actor && can(actor, "profile");
  const roleLabel = !state
    ? ""
    : state.role === "Admin"
      ? "Admin"
      : state.role === "Parent"
        ? "Orang Tua"
        : state.parentWebId
          ? "Anak"
          : "Anak · Mode Baca";

  const groups = useMemo(() => {
    const a = state ? { role: state.role, parentWebId: state.parentWebId } : null;
    return RAW_GROUPS.map((g) => ({
      ...g,
      items: g.items.filter((i) => !a || can(a, i.action)),
    })).filter((g) => g.items.length > 0);
  }, [state]);

  useEffect(() => {
    // oxlint-disable-next-line react/set-state-in-effect -- tutup menu saat berpindah rute
    setOpenMenu(null);
    setMobileOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (navRef.current && !navRef.current.contains(e.target as Node)) {
        setOpenMenu(null);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpenMenu(null);
        setMobileOpen(false);
      }
    };
    document.addEventListener("mousedown", onDocClick);
    window.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDocClick);
      window.removeEventListener("keydown", onKey);
    };
  }, []);

  const linkCls = (active: boolean) =>
    `rounded-md px-3 py-2 text-sm font-medium transition-colors ${
      active
        ? "bg-coastal-100 font-semibold text-coastal-800"
        : "text-ink-muted hover:bg-surface-subtle hover:text-ink"
    }`;

  return (
    <div className="flex min-h-screen flex-col bg-canvas text-ink">
      <header className="sticky top-0 z-30 border-b border-border bg-surface/95 backdrop-blur-xs">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-2.5">
          <div className="flex items-center gap-6">
            <NavLink
              to="/browse"
              className="inline-flex items-center gap-2 text-lg font-bold tracking-tight text-coastal-700"
            >
              <BrandMark className="h-6 w-6 shrink-0" />
              <span>NatFun</span>
            </NavLink>

            <nav ref={navRef} aria-label="Navigasi utama" className="hidden items-center gap-1 md:flex">
              {groups.map((group) => {
                if (group.items.length === 1) {
                  const item = group.items[0];
                  return (
                    <NavLink
                      key={group.id}
                      to={item.to}
                      className={({ isActive }) => linkCls(isActive)}
                    >
                      {item.label}
                    </NavLink>
                  );
                }

                const isGroupActive = group.items.some((i) => location.pathname === i.to);
                const isOpen = openMenu === group.id;
                return (
                  <div
                    key={group.id}
                    className="relative"
                    onBlur={(e) => {
                      if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
                        setOpenMenu((cur) => (cur === group.id ? null : cur));
                      }
                    }}
                  >
                    <button
                      type="button"
                      aria-expanded={isOpen}
                      aria-controls={`nav-menu-${group.id}`}
                      onClick={() => setOpenMenu(isOpen ? null : group.id)}
                      className={`inline-flex min-h-[44px] items-center gap-1 ${linkCls(isGroupActive)}`}
                    >
                      <span>{group.label}</span>
                      <ChevronDownIcon className={`h-3.5 w-3.5 transition-transform ${isOpen ? "rotate-180" : ""}`} />
                    </button>
                    {isOpen && (
                      <div
                        id={`nav-menu-${group.id}`}
                        className="nf-dropdown-enter absolute left-0 mt-1.5 min-w-48 rounded-xl border border-border bg-surface p-1.5 shadow-md"
                      >
                        {group.items.map((item) => (
                          <NavLink
                            key={item.to}
                            to={item.to}
                            className={({ isActive }) =>
                              `block rounded-lg px-3 py-2.5 text-sm transition-colors ${
                                isActive
                                  ? "bg-coastal-100 font-semibold text-coastal-800"
                                  : "text-ink hover:bg-surface-subtle"
                              }`
                            }
                          >
                            {item.label}
                          </NavLink>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </nav>
          </div>

          <div className="flex items-center gap-2">
            {session.info.isLoggedIn && state && (
              <>
                {canProfile ? (
                  <NavLink
                    to="/profile"
                    className={({ isActive }) =>
                      `hidden min-h-[44px] items-center gap-2 rounded-full border px-3 py-1.5 text-sm transition-colors sm:inline-flex ${
                        isActive
                          ? "border-coastal-500 bg-coastal-100 font-semibold text-coastal-800"
                          : "border-border bg-canvas text-ink hover:bg-surface-subtle"
                      }`
                    }
                  >
                    <span className="max-w-36 truncate font-medium">{displayName(state.profile)}</span>
                    <span className="rounded-full bg-surface-subtle px-2 py-0.5 text-xs text-ink-muted">
                      {roleLabel}
                    </span>
                  </NavLink>
                ) : (
                  <div className="hidden min-h-[44px] items-center gap-2 rounded-full border border-border bg-canvas px-3 py-1.5 text-sm sm:inline-flex">
                    <span className="max-w-36 truncate font-medium text-ink">{displayName(state.profile)}</span>
                    <span className="rounded-full bg-surface-subtle px-2 py-0.5 text-xs text-ink-muted">
                      {roleLabel}
                    </span>
                  </div>
                )}
                <button
                  type="button"
                  onClick={async () => {
                    await logout();
                    navigate("/");
                  }}
                  className="hidden min-h-[44px] rounded-md border border-border-strong bg-surface px-3 py-1.5 text-sm font-medium text-ink transition-colors hover:bg-surface-subtle md:inline-flex md:items-center"
                >
                  Keluar
                </button>
              </>
            )}

            <button
              type="button"
              aria-label={mobileOpen ? "Tutup menu navigasi" : "Buka menu navigasi"}
              aria-expanded={mobileOpen}
              onClick={() => setMobileOpen((v) => !v)}
              className="inline-flex h-11 w-11 items-center justify-center rounded-lg border border-border bg-surface text-ink hover:bg-surface-subtle md:hidden"
            >
              {mobileOpen ? <CloseIcon /> : <MenuIcon />}
            </button>
          </div>
        </div>

        {mobileOpen && (
          <div className="nf-drawer-enter border-t border-border bg-surface px-4 py-3 md:hidden">
            <nav aria-label="Menu seluler" className="space-y-3">
              {groups.map((group) => (
                <div key={group.id} className="space-y-1">
                  {group.items.length > 1 && (
                    <p className="px-2 text-xs font-semibold uppercase tracking-wide text-ink-subtle">
                      {group.label}
                    </p>
                  )}
                  <div className="flex flex-col gap-1">
                    {group.items.map((item) => (
                      <NavLink
                        key={item.to}
                        to={item.to}
                        className={({ isActive }) => `flex min-h-[44px] items-center ${linkCls(isActive)}`}
                      >
                        {item.label}
                      </NavLink>
                    ))}
                  </div>
                </div>
              ))}

              {session.info.isLoggedIn && state && (
                <div className="space-y-2 border-t border-border pt-3">
                  {canProfile ? (
                    <NavLink
                      to="/profile"
                      className={({ isActive }) => `flex min-h-[44px] items-center ${linkCls(isActive)}`}
                    >
                      Profil ({displayName(state.profile)} · {roleLabel})
                    </NavLink>
                  ) : (
                    <p className="px-3 py-2 text-sm text-ink-muted">
                      Akun: <strong className="text-ink">{displayName(state.profile)}</strong> · {roleLabel}
                    </p>
                  )}
                  <button
                    type="button"
                    onClick={async () => {
                      await logout();
                      navigate("/");
                    }}
                    className="min-h-[44px] w-full rounded-md border border-border-strong bg-surface px-3 py-2 text-left text-sm font-medium text-ink hover:bg-surface-subtle"
                  >
                    Keluar
                  </button>
                </div>
              )}
            </nav>
          </div>
        )}
      </header>

      <main className="flex-1">
        {state && !state.officialRoot && (
          <div
            role="status"
            className="border-b border-warn-300 bg-warn-100 px-4 py-2.5 text-center text-sm text-bark-700"
          >
            Katalog resmi sementara tidak dapat diakses. Fitur katalog dan moderasi dinonaktifkan hingga koneksi pulih.
            {import.meta.env.DEV && (
              <span className="ml-1 text-xs">
                (Dev: periksa <code>VITE_NATFUN_ADMIN_WEBID</code> di <code>.env.local</code> lalu muat ulang.)
              </span>
            )}
          </div>
        )}
        <div key={location.pathname} className="nf-page-enter min-h-full">
          <Outlet />
        </div>
      </main>

      <footer className="border-t border-border bg-surface px-4 py-3 text-center text-xs text-ink-subtle">
        NatFun — data pribadi Anda tersimpan di ruang Solid pribadi Anda.
      </footer>
    </div>
  );
}
