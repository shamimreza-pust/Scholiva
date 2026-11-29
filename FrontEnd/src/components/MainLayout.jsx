import { Outlet, useNavigate, useLocation } from "react-router-dom";
import { useCallback, useEffect, useState } from "react";
import {
  Home,
  GraduationCap,
  Users,
  Zap,
  Settings,
  Search,
  Menu,
  Bell,
  MessageSquare,
} from "lucide-react";
import api from "../utils/api";
import { clearSession } from "../utils/auth";
import { useSocial } from "../context/SocialContext";
import Sidebar from "./Sidebar";

export default function MainLayout() {
  const { unreadNotifications, unreadMessages } = useSocial();
  const [user, setUser] = useState(null);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [search, setSearch] = useState("");
  const navigate = useNavigate();
  const location = useLocation();

  const fetchProfile = useCallback(async () => {
    try {
      const res = await api.get("/users/profile");
      setUser(res.data);
    } catch {
      clearSession();
      navigate("/login");
    }
  }, [navigate]);

  useEffect(() => {
    fetchProfile();
  }, [fetchProfile]);

  const handleLogout = () => {
    clearSession();
    navigate("/login");
  };

  const handleSearch = (event) => {
    event.preventDefault();
    const query = search.trim();
    navigate(query ? `/search?q=${encodeURIComponent(query)}` : "/search");
  };

  if (!user) {
    return (
      <div className="min-h-screen bg-white flex flex-col items-center justify-center font-sans">
        <div className="relative mb-8">
          <div className="absolute inset-0 bg-indigo-500/10 rounded-full animate-ping duration-[3000ms]" />
          <div className="absolute inset-0 bg-indigo-500/5 rounded-full animate-pulse duration-[2000ms]" />
          <div className="relative w-24 h-24 bg-indigo-600 rounded-[32px] shadow-2xl shadow-indigo-200 flex items-center justify-center group">
            <GraduationCap className="w-12 h-12 text-white animate-bounce duration-[2500ms]" />
          </div>
        </div>
        <div className="text-center space-y-2">
          <h1 className="text-3xl font-black text-slate-900 tracking-tight">Scholiva</h1>
          <p className="text-slate-400 font-bold uppercase tracking-[0.3em] text-[10px] animate-pulse">
            Authenticating...
          </p>
        </div>
        <div className="mt-12 w-48 h-1 bg-slate-100 rounded-full overflow-hidden">
          <div className="h-full bg-indigo-600 animate-progress w-full rounded-full" />
        </div>
        <style>{`
          @keyframes progress {
            0% { transform: translateX(-100%); }
            100% { transform: translateX(100%); }
          }
          .animate-progress {
            animation: progress 1.5s infinite linear;
          }
        `}</style>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 font-sans flex flex-col md:flex-row overflow-x-hidden">
      <Sidebar
        user={user}
        onLogout={handleLogout}
        isOpen={isSidebarOpen}
        onClose={() => setIsSidebarOpen(false)}
      />

      <main className="flex-1 flex flex-col min-h-screen md:ml-[320px] overflow-hidden">
        <header className="sticky top-0 z-40 bg-white/80 backdrop-blur-md border-b border-slate-200/60 px-4 md:px-8 py-3">
          <div className="max-w-6xl mx-auto flex items-center justify-between gap-4">
            <div className="flex items-center gap-4 flex-1">
              <form onSubmit={handleSearch} className="hidden lg:flex items-center w-full max-w-md relative group">
                <Search className="absolute left-4 w-4 h-4 text-slate-400 group-focus-within:text-indigo-600 transition-colors" />
                <input
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search faculty or classmates..."
                  className="w-full pl-11 pr-4 py-2.5 bg-slate-100/50 border border-transparent focus:bg-white focus:border-indigo-200 focus:ring-4 focus:ring-indigo-500/5 rounded-2xl outline-none text-sm font-medium transition-all"
                />
              </form>
            </div>

            <nav className="flex items-center gap-1 md:gap-2">
              <NavIcon
                icon={<Home className="w-5 h-5" />}
                label="Feed"
                active={location.pathname === "/feed" || location.pathname === "/dashboard"}
                onClick={() => navigate("/feed")}
              />
              <NavIcon
                icon={<GraduationCap className="w-5 h-5" />}
                label="Classrooms"
                active={location.pathname.startsWith("/classroom")}
                onClick={() => navigate("/classrooms")}
              />
              <NavIcon
                icon={<Users className="w-5 h-5" />}
                label="Faculty"
                active={location.pathname === "/search"}
                onClick={() => navigate("/search")}
              />
              <NavIcon
                icon={<MessageSquare className="w-5 h-5" />}
                label="Messages"
                active={location.pathname.startsWith("/messages")}
                badge={unreadMessages}
                onClick={() => navigate("/messages")}
              />
              <NavIcon
                icon={<Bell className="w-5 h-5" />}
                label="Notifications"
                active={location.pathname === "/notifications"}
                badge={unreadNotifications}
                onClick={() => navigate("/notifications")}
              />
              {user.role === "teacher" ? (
                <NavIcon
                  icon={<Zap className="w-5 h-5" />}
                  label="Studio"
                  active={location.pathname === "/assessment-studio"}
                  onClick={() => navigate("/assessment-studio")}
                />
              ) : (
                <NavIcon
                  icon={<Zap className="w-5 h-5" />}
                  label="Exams"
                  active={location.pathname === "/quizzes"}
                  onClick={() => navigate("/quizzes")}
                />
              )}
            </nav>

            <div className="flex items-center gap-2">
              <button
                onClick={() => navigate("/settings")}
                className="p-2.5 text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-xl transition-all"
                title="Settings"
              >
                <Settings className="w-5 h-5" />
              </button>
              <button
                onClick={() => setIsSidebarOpen(true)}
                className="md:hidden p-2.5 text-slate-600 hover:bg-slate-100 rounded-xl transition-all"
                title="Menu"
              >
                <Menu className="w-5 h-5" />
              </button>
            </div>
          </div>
        </header>

        <div className="flex-1 p-4 md:p-8 lg:p-10">
          <div className="max-w-6xl mx-auto">
            <Outlet context={{ user, fetchProfile }} />
          </div>
        </div>
      </main>
    </div>
  );
}

function NavIcon({ icon, label, active, onClick, badge = 0 }) {
  return (
    <button
      onClick={onClick}
      className={`relative flex flex-col items-center justify-center w-12 h-11 md:w-16 md:h-12 rounded-xl transition-all group ${
        active ? "text-indigo-600 bg-indigo-50/50" : "text-slate-400 hover:text-slate-600 hover:bg-slate-50"
      }`}
      title={label}
    >
      <div className={`${active ? "scale-110" : "group-hover:scale-110"} transition-all`}>
        {icon}
      </div>
      {badge > 0 && (
        <span className="absolute top-0.5 right-1 min-w-[16px] h-4 px-1 rounded-full bg-rose-500 text-white text-[9px] font-black flex items-center justify-center">
          {badge > 9 ? "9+" : badge}
        </span>
      )}
      <div className={`absolute bottom-1 w-1 h-1 rounded-full bg-indigo-600 transition-all ${
        active ? "opacity-100 scale-100" : "opacity-0 scale-0"
      }`} />
    </button>
  );
}
