import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Bell,
  Check,
  CheckCheck,
  Heart,
  MessageCircle,
  Repeat2,
  ThumbsDown,
  UserPlus,
  Users,
  GraduationCap,
  Trash2,
  Send,
  FileText,
} from "lucide-react";
import api from "../utils/api";
import { timeAgo } from "../utils/time";
import { useToast } from "../context/ToastContext";
import { useSocial } from "../context/SocialContext";

const icons = {
  follow: UserPlus,
  like: Heart,
  dislike: ThumbsDown,
  comment: MessageCircle,
  reply: MessageCircle,
  share: Repeat2,
  connection_request: UserPlus,
  connection_accepted: Users,
  join_request: GraduationCap,
  message: Send,
  post: FileText,
  grade: Check,
  system: Bell,
  mention: MessageCircle,
};

const colors = {
  follow: "bg-indigo-100 text-indigo-600",
  like: "bg-rose-100 text-rose-600",
  dislike: "bg-slate-100 text-slate-600",
  comment: "bg-emerald-100 text-emerald-600",
  share: "bg-amber-100 text-amber-600",
  message: "bg-blue-100 text-blue-600",
  post: "bg-violet-100 text-violet-600",
};

export default function Notifications() {
  const navigate = useNavigate();
  const { showToast } = useToast();
  const { bump } = useSocial();
  const [items, setItems] = useState([]);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState("all");

  const load = useCallback(
    async (nextPage = 1, append = false) => {
      setLoading(true);
      try {
        const query = new URLSearchParams({ page: String(nextPage), limit: "20" });
        if (filter === "unread") query.set("unread", "true");
        const res = await api.get(`/notifications?${query}`);
        setItems((prev) => (append ? [...prev, ...res.data.notifications] : res.data.notifications));
        setHasMore(res.data.hasMore);
        setPage(nextPage);
      } catch {
        showToast("Could not load notifications", "error");
      } finally {
        setLoading(false);
      }
    },
    [filter, showToast],
  );

  useEffect(() => {
    load(1);
  }, [load]);

  const open = async (item) => {
    if (!item.read) {
      try {
        await api.put(`/notifications/${item._id}/read`);
        setItems((prev) =>
          prev.map((n) => (n._id === item._id ? { ...n, read: true } : n)),
        );
        bump();
      } catch {
        // Still navigate even if marking read fails.
      }
    }
    if (item.url) navigate(item.url);
  };

  const markAll = async () => {
    try {
      await api.put("/notifications/read-all");
      setItems((prev) => prev.map((n) => ({ ...n, read: true })));
      bump();
      showToast("All notifications marked as read", "success");
    } catch {
      showToast("Could not update notifications", "error");
    }
  };

  const remove = async (id, event) => {
    event.stopPropagation();
    try {
      await api.delete(`/notifications/${id}`);
      setItems((prev) => prev.filter((n) => n._id !== id));
      bump();
    } catch {
      showToast("Could not remove notification", "error");
    }
  };

  return (
    <div className="max-w-3xl mx-auto space-y-6 pb-16">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-black text-slate-900 tracking-tight">Notifications</h1>
          <p className="text-slate-400 font-bold uppercase tracking-widest text-[10px] mt-1">
            Stay in the loop
          </p>
        </div>
        <button
          onClick={markAll}
          className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white border border-slate-200 text-slate-600 font-bold text-xs hover:text-indigo-600 hover:border-indigo-200 transition-colors"
        >
          <CheckCheck className="w-4 h-4" /> Mark all read
        </button>
      </div>

      <div className="flex gap-2">
        {["all", "unread"].map((value) => (
          <button
            key={value}
            onClick={() => setFilter(value)}
            className={`px-5 py-2 rounded-xl font-black text-xs capitalize transition-colors ${
              filter === value
                ? "bg-indigo-600 text-white shadow-lg shadow-indigo-100"
                : "bg-white text-slate-500 hover:bg-slate-100"
            }`}
          >
            {value}
          </button>
        ))}
      </div>

      <div className="bg-white rounded-[28px] border border-slate-100 shadow-sm overflow-hidden">
        {items.map((item) => {
          const Icon = icons[item.type] || Bell;
          return (
            <div
              key={item._id}
              onClick={() => open(item)}
              className={`flex items-start gap-4 px-5 py-4 border-b border-slate-50 cursor-pointer transition-colors hover:bg-indigo-50/30 ${
                item.read ? "" : "bg-indigo-50/40"
              }`}
            >
              <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${colors[item.type] || "bg-slate-100 text-slate-600"}`}>
                <Icon className="w-5 h-5" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-sm text-slate-700 leading-snug">
                  <span className="font-black">{item.actor?.name || "Someone"}</span>{" "}
                  {item.message}
                </p>
                <p className="text-[11px] text-slate-400 font-semibold mt-1">
                  {timeAgo(item.createdAt)}
                </p>
              </div>
              {!item.read && <span className="w-2 h-2 rounded-full bg-indigo-600 mt-2 shrink-0" />}
              <button
                onClick={(event) => remove(item._id, event)}
                className="p-1.5 text-slate-300 hover:text-rose-500 hover:bg-rose-50 rounded-lg transition-colors"
                title="Remove"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          );
        })}

        {!loading && items.length === 0 && (
          <div className="py-20 text-center">
            <Bell className="w-12 h-12 text-slate-200 mx-auto mb-4" />
            <p className="text-slate-400 font-bold">Nothing here yet</p>
          </div>
        )}

        {hasMore && (
          <div className="p-5 text-center">
            <button
              onClick={() => load(page + 1, true)}
              className="px-6 py-2.5 rounded-xl bg-slate-100 text-slate-600 font-bold text-xs hover:bg-slate-200"
            >
              Load more
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
