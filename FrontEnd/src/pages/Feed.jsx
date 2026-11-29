import { Image, PlusCircle, Send, Globe, Users, Lock, Hash, X } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { useOutletContext, useSearchParams } from "react-router-dom";
import PostCard from "../components/Feed/PostCard";
import PostSkeleton from "../components/Feed/PostSkeleton";
import Modal from "../components/UI/Modal";
import PeopleCard from "../components/Social/PeopleCard";
import { useToast } from "../context/ToastContext";
import api from "../utils/api";

const TABS = [
  { id: "all", label: "For you" },
  { id: "following", label: "Following" },
  { id: "bookmarks", label: "Saved" },
];

export default function Feed() {
  const { user } = useOutletContext();
  const { showToast } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();
  const view = ["all", "following", "bookmarks"].includes(searchParams.get("view"))
    ? searchParams.get("view")
    : "all";
  const hashtag = searchParams.get("hashtag") || "";

  const [posts, setPosts] = useState([]);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [classrooms, setClassrooms] = useState([]);
  const [suggestions, setSuggestions] = useState([]);
  const [trending, setTrending] = useState([]);
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [visibility, setVisibility] = useState("public");
  const [classroomId, setClassroomId] = useState("");
  const [mediaUrl, setMediaUrl] = useState("");
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [publishing, setPublishing] = useState(false);

  const fetchPosts = useCallback(
    async (nextPage = 1, append = false) => {
      if (nextPage === 1) setLoading(true);
      else setLoadingMore(true);
      try {
        const params = new URLSearchParams({ page: String(nextPage), limit: "10" });
        if (hashtag) params.set("hashtag", hashtag);
        if (view !== "bookmarks" && view !== "all") params.set("view", view);
        const endpoint = view === "bookmarks" ? "/posts/bookmarks" : "/posts";
        const res = await api.get(`${endpoint}?${params}`);
        setPosts((prev) => (append ? [...prev, ...res.data.posts] : res.data.posts));
        setHasMore(res.data.hasMore);
        setPage(nextPage);
      } catch {
        showToast("Could not load the feed", "error");
      } finally {
        setLoading(false);
        setLoadingMore(false);
      }
    },
    [view, hashtag, showToast],
  );

  useEffect(() => {
    fetchPosts(1);
  }, [fetchPosts]);

  const fetchSidebar = useCallback(async () => {
    try {
      const [people, topics] = await Promise.all([
        api.get("/users/suggestions"),
        api.get("/posts/trending"),
      ]);
      setSuggestions(people.data);
      setTrending(topics.data);
    } catch {
      // Non-essential data.
    }
  }, []);

  useEffect(() => {
    fetchSidebar();
    if (user?.role === "teacher") {
      api.get("/classrooms").then((res) => setClassrooms(res.data)).catch(() => {});
    }
  }, [fetchSidebar, user?.role]);

  const observer = useRef();
  const lastPostRef = useCallback(
    (node) => {
      if (loading || loadingMore || !hasMore) return;
      if (observer.current) observer.current.disconnect();
      observer.current = new IntersectionObserver((entries) => {
        if (entries[0].isIntersecting) fetchPosts(page + 1, true);
      });
      if (node) observer.current.observe(node);
    },
    [loading, loadingMore, hasMore, page, fetchPosts],
  );

  const switchView = (nextView) => {
    const params = new URLSearchParams();
    if (nextView !== "all") params.set("view", nextView);
    if (hashtag) params.set("hashtag", hashtag);
    setSearchParams(params);
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setPublishing(true);
    try {
      await api.post("/posts", {
        title,
        content,
        visibility,
        classroomId: visibility === "private" ? classroomId : null,
        media: mediaUrl.trim() ? [mediaUrl.trim()] : [],
      });
      setTitle("");
      setContent("");
      setMediaUrl("");
      setIsModalOpen(false);
      showToast("Post published", "success");
      fetchPosts(1);
      fetchSidebar();
    } catch (err) {
      showToast(err.response?.data?.message || "Failed to publish post", "error");
    } finally {
      setPublishing(false);
    }
  };

  const refresh = () => {
    fetchPosts(1);
    fetchSidebar();
  };

  const handleDelete = async (id) => {
    try {
      await api.delete(`/posts/${id}`);
      refresh();
      showToast("Post deleted", "success");
    } catch {
      showToast("Failed to delete post", "error");
    }
  };

  const handleInteract = async (id, type) => {
    try {
      await api.put(`/posts/${id}/interact`, { type });
      fetchPosts(1);
    } catch (err) {
      showToast(err.response?.data?.message || "Could not update post", "error");
    }
  };

  const handleShare = async (id) => {
    try {
      await api.put(`/posts/${id}/share`);
      refresh();
      showToast("Post shared", "success");
    } catch (err) {
      showToast(err.response?.data?.message || "Failed to share post", "error");
    }
  };

  const handleComment = async (postId, commentContent) => {
    try {
      await api.post(`/posts/${postId}/comment`, { content: commentContent });
      fetchPosts(1);
    } catch {
      showToast("Failed to comment", "error");
    }
  };

  const handleDeleteComment = async (postId, commentId) => {
    try {
      await api.delete(`/posts/${postId}/comment/${commentId}`);
      fetchPosts(1);
      showToast("Comment deleted", "success");
    } catch {
      showToast("Failed to delete comment", "error");
    }
  };

  return (
    <div className="max-w-5xl mx-auto grid lg:grid-cols-[1fr_300px] gap-8 pb-16">
      <div className="space-y-6 min-w-0">
        <div className="bg-white rounded-[28px] shadow-sm border border-slate-100 p-4 flex items-center gap-3">
          <div className="w-11 h-11 rounded-full bg-indigo-600 flex items-center justify-center text-white font-black overflow-hidden shrink-0">
            {user?.profilePicture ? (
              <img src={user.profilePicture} alt="" className="w-full h-full object-cover" />
            ) : (
              user?.name?.[0]
            )}
          </div>
          <button
            onClick={() => setIsModalOpen(true)}
            className="flex-1 text-left px-4 py-3 bg-slate-50 hover:bg-slate-100 rounded-2xl text-slate-400 font-semibold text-sm transition-colors"
          >
            Share an academic insight, {user?.name?.split(" ")[0]}...
          </button>
          <button
            onClick={() => setIsModalOpen(true)}
            className="p-3 rounded-2xl bg-indigo-50 text-indigo-600 hover:bg-indigo-100 transition-colors"
            title="Create post"
          >
            <PlusCircle className="w-5 h-5" />
          </button>
        </div>

        <div className="flex items-center justify-between gap-2 border-b border-slate-200">
          <div className="flex gap-1">
            {TABS.map((tab) => (
              <button
                key={tab.id}
                onClick={() => switchView(tab.id)}
                className={`px-4 py-3 font-black text-xs transition-colors border-b-2 ${
                  view === tab.id
                    ? "border-indigo-600 text-indigo-600"
                    : "border-transparent text-slate-400 hover:text-slate-600"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
          {hashtag && (
            <button
              onClick={() => {
                const params = new URLSearchParams();
                if (view !== "all") params.set("view", view);
                setSearchParams(params);
              }}
              className="flex items-center gap-1 px-3 py-1.5 mb-2 rounded-lg bg-indigo-50 text-indigo-600 font-bold text-xs"
            >
              #{hashtag} <X className="w-3 h-3" />
            </button>
          )}
        </div>

        {loading ? (
          <div className="space-y-6">
            <PostSkeleton />
            <PostSkeleton />
          </div>
        ) : (
          <div className="space-y-6">
            {posts.map((post, index) => (
              <div key={post._id} ref={posts.length === index + 1 ? lastPostRef : null}>
                <PostCard
                  post={post}
                  user={user}
                  onDelete={handleDelete}
                  onInteract={handleInteract}
                  onShare={handleShare}
                  onComment={handleComment}
                  onDeleteComment={handleDeleteComment}
                  onChanged={refresh}
                />
              </div>
            ))}
            {loadingMore && (
              <div className="py-6 flex justify-center">
                <div className="w-8 h-8 border-4 border-indigo-600/20 border-t-indigo-600 rounded-full animate-spin" />
              </div>
            )}
            {!hasMore && posts.length > 0 && (
              <p className="py-8 text-center text-slate-400 font-bold uppercase tracking-widest text-[10px]">
                You're all caught up
              </p>
            )}
            {posts.length === 0 && (
              <div className="py-16 text-center bg-white rounded-[32px] border-2 border-dashed border-slate-200">
                <p className="text-slate-400 font-bold">
                  {view === "following"
                    ? "Follow people to see their posts here."
                    : view === "bookmarks"
                      ? "Save posts to read them later."
                      : "No posts to show yet."}
                </p>
              </div>
            )}
          </div>
        )}
      </div>

      <aside className="hidden lg:block space-y-5">
        <div className="bg-white rounded-[24px] border border-slate-100 shadow-sm p-5">
          <h3 className="font-black text-slate-900 mb-3 flex items-center gap-2">
            <Users className="w-4 h-4 text-indigo-600" /> People to follow
          </h3>
          <div className="space-y-1">
            {suggestions.slice(0, 5).map((person) => (
              <PeopleCard key={person._id} person={person} />
            ))}
            {suggestions.length === 0 && (
              <p className="text-slate-400 text-xs">No suggestions right now.</p>
            )}
          </div>
        </div>

        <div className="bg-white rounded-[24px] border border-slate-100 shadow-sm p-5">
          <h3 className="font-black text-slate-900 mb-3 flex items-center gap-2">
            <Hash className="w-4 h-4 text-indigo-600" /> Trending topics
          </h3>
          <div className="space-y-2">
            {trending.slice(0, 6).map((topic) => (
              <button
                key={topic.tag}
                onClick={() => setSearchParams({ hashtag: topic.tag })}
                className="w-full flex items-center justify-between px-3 py-2 rounded-xl hover:bg-slate-50 transition-colors"
              >
                <span className="font-bold text-slate-700 text-sm">#{topic.tag}</span>
                <span className="text-[11px] text-slate-400 font-bold">{topic.count} posts</span>
              </button>
            ))}
            {trending.length === 0 && (
              <p className="text-slate-400 text-xs">Use #hashtags to start a topic.</p>
            )}
          </div>
        </div>
      </aside>

      <Modal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} title="Create a post">
        <form onSubmit={handleSubmit} className="space-y-4">
          <input
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Post title"
            className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-indigo-500 font-bold"
          />
          <textarea
            required
            rows="5"
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder="What's on your academic mind? Use #hashtags to reach more people."
            className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-indigo-500"
          />
          <div className="relative">
            <Image className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input
              value={mediaUrl}
              onChange={(e) => setMediaUrl(e.target.value)}
              placeholder="Optional image URL"
              className="w-full pl-11 pr-4 py-3 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-indigo-500 text-sm"
            />
          </div>
          <div className="flex gap-2">
            {[
              { id: "public", label: "Public", icon: Globe },
              { id: "protected", label: "Connections", icon: Users },
              ...(user?.role === "teacher" ? [{ id: "private", label: "Classroom", icon: Lock }] : []),
            ].map((option) => {
              const Icon = option.icon;
              return (
                <button
                  key={option.id}
                  type="button"
                  onClick={() => setVisibility(option.id)}
                  className={`flex items-center gap-1.5 px-3 py-2 rounded-xl font-bold text-xs border transition-colors ${
                    visibility === option.id
                      ? "border-indigo-600 bg-indigo-50 text-indigo-600"
                      : "border-slate-200 text-slate-500 hover:bg-slate-50"
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" /> {option.label}
                </button>
              );
            })}
          </div>
          {visibility === "private" && (
            <select
              required
              value={classroomId}
              onChange={(e) => setClassroomId(e.target.value)}
              className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-indigo-500 font-bold text-sm"
            >
              <option value="">Select a classroom</option>
              {classrooms.map((c) => (
                <option key={c._id} value={c._id}>
                  {c.name}
                </option>
              ))}
            </select>
          )}
          <button
            type="submit"
            disabled={publishing}
            className="w-full py-3.5 rounded-xl bg-indigo-600 text-white font-black flex items-center justify-center gap-2 hover:bg-indigo-700 disabled:opacity-50"
          >
            <Send className="w-4 h-4" /> {publishing ? "Publishing..." : "Publish"}
          </button>
        </form>
      </Modal>
    </div>
  );
}
