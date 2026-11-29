import { useCallback, useEffect, useState } from "react";
import { useNavigate, useOutletContext, useParams } from "react-router-dom";
import { ChevronLeft } from "lucide-react";
import api from "../utils/api";
import PostCard from "../components/Feed/PostCard";
import PostSkeleton from "../components/Feed/PostSkeleton";

export default function PostDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useOutletContext();
  const [post, setPost] = useState(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    try {
      const res = await api.get(`/posts/${id}`);
      setPost(res.data);
    } catch {
      navigate("/feed");
    } finally {
      setLoading(false);
    }
  }, [id, navigate]);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <div className="max-w-2xl mx-auto space-y-6 pb-16">
      <button
        onClick={() => navigate(-1)}
        className="flex items-center gap-2 text-slate-500 hover:text-indigo-600 font-bold text-sm"
      >
        <ChevronLeft className="w-4 h-4" /> Back
      </button>
      {loading ? (
        <PostSkeleton />
      ) : (
        post && <PostCard post={post} user={user} onChanged={load} />
      )}
    </div>
  );
}
