import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { AuthProvider, useAuth } from "@/context/AuthContext";
import { can, type Action } from "@/lib/permissions";
import Layout from "@/components/Layout";
import Landing from "@/pages/Landing";
import Browse from "@/pages/Browse";
import EntryDetail from "@/pages/EntryDetail";
import Upload from "@/pages/Upload";
import MySubmissions from "@/pages/MySubmissions";
import Following from "@/pages/Following";
import Messages from "@/pages/Messages";
import Family from "@/pages/Family";
import AdminQueue from "@/pages/AdminQueue";
import Profile from "@/pages/Profile";
import ParentApplication from "@/pages/ParentApplication";
import AdminParentRequests from "@/pages/AdminParentRequests";
import Monitor from "@/pages/Monitor";

function Gate({
  children,
  action,
}: {
  children: React.ReactNode;
  action?: Action | Action[];
}) {
  const { ready, session, state } = useAuth();
  if (!ready) return <p className="p-8 text-center text-ink-muted">Memuat sesi…</p>;
  if (!session.info.isLoggedIn || !state) return <Navigate to="/" replace />;
  const actions = action === undefined ? [] : Array.isArray(action) ? action : [action];
  const actor = { role: state.role, parentWebId: state.parentWebId };
  if (actions.length > 0 && !actions.some((a) => can(actor, a))) {
    return <Navigate to="/browse" replace />;
  }
  return <>{children}</>;
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          <Route path="/" element={<Landing />} />
          <Route element={<Gate><Layout /></Gate>}>
            <Route path="/browse" element={<Browse />} />
            <Route path="/entry/:entryId" element={<EntryDetail />} />
            <Route path="/upload" element={<Gate action="upload"><Upload /></Gate>} />
            <Route path="/submissions" element={<Gate action="upload"><MySubmissions /></Gate>} />
            <Route path="/following" element={<Gate action="follow"><Following /></Gate>} />
            <Route path="/messages" element={<Gate action="chat"><Messages /></Gate>} />
            <Route path="/family" element={<Gate action="family"><Family /></Gate>} />
            <Route path="/admin" element={<Gate action="moderate"><AdminQueue /></Gate>} />
            <Route path="/profile" element={<Gate action="profile"><Profile /></Gate>} />
            <Route
              path="/apply-parent"
              element={
                <Gate action="requestParent">
                  <ParentApplication />
                </Gate>
              }
            />
            <Route
              path="/admin/parents"
              element={
                <Gate action="moderate">
                  <AdminParentRequests />
                </Gate>
              }
            />
            <Route
              path="/monitor"
              element={
                <Gate action="monitorChildren">
                  <Monitor />
                </Gate>
              }
            />
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  );
}