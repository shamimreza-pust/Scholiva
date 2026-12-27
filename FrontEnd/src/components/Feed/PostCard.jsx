import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Bookmark,
  CheckCircle,
  Eye,
  Globe,
  Lock,
  MessageCircle,
  Repeat2,
  Send,
  ThumbsDown,
  ThumbsUp,
  Trash2,
  Users,
  Pencil,
  GraduationCap,
  UserRound,
  Flag,
} from "lucide-react";
import api from "../../utils/api";
import { useToast } from "../../context/ToastContext";
import {
  getFacebookVideoUrl,
  getYoutubeVideoUrl,
} from "../../utils/getVideoUrl";
import CommentCard from "./CommentCard";
import Modal from "../UI/Modal";
import ReportModal from "../UI/ReportModal";

export default function PostCard({
  post,
  user,
  onDelete,
  onInteract,
  onShare,
  onComment,
  onDeleteComment,
  onChanged,
}) {
  const { showToast } = useToast();
  const navigate = useNavigate();
  const [commentContent, setCommentContent] = useState("");
  const [isShared, setIsShared] = useState(false);
  const [bookmarked, setBookmarked] = useState(Boolean(post.bookmarked));
  const [editing, setEditing] = useState(false);
  const [editForm, setEditForm] = useState({ title: post.title, content: post.content });
  const [saving, setSaving] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);

  useEffect(() => setBookmarked(Boolean(post.bookmarked)), [post.bookmarked]);

  const isOwner = String(user?._id) === String(post.teacher?._id || post.teacher);
  const RoleIcon = post.teacher?.role === "teacher" ? GraduationCap : UserRound;
  const videoId = getYoutubeVideoUrl(post.content);
  const fbVideoUrl = getFacebookVideoUrl(post.content);
  const hashtags =
    post.hashtags?.length > 0
      ? post.hashtags
      : [...new Set((post.content.match(/#[\p{L}\p{N}_]{1,30}/gu) || []).map((t) => t.slice(1).toLowerCase()))];

  const handleShare = async () => {
    const url = `${window.location.origin}/post/${post._id}`;
    try {
      await navigator.clipboard.writeText(url);
      setIsShared(true);
      setTimeout(() => setIsShared(false), 2000);
    } catch {
      // Clipboard may be blocked; the repost still happens below.
    }
    if (onShare) await onShare(post._id);
  };

  const confirmDelete = () => {
    if (window.confirm("Delete this post? This cannot be undone.")) onDelete(post._id);
  };

  const confirmDeleteComment = (commentId) => {
    if (window.confirm("Delete this comment?")) onDeleteComment(post._id, commentId);
  };

  const toggleBookmark = async () => {
    try {
      const res = await api.put(`/posts/${post._id}/bookmark`);
      setBookmarked(res.data.bookmarked);
      showToast(res.data.bookmarked ? "Post saved" : "Removed from saved posts", "success");
    } catch {
      showToast("Could not update saved posts", "error");
    }
  };

  const saveEdit = async (event) => {
    event.preventDefault();
    setSaving(true);
    try {
      await api.put(`/posts/${post._id}`, editForm);
      setEditing(false);
      showToast("Post updated", "success");
      onChanged?.();
    } catch (err) {
      showToast(err.response?.data?.message || "Could not update post", "error");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="bg-white rounded-[24px] border border-slate-200/60 shadow-sm overflow-hidden group hover:shadow-md transition-shadow">
      {post.isShared && (
        <div className="bg-slate-50 px-6 py-2.5 border-b border-slate-100 flex items-center gap-2 text-slate-500">
          <Repeat2 className="w-3.5 h-3.5" />
          <p className="text-[11px] font-bold">
            {post.teacher?.name} shared a post
          </p>
        </div>
      )}
      <div className="p-6 relative">
        <div className="absolute top-6 right-6 flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
          <button
            onClick={toggleBookmark}
            className={`p-2 rounded-full hover:bg-indigo-50 transition-colors ${bookmarked ? "text-indigo-600" : "text-slate-300 hover:text-indigo-600"}`}
            title={bookmarked ? "Remove bookmark" : "Save post"}
            aria-label={bookmarked ? "Remove bookmark" : "Save post"}
          >
            <Bookmark className={`w-4 h-4 ${bookmarked ? "fill-indigo-600" : ""}`} />
          </button>
          {isOwner && (
            <>
              <button
                onClick={() => setEditing(true)}
                className="p-2 rounded-full text-slate-300 hover:text-indigo-600 hover:bg-indigo-50 transition-colors"
                title="Edit post"
                aria-label="Edit post"
              >
                <Pencil className="w-4 h-4" />
              </button>
              <button
                onClick={confirmDelete}
                className="p-2 rounded-full text-slate-300 hover:text-rose-500 hover:bg-rose-50 transition-colors"
                title="Delete post"
                aria-label="Delete post"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </>
          )}
          {!isOwner && (
            <button
              onClick={() => setReportOpen(true)}
              className="p-2 rounded-full text-slate-300 hover:text-amber-600 hover:bg-amber-50 transition-colors"
              title="Report post"
              aria-label="Report post"
            >
              <Flag className="w-4 h-4" />
            </button>
          )}
        </div>

        <div className="flex items-center gap-3 mb-5 pr-20">
          <div
            onClick={() => navigate(`/user/${post.teacher?._id || post.teacher}`)}
            className="relative cursor-pointer shrink-0"
          >
            <div className="w-12 h-12 rounded-full border border-slate-100 overflow-hidden bg-indigo-50 flex items-center justify-center text-indigo-600 font-bold text-lg">
              {post.teacher?.profilePicture ? (
                <img src={post.teacher.profilePicture} alt="" className="w-full h-full object-cover" />
              ) : (
                <RoleIcon className="w-5 h-5" />
              )}
            </div>
            <div className="absolute -bottom-1 -right-1 w-5 h-5 bg-white rounded-full flex items-center justify-center shadow-sm border border-slate-50">
              {post.visibility === "public" ? (
                <Globe className="w-3 h-3 text-emerald-500" />
              ) : post.visibility === "protected" ? (
                <Users className="w-3 h-3 text-indigo-500" />
              ) : (
                <Lock className="w-3 h-3 text-rose-500" />
              )}
            </div>
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <p
                onClick={() => navigate(`/user/${post.teacher?._id || post.teacher}`)}
                className="font-bold cursor-pointer text-slate-900 hover:text-indigo-600 transition-colors truncate"
              >
                {post.teacher?.name}
              </p>
              <span className="text-[10px] font-black text-indigo-600 bg-indigo-50 px-2 py-0.5 rounded-full uppercase tracking-tighter shrink-0">
                {post.teacher?.role === "teacher" ? "Faculty" : "Student"}
              </span>
              {post.edited && <span className="text-[10px] text-slate-400">(edited)</span>}
            </div>
            <div className="flex items-center gap-2 mt-0.5 text-[11px] font-medium text-slate-400">
              <span>
                {new Date(post.createdAt).toLocaleDateString(undefined, {
                  month: "short",
                  day: "numeric",
                  year: "numeric",
                })}
              </span>
              <span>•</span>
              <span className="capitalize">{post.visibility}</span>
              <span>•</span>
              <span className="flex items-center gap-1">
                <Eye className="w-3 h-3" /> {post.views || 0}
              </span>
              {post.classroomId && (
                <>
                  <span>•</span>
                  <span
                    className="cursor-pointer text-slate-500 hover:text-indigo-600 transition-colors font-bold"
                    onClick={() => navigate(`/classroom/${post.classroomId._id || post.classroomId}`)}
                  >
                    {post.classroomId.name || "Classroom"}
                  </span>
                </>
              )}
            </div>
          </div>
        </div>

        <h3
          onClick={() => navigate(`/post/${post._id}`)}
          className="text-xl font-bold text-slate-900 mb-2 leading-tight cursor-pointer hover:text-indigo-600 transition-colors"
        >
          {post.title}
        </h3>
        <p className="text-slate-600 leading-relaxed wrap-break-word mb-4 text-[15px]">
          {post.content}
        </p>

        {hashtags.length > 0 && (
          <div className="flex flex-wrap gap-2 mb-5">
            {hashtags.slice(0, 8).map((tag) => (
              <button
                key={tag}
                onClick={() => navigate(`/feed?hashtag=${encodeURIComponent(tag)}`)}
                className="text-[11px] font-black text-indigo-600 bg-indigo-50 px-2.5 py-1 rounded-lg hover:bg-indigo-100 transition-colors"
              >
                #{tag}
              </button>
            ))}
          </div>
        )}

        {post.media?.length > 0 && (
          <div className="mb-5 grid grid-cols-1 sm:grid-cols-2 gap-3">
            {post.media.map((url, index) => (
              <img
                key={index}
                src={url}
                alt="Post media"
                className="w-full rounded-2xl border border-slate-100 object-cover max-h-80"
                loading="lazy"
                onError={(event) => {
                  event.currentTarget.style.display = "none";
                }}
              />
            ))}
          </div>
        )}

        {videoId && (
          <div className="mb-6 rounded-2xl overflow-hidden aspect-video bg-slate-100 border border-slate-100 shadow-sm">
            <iframe
              width="100%"
              height="100%"
              src={`https://www.youtube.com/embed/${videoId}`}
              title="YouTube video player"
              frameBorder="0"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              allowFullScreen
            />
          </div>
        )}

        {fbVideoUrl && (
          <div className="mb-6 rounded-2xl overflow-hidden aspect-video bg-slate-100 border border-slate-100 shadow-sm">
            <iframe
              src={`https://www.facebook.com/plugins/video.php?href=${encodeURIComponent(fbVideoUrl)}&show_text=0&width=560`}
              width="100%"
              height="100%"
              style={{ border: "none", overflow: "hidden" }}
              scrolling="no"
              frameBorder="0"
              allowFullScreen
              allow="autoplay; clipboard-write; encrypted-media; picture-in-picture; web-share"
            />
          </div>
        )}

        <div className="flex items-center justify-between pt-4 border-t border-slate-100">
          <div className="flex items-center gap-1">
            <button
              onClick={() => onInteract(post._id, "like")}
              className={`flex items-center gap-2 px-3 py-2 rounded-xl font-bold text-xs transition-all ${
                post.likes?.some((id) => String(id) === String(user?._id))
                  ? "bg-indigo-50 text-indigo-600"
                  : "text-slate-500 hover:bg-slate-50"
              }`}
            >
              <ThumbsUp
                className={`w-4 h-4 ${
                  post.likes?.some((id) => String(id) === String(user?._id))
                    ? "fill-indigo-600"
                    : ""
                }`}
              />
              <span>{post.likes?.length || 0}</span>
            </button>
            <button
              onClick={() => onInteract(post._id, "dislike")}
              className={`flex items-center gap-2 px-3 py-2 rounded-xl font-bold text-xs transition-all ${
                post.dislikes?.some((id) => String(id) === String(user?._id))
                  ? "bg-rose-50 text-rose-600"
                  : "text-slate-500 hover:bg-slate-50"
              }`}
            >
              <ThumbsDown
                className={`w-4 h-4 ${
                  post.dislikes?.some((id) => String(id) === String(user?._id))
                    ? "fill-rose-600"
                    : ""
                }`}
              />
              <span>{post.dislikes?.length || 0}</span>
            </button>
          </div>

          <div className="flex items-center gap-1">
            <button
              onClick={() => navigate(`/post/${post._id}`)}
              className="flex items-center gap-2 px-3 py-2 rounded-xl font-bold text-xs text-slate-500 hover:bg-slate-50 transition-all"
            >
              <MessageCircle className="w-4 h-4" />
              <span>{post.comments?.length || 0}</span>
            </button>
            <button
              onClick={handleShare}
              className={`flex items-center gap-2 px-3 py-2 rounded-xl font-bold text-xs transition-all ${
                isShared ? "bg-emerald-50 text-emerald-600" : "text-slate-500 hover:bg-slate-50"
              }`}
            >
              {isShared ? <CheckCircle className="w-4 h-4" /> : <Repeat2 className="w-4 h-4" />}
              <span>{isShared ? "Copied" : post.shares?.length || 0}</span>
            </button>
            <button
              onClick={toggleBookmark}
              className={`px-3 py-2 rounded-xl font-bold text-xs transition-all ${
                bookmarked ? "bg-indigo-50 text-indigo-600" : "text-slate-500 hover:bg-slate-50"
              }`}
              title={bookmarked ? "Saved" : "Save"}
            >
              <Bookmark className={`w-4 h-4 ${bookmarked ? "fill-indigo-600" : ""}`} />
            </button>
          </div>
        </div>
      </div>

      <div className="bg-slate-50/40 px-6 py-6 border-t border-slate-100/60">
        <div className="space-y-4 mb-6">
          {post.comments?.slice(0, 3).map((comment) => (
            <CommentCard
              key={comment._id}
              comment={comment}
              post={post}
              user={user}
              confirmDeleteComment={confirmDeleteComment}
            />
          ))}
          {post.comments?.length > 3 && (
            <button
              onClick={() => navigate(`/post/${post._id}`)}
              className="text-[11px] font-bold text-indigo-600 hover:underline pl-12"
            >
              View {post.comments.length - 3} more comments
            </button>
          )}
        </div>

        <form
          onSubmit={(event) => {
            event.preventDefault();
            if (!commentContent.trim()) return;
            onComment(post._id, commentContent);
            setCommentContent("");
          }}
          className="flex items-center gap-2"
        >
          <input
            value={commentContent}
            onChange={(event) => setCommentContent(event.target.value)}
            placeholder="Write a comment..."
            className="flex-1 px-4 py-2.5 bg-white border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-indigo-500 text-sm"
          />
          <button
            type="submit"
            disabled={!commentContent.trim()}
            aria-label="Post comment"
            className="p-2.5 rounded-xl bg-indigo-600 text-white disabled:opacity-40 hover:bg-indigo-700 transition-colors"
          >
            <Send className="w-4 h-4" />
          </button>
        </form>
      </div>

      <ReportModal
        isOpen={reportOpen}
        onClose={() => setReportOpen(false)}
        targetType="post"
        targetId={post._id}
        targetLabel={post.title ? `the post "${post.title}"` : "this post"}
      />

      <Modal isOpen={editing} onClose={() => setEditing(false)} title="Edit post">
        <form onSubmit={saveEdit} className="space-y-4">
          <input
            value={editForm.title}
            onChange={(e) => setEditForm({ ...editForm, title: e.target.value })}
            className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-indigo-500 font-bold"
            placeholder="Post title"
          />
          <textarea
            value={editForm.content}
            onChange={(e) => setEditForm({ ...editForm, content: e.target.value })}
            rows="5"
            className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-indigo-500"
            placeholder="What's on your mind? Use #hashtags"
          />
          <button
            type="submit"
            disabled={saving}
            className="w-full py-3 rounded-xl bg-indigo-600 text-white font-black disabled:opacity-50"
          >
            {saving ? "Saving..." : "Save changes"}
          </button>
        </form>
      </Modal>
    </div>
  );
}
