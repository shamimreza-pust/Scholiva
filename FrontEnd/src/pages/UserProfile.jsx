import { useCallback, useEffect, useState } from "react";
import { useNavigate, useOutletContext, useParams } from "react-router-dom";
import {
  ArrowLeft,
  BookOpen,
  GraduationCap,
  Mail,
  MapPin,
  Users,
  UserPlus,
  MessageSquare,
  Settings,
  AtSign,
  Briefcase,
  Code2,
  FileText,
  Sparkles,
  Ban,
  Flag,
} from "lucide-react";
import QuizCard from "../components/Quiz/QuizCard";
import PostCard from "../components/Feed/PostCard";
import PeopleCard from "../components/Social/PeopleCard";
import FollowButton from "../components/Social/FollowButton";
import ReportModal from "../components/UI/ReportModal";
import api from "../utils/api";
import { useToast } from "../context/ToastContext";
import { safeHttpUrl } from "../utils/safeUrl";

export default function UserProfile() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { showToast } = useToast();
  const { user: currentUser } = useOutletContext();
  const [profileUser, setProfileUser] = useState(null);
  const [quizzes, setQuizzes] = useState([]);
  const [posts, setPosts] = useState([]);
  const [followers, setFollowers] = useState([]);
  const [following, setFollowing] = useState([]);
  const [tab, setTab] = useState("posts");
  const [loading, setLoading] = useState(true);
  const [reportOpen, setReportOpen] = useState(false);
  const isOwn = String(currentUser?._id) === String(id) || String(currentUser?.id) === String(id);

  const loadProfile = useCallback(async () => {
    try {
      const res = await api.get(`/users/${id}`);
      setProfileUser(res.data);
      const quizRes = await api.get(`/users/${id}/posts`);
      setPosts(quizRes.data.posts);
    } catch {
      showToast("Failed to load profile", "error");
      navigate("/dashboard");
    } finally {
      setLoading(false);
    }
  }, [id, showToast, navigate]);

  useEffect(() => {
    loadProfile();
  }, [loadProfile]);

  useEffect(() => {
    if (tab === "followers" && profileUser) {
      api.get(`/users/${id}/followers`).then((res) => setFollowers(res.data)).catch(() => {});
    }
    if (tab === "following" && profileUser) {
      api.get(`/users/${id}/following`).then((res) => setFollowing(res.data)).catch(() => {});
    }
    if (tab === "quizzes" && profileUser?.role === "teacher") {
      api.get("/quizzes")
        .then((res) => setQuizzes(res.data.filter((q) => q.teacher?._id === id)))
        .catch(() => {});
    }
  }, [tab, id, profileUser]);

  const handleConnect = async () => {
    try {
      await api.post(`/users/connect/${id}`);
      showToast("Connection request sent!", "success");
    } catch (err) {
      showToast(err.response?.data?.message || "Connection request failed", "error");
    }
  };

  const handleToggleBlock = async () => {
    try {
      const res = await api.post(`/users/${id}/block`);
      showToast(res.data.blocked ? "User blocked" : "User unblocked", "success");
      await loadProfile();
    } catch (err) {
      showToast(err.response?.data?.message || "Could not update block status", "error");
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center font-black text-indigo-600 animate-pulse py-20">
        Loading Profile...
      </div>
    );
  }

  if (!profileUser) return null;

  const isTeacher = profileUser.role === "teacher";
  const isConnected = Boolean(profileUser.isConnected);
  const pending = Boolean(profileUser.hasPendingConnection) && !isOwn;
  const isBlocked = Boolean(profileUser.isBlocked);
  const twitterUrl = safeHttpUrl(profileUser.socialLinks?.twitter);
  const linkedinUrl = safeHttpUrl(profileUser.socialLinks?.linkedin);
  const githubUrl = safeHttpUrl(profileUser.socialLinks?.github);

  const tabs = [
    { id: "posts", label: "Posts", count: profileUser.postsCount },
    { id: "followers", label: "Followers", count: profileUser.followersCount },
    { id: "following", label: "Following", count: profileUser.followingCount },
    ...(isTeacher ? [{ id: "quizzes", label: "Quizzes", count: null }] : []),
  ];

  return (
    <div className="animate-in fade-in slide-in-from-bottom-4 duration-500 max-w-4xl mx-auto pb-16">
      <button
        onClick={() => navigate(-1)}
        className="flex items-center gap-2 text-slate-500 hover:text-indigo-600 font-bold mb-6 transition-colors group"
      >
        <ArrowLeft className="w-5 h-5 group-hover:-translate-x-1 transition-transform" /> Back
      </button>

      <div className="bg-white rounded-[24px] md:rounded-[32px] shadow-sm border border-slate-100 overflow-hidden mb-6">
        <div className="h-32 md:h-44 bg-gradient-to-br from-indigo-600 via-indigo-500 to-violet-500 relative">
          {profileUser.coverPicture && (
            <img src={profileUser.coverPicture} alt="" className="w-full h-full object-cover" />
          )}
        </div>
        <div className="px-6 md:px-10 pb-8">
          <div className="flex flex-col md:flex-row gap-5 -mt-12 md:-mt-14">
            <div
              className={`w-24 h-24 md:w-28 md:h-28 rounded-3xl flex items-center justify-center overflow-hidden shadow-xl border-4 border-white shrink-0 ${
                isTeacher ? "bg-indigo-50 text-indigo-600" : "bg-emerald-50 text-emerald-600"
              }`}
            >
              {profileUser.profilePicture ? (
                <img src={profileUser.profilePicture} alt="Profile" className="w-full h-full object-cover" />
              ) : isTeacher ? (
                <BookOpen className="w-12 h-12" />
              ) : (
                <GraduationCap className="w-12 h-12" />
              )}
            </div>

            <div className="flex-1 pt-14 md:pt-16">
              <div className="flex flex-wrap items-center gap-3">
                <h1 className="text-2xl md:text-3xl font-black text-slate-900 tracking-tight">
                  {profileUser.name}
                </h1>
                <span
                  className={`px-3 py-1 rounded-lg text-[10px] font-black uppercase tracking-widest ${
                    isTeacher ? "bg-indigo-100 text-indigo-600" : "bg-emerald-100 text-emerald-600"
                  }`}
                >
                  {isTeacher ? "Faculty" : "Student"}
                </span>
              </div>

              <div className="flex flex-wrap gap-4 text-slate-400 font-bold text-xs mt-2">
                {profileUser.email && (
                  <span className="flex items-center gap-1.5"><Mail className="w-3.5 h-3.5" /> {profileUser.email}</span>
                )}
                {profileUser.location && (
                  <span className="flex items-center gap-1.5"><MapPin className="w-3.5 h-3.5" /> {profileUser.location}</span>
                )}
              </div>

              <div className="flex flex-wrap gap-5 mt-4 text-sm">
                <span><b className="text-slate-900">{profileUser.postsCount || 0}</b> <span className="text-slate-400 font-semibold">posts</span></span>
                <span><b className="text-slate-900">{profileUser.followersCount || 0}</b> <span className="text-slate-400 font-semibold">followers</span></span>
                <span><b className="text-slate-900">{profileUser.followingCount || 0}</b> <span className="text-slate-400 font-semibold">following</span></span>
                <span><b className="text-slate-900">{profileUser.connectionsCount || 0}</b> <span className="text-slate-400 font-semibold">connections</span></span>
              </div>

              <p className="text-slate-600 font-medium mt-4 leading-relaxed">
                {profileUser.bio || "No bio yet."}
              </p>

              <div className="flex flex-wrap gap-2 mt-5">
                {!isOwn && isBlocked && (
                  <span className="text-xs text-rose-500 font-bold self-center">You have blocked this user</span>
                )}
                {!isOwn && !isBlocked && (
                  <FollowButton
                    userId={profileUser._id}
                    initialFollowing={Boolean(profileUser.isFollowing)}
                    onChange={() => loadProfile()}
                  />
                )}
                {!isOwn && !isBlocked && (
                  <button
                    onClick={() => navigate(`/messages?user=${profileUser._id}`)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white border border-slate-200 text-slate-600 font-black text-xs hover:border-indigo-200 hover:text-indigo-600"
                  >
                    <MessageSquare className="w-3.5 h-3.5" /> Message
                  </button>
                )}
                {isTeacher && currentUser?.role === "student" && !isOwn && !isBlocked && (
                  <button
                    onClick={handleConnect}
                    disabled={isConnected}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-50 text-emerald-700 font-black text-xs disabled:opacity-60"
                  >
                    <UserPlus className="w-3.5 h-3.5" />
                    {isConnected ? "Connected" : "Connect"}
                  </button>
                )}
                {!isOwn && (
                  <button
                    onClick={handleToggleBlock}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white border border-slate-200 text-slate-500 font-black text-xs hover:border-rose-200 hover:text-rose-600"
                  >
                    <Ban className="w-3.5 h-3.5" /> {isBlocked ? "Unblock" : "Block"}
                  </button>
                )}
                {!isOwn && !isBlocked && (
                  <button
                    onClick={() => setReportOpen(true)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white border border-slate-200 text-slate-500 font-black text-xs hover:border-amber-200 hover:text-amber-600"
                  >
                    <Flag className="w-3.5 h-3.5" /> Report
                  </button>
                )}
                {isOwn && (
                  <button
                    onClick={() => navigate("/settings")}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-900 text-white font-black text-xs"
                  >
                    <Settings className="w-3.5 h-3.5" /> Edit profile
                  </button>
                )}
                {pending && isTeacher && (
                  <span className="text-xs text-slate-400 font-bold self-center">Request pending</span>
                )}
              </div>
            </div>
          </div>

          {(profileUser.education || twitterUrl || linkedinUrl || githubUrl) && (
            <div className="mt-6 pt-6 border-t border-slate-100 flex flex-wrap gap-4 items-center">
              {profileUser.education && (
                <span className="flex items-center gap-2 text-sm text-slate-600 font-semibold">
                  <GraduationCap className="w-4 h-4 text-indigo-500" /> {profileUser.education}
                </span>
              )}
              <div className="flex gap-2 ml-auto">
                {twitterUrl && (
                  <a href={twitterUrl} aria-label={`${profileUser.name} on X (Twitter)`} target="_blank" rel="noopener noreferrer" className="p-2 rounded-lg bg-slate-50 text-slate-500 hover:text-sky-600"><AtSign className="w-4 h-4" /></a>
                )}
                {linkedinUrl && (
                  <a href={linkedinUrl} aria-label={`${profileUser.name} on LinkedIn`} target="_blank" rel="noopener noreferrer" className="p-2 rounded-lg bg-slate-50 text-slate-500 hover:text-blue-600"><Briefcase className="w-4 h-4" /></a>
                )}
                {githubUrl && (
                  <a href={githubUrl} aria-label={`${profileUser.name} on GitHub`} target="_blank" rel="noopener noreferrer" className="p-2 rounded-lg bg-slate-50 text-slate-500 hover:text-slate-900"><Code2 className="w-4 h-4" /></a>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      <div className="flex gap-1 border-b border-slate-200 mb-6 overflow-x-auto">
        {tabs.map((item) => (
          <button
            key={item.id}
            onClick={() => setTab(item.id)}
            className={`px-4 py-3 font-black text-xs whitespace-nowrap border-b-2 transition-colors ${
              tab === item.id
                ? "border-indigo-600 text-indigo-600"
                : "border-transparent text-slate-400 hover:text-slate-600"
            }`}
          >
            {item.label}
            {item.count !== null && <span className="ml-1 text-slate-300">({item.count || 0})</span>}
          </button>
        ))}
      </div>

      {tab === "posts" && (
        <div className="space-y-6">
          {posts.map((post) => (
            <PostCard key={post._id} post={post} user={currentUser} onChanged={loadProfile} />
          ))}
          {posts.length === 0 && (
            <div className="py-16 text-center bg-white rounded-[28px] border-2 border-dashed border-slate-200">
              <FileText className="w-10 h-10 text-slate-200 mx-auto mb-3" />
              <p className="text-slate-400 font-bold">No posts yet</p>
            </div>
          )}
        </div>
      )}

      {(tab === "followers" || tab === "following") && (
        <div className="bg-white rounded-[28px] border border-slate-100 shadow-sm p-4">
          {(tab === "followers" ? followers : following).map((person) => (
            <PeopleCard key={person._id} person={person} showFollow={!isOwn} />
          ))}
          {(tab === "followers" ? followers : following).length === 0 && (
            <div className="py-14 text-center">
              <Users className="w-10 h-10 text-slate-200 mx-auto mb-3" />
              <p className="text-slate-400 font-bold">Nobody here yet</p>
            </div>
          )}
        </div>
      )}

      {tab === "quizzes" && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {quizzes.map((quiz) => (
            <QuizCard key={quiz._id} quiz={quiz} navigate={navigate} role={currentUser?.role} />
          ))}
          {quizzes.length === 0 && (
            <div className="col-span-full py-16 text-center bg-white rounded-[28px] border-2 border-dashed border-slate-200">
              <Sparkles className="w-10 h-10 text-slate-200 mx-auto mb-3" />
              <p className="text-slate-400 font-bold">No published quizzes yet</p>
            </div>
          )}
        </div>
      )}

      <ReportModal
        isOpen={reportOpen}
        onClose={() => setReportOpen(false)}
        targetType="user"
        targetId={profileUser._id}
        targetLabel={profileUser.name}
      />
    </div>
  );
}
