import {
  BrainCircuit,
  ChevronRight,
  GraduationCap,
  Home,
  LogOut,
  PlusCircle,
  Search,
  Settings,
  UserPlus,
  BarChart3,
  BookOpenCheck,
  MessageSquare,
  Bell,
  Bookmark,
} from "lucide-react";
import { NavLink, useNavigate } from "react-router-dom";
import { useSocial } from "../context/SocialContext";

function NavItem({ to, icon, label, badge, onClick }) {
  return (
    <NavLink
      to={to}
      onClick={onClick}
      className={({ isActive }) =>
        `group flex items-center gap-3 px-2 py-2 rounded-xl font-medium text-[14px] transition-all duration-200 ${
          isActive
            ? "bg-indigo-50 text-indigo-700"
            : "text-slate-600 hover:bg-slate-100"
        }`
      }
    >
      <div className="w-9 h-9 rounded-lg flex items-center justify-center transition-colors bg-slate-100 text-slate-500 group-hover:bg-slate-200">
        {icon}
      </div>
      <span className="flex-1 truncate font-semibold tracking-tight">{label}</span>
      {badge && (
        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-500 text-white shadow-sm">
          {badge}
        </span>
      )}
    </NavLink>
  );
}

function SectionLabel({ children }) {
  return (
    <div className="flex items-center justify-between px-2 pt-6 pb-2">
      <p className="text-[12px] font-bold text-slate-400 uppercase tracking-widest">
        {children}
      </p>
    </div>
  );
}

export default function Sidebar({ user, onLogout, isOpen, onClose }) {
  const navigate = useNavigate();
  const { unreadNotifications, unreadMessages } = useSocial();

  const go = (path) => {
    navigate(path);
    onClose();
  };

  return (
    <>
      {isOpen && (
        <div
          className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm z-[55] md:hidden transition-all duration-300"
          onClick={onClose}
        />
      )}

      <aside
        className={`fixed top-0 md:left-0 h-screen w-[320px] z-[58] bg-[#F7F8FA] border-l md:border-r border-slate-200/60 flex flex-col overflow-hidden transition-all duration-300 ${
          isOpen ? "right-0 translate-x-0" : "right-0 translate-x-full md:translate-x-0"
        }`}
      >
        <div className="bg-white px-6 py-6 border-b border-slate-100 shadow-sm">
          <div className="flex items-center gap-3 mb-8">
            <div className="w-8 h-8 bg-indigo-600 rounded-lg flex items-center justify-center">
              <BrainCircuit className="w-5 h-5 text-white" />
            </div>
            <h1 className="text-xl font-black tracking-tighter text-slate-900">Scholiva</h1>
          </div>

          <div
            onClick={() => go(`/user/${user?._id}`)}
            className="flex items-center gap-4 p-2 -mx-2 rounded-xl hover:bg-slate-50 transition-colors cursor-pointer group"
          >
            <div className="relative">
              <div className="w-12 h-12 rounded-full border-2 border-white shadow-md overflow-hidden bg-indigo-50 flex items-center justify-center text-indigo-600 font-bold text-lg">
                {user?.profilePicture ? (
                  <img src={user.profilePicture} alt="User" className="w-full h-full object-cover" />
                ) : (
                  user?.name?.[0]?.toUpperCase()
                )}
              </div>
              <div className="absolute bottom-0 right-0 w-3.5 h-3.5 bg-emerald-500 border-2 border-white rounded-full shadow-sm" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="font-bold text-slate-900 text-sm truncate">{user?.name}</p>
              <p className="text-[11px] text-slate-500 font-medium capitalize">{user?.role} Portal</p>
            </div>
            <ChevronRight className="w-4 h-4 text-slate-300 group-hover:text-slate-500 transition-colors" />
          </div>
        </div>

        <div className="flex-1 overflow-y-auto px-4 py-4 space-y-1 custom-scrollbar">
          <div className="space-y-1">
            <NavItem to="/feed" icon={<Home className="w-5 h-5" />} label="Home Feed" onClick={onClose} />
            <NavItem
              to="/search"
              icon={<Search className="w-5 h-5" />}
              label={user?.role === "student" ? "Faculty Directory" : "Academic Directory"}
              onClick={onClose}
            />
          </div>

          <SectionLabel>Your Shortcuts</SectionLabel>
          <div className="space-y-1">
            {user?.role === "teacher" ? (
              <>
                <NavItem to="/assessment-studio" icon={<PlusCircle className="w-5 h-5" />} label="Assessment Studio" onClick={onClose} />
                <NavItem to="/requests" icon={<UserPlus className="w-5 h-5" />} label="Student Requests" onClick={onClose} />
              </>
            ) : (
              <>
                <NavItem to="/my-learning" icon={<BarChart3 className="w-5 h-5" />} label="Learning Insights" onClick={onClose} />
                <NavItem to="/quizzes" icon={<BookOpenCheck className="w-5 h-5" />} label="Exam Center" onClick={onClose} />
              </>
            )}
            <NavItem to="/classrooms" icon={<GraduationCap className="w-5 h-5" />} label="Virtual Classrooms" onClick={onClose} />
          </div>

          <SectionLabel>Social</SectionLabel>
          <div className="space-y-1">
            <NavItem to="/messages" icon={<MessageSquare className="w-5 h-5" />} label="Messages" badge={unreadMessages || null} onClick={onClose} />
            <NavItem to="/notifications" icon={<Bell className="w-5 h-5" />} label="Notifications" badge={unreadNotifications || null} onClick={onClose} />
            <NavItem to="/bookmarks" icon={<Bookmark className="w-5 h-5" />} label="Saved Posts" onClick={onClose} />
          </div>
        </div>

        <div className="p-4 bg-white border-t border-slate-100 mt-auto shadow-[0_-4px_12px_rgba(0,0,0,0.02)]">
          <div className="grid grid-cols-2 gap-2 mb-4">
            <button
              onClick={() => go("/settings")}
              className="flex flex-col items-center gap-1.5 py-3 rounded-2xl hover:bg-slate-50 text-slate-500 hover:text-indigo-600 transition-all border border-transparent hover:border-slate-100"
            >
              <Settings className="w-5 h-5" />
              <span className="text-[10px] font-bold uppercase tracking-tighter">Settings</span>
            </button>
            <button
              onClick={onLogout}
              className="flex flex-col items-center gap-1.5 py-3 rounded-2xl hover:bg-rose-50 text-slate-500 hover:text-rose-600 transition-all border border-transparent hover:border-rose-100"
            >
              <LogOut className="w-5 h-5" />
              <span className="text-[10px] font-bold uppercase tracking-tighter">Logout</span>
            </button>
          </div>

          <div className="pt-3 text-center border-t border-slate-50">
            <p className="text-[10px] font-bold text-slate-400 tracking-wide">
              © {new Date().getFullYear()} Scholiva
            </p>
          </div>
        </div>
      </aside>
    </>
  );
}
