import { useCallback, useEffect, useState } from "react";
import { useOutletContext } from "react-router-dom";
import { Bookmark } from "lucide-react";
import api from "../utils/api";
import PostCard from "../components/Feed/PostCard";
import PostSkeleton from "../components/Feed/PostSkeleton";

export default function Bookmarks() {
  const { user } = useOutletContext();
  const [posts, setPosts] = useState([]);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async (nextPage = 1, append = false) => {
    setLoading(true);
    try {
      const res = await api.get(`/posts/bookmarks?page=${nextPage}&limit=10`);
      setPosts((prev) => (append ? [...prev, ...res.data.posts] : res.data.posts));
      setHasMore(res.data.hasMore);
      setPage(nextPage);
    } catch {
      // handled by interceptor
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load(1);
  }, [load]);

  return (
    <div className="max-w-2xl mx-auto space-y-6 pb-16">
      <div>
        <h1 className="text-3xl font-black text-slate-900 tracking-tight">Saved posts</h1>
        <p className="text-slate-400 font-bold uppercase tracking-widest text-[10px] mt-1">
          Your bookmarked readings
        </p>
      </div>

      {loading ? (
        <div className="space-y-6">
          <PostSkeleton />
          <PostSkeleton />
        </div>
      ) : (
        <div className="space-y-6">
          {posts.map((post) => (
            <PostCard key={post._id} post={post} user={user} onChanged={() => load(1)} />
          ))}
          {posts.length === 0 && (
            <div className="py-20 text-center bg-white rounded-[32px] border-2 border-dashed border-slate-200">
              <Bookmark className="w-12 h-12 text-slate-200 mx-auto mb-4" />
              <p className="text-slate-400 font-bold">No saved posts yet</p>
              <p className="text-slate-300 text-sm mt-1">Bookmark posts to read them later.</p>
            </div>
          )}
          {hasMore && (
            <div className="text-center">
              <button
                onClick={() => load(page + 1, true)}
                className="px-6 py-2.5 rounded-xl bg-white border border-slate-200 text-slate-600 font-bold text-xs hover:bg-slate-50"
              >
                Load more
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
