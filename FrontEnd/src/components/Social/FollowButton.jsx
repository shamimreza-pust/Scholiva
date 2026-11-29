import { useEffect, useState } from "react";
import { Check, UserPlus } from "lucide-react";
import api from "../../utils/api";
import { useToast } from "../../context/ToastContext";

export default function FollowButton({
  userId,
  initialFollowing = false,
  onChange,
  className = "",
}) {
  const [following, setFollowing] = useState(initialFollowing);
  const [loading, setLoading] = useState(false);
  const { showToast } = useToast();

  useEffect(() => setFollowing(initialFollowing), [initialFollowing]);

  const toggle = async (event) => {
    event.preventDefault();
    event.stopPropagation();
    if (loading) return;
    setLoading(true);
    try {
      const res = await api.post(`/users/${userId}/follow`);
      setFollowing(res.data.following);
      onChange?.(res.data);
    } catch (err) {
      showToast(err.response?.data?.message || "Could not update follow", "error");
    } finally {
      setLoading(false);
    }
  };

  return (
    <button
      onClick={toggle}
      disabled={loading}
      className={`inline-flex items-center justify-center gap-1.5 rounded-xl font-black text-xs px-4 py-2 transition-all disabled:opacity-50 ${
        following
          ? "bg-slate-100 text-slate-600 hover:bg-slate-200"
          : "bg-indigo-600 text-white hover:bg-indigo-700 shadow-lg shadow-indigo-100"
      } ${className}`}
    >
      {following ? <Check className="w-3.5 h-3.5" /> : <UserPlus className="w-3.5 h-3.5" />}
      {following ? "Following" : "Follow"}
    </button>
  );
}
