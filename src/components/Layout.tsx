import { NavLink, Outlet, useNavigate } from "react-router-dom";
import { useAuth } from "@/context/AuthContext";
import { displayName } from "@/lib/profile";
import { can, type Action } from "@/lib/permissions";

const navItems: { to: string; label: string; action: Action }[] = [
  { to: "/browse", label: "Jelajahi", action: "view" },
  { to: "/upload", label: "Unggah", action: "upload" },
  { to: "/submissions", label: "Kirimanku", action: "upload" },
  { to: "/following", label: "Mengikuti", action: "follow" },
  { to: "/messages", label: "Pesan", action: "chat" },
  { to: "/family", label: "Keluarga", action: "family" },
  { to: "/admin", label: "Moderasi", action: "moderate" },
  { to: "/profile", label: "Profil", action: "profile" },
  { to: "/apply-parent", label: "Jadi Parent", action: "requestParent" },
  { to: "/admin/parents", label: "Pengajuan Parent", action: "moderate" },
  { to: "/monitor", label: "Pantau Anak", action: "monitorChildren" },
];

export default function Layout() {
  const { state, logout, session } = useAuth();
  const navigate = useNavigate();
  const actor = state ? { role: state.role, parentWebId: state.parentWebId } : null;
  const items = navItems.filter((i) => !actor || can(actor, i.action));

  return (
    <div className="flex h-full flex-col">
      <header className="flex items-center justify-between border-b border-stone-200 bg-white px-4 py-3">
        <NavLink to="/browse" className="text-lg font-bold text-leaf-700">
          🌿 NatFun
        </NavLink>
        <nav className="flex flex-wrap items-center gap-1">
          {items.map((i) => (
            <NavLink
              key={i.to}
              to={i.to}
              className={({ isActive }) =>
                `rounded-md px-3 py-1.5 text-sm font-medium ${
                  isActive ? "bg-leaf-100 text-leaf-700" : "text-stone-600 hover:bg-stone-100"
                }`
              }
            >
              {i.label}
            </NavLink>
          ))}
        </nav>
        <div className="flex items-center gap-3">
          {session.info.isLoggedIn && state && (
            <>
              <span className="hidden text-sm text-stone-500 sm:inline">
                {displayName(state.profile)} · {state.role}
              </span>
              <button
                onClick={async () => {
                  await logout();
                  navigate("/");
                }}
                className="rounded-md border border-stone-300 px-3 py-1.5 text-sm hover:bg-stone-100"
              >
                Keluar
              </button>
            </>
          )}
        </div>
      </header>
      <main className="flex-1 overflow-auto">
        {state && !state.officialRoot && (
          <div className="bg-amber-100 px-4 py-2 text-center text-sm text-amber-800">
            Official Pod belum dapat diakses — set <code>VITE_NATFUN_ADMIN_WEBID</code> ke WebID
            Admin yang valid lalu muat ulang. Fitur katalog/moderasi dinonaktifkan sementara.
          </div>
        )}
        <Outlet />
      </main>
      <footer className="border-t border-stone-200 bg-white px-4 py-2 text-center text-xs text-stone-400">
        NatFun — data Anda tersimpan di Pod Anda sendiri (Solid). Tidak terenkripsi end-to-end.
      </footer>
    </div>
  );
}
