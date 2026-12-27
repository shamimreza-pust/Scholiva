import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import { ArrowLeft, MessageSquare, Search, Send, Trash2 } from "lucide-react";
import api from "../utils/api";
import { timeAgo } from "../utils/time";
import { useToast } from "../context/ToastContext";
import { useSocial } from "../context/SocialContext";
import { getStoredUser } from "../utils/auth";
import Modal from "../components/UI/Modal";

export default function Messages() {
  const { conversationId } = useParams();
  const [searchParams] = useSearchParams();
  const inviteUserId = searchParams.get("user");
  const navigate = useNavigate();
  const { showToast } = useToast();
  const { bump } = useSocial();
  const [conversations, setConversations] = useState([]);
  const [messages, setMessages] = useState([]);
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [selectedUser, setSelectedUser] = useState(null);
  const [showNew, setShowNew] = useState(false);
  const [search, setSearch] = useState("");
  const [results, setResults] = useState([]);
  const bottomRef = useRef(null);

  const loadConversations = useCallback(async () => {
    try {
      const res = await api.get("/messages");
      setConversations(res.data);
    } catch {
      // handled by interceptor
    }
  }, []);

  useEffect(() => {
    loadConversations();
  }, [loadConversations]);

  useEffect(() => {
    if (!inviteUserId || conversationId) return;
    api
      .get(`/users/${inviteUserId}`)
      .then((res) => setSelectedUser(res.data))
      .catch(() => {});
  }, [inviteUserId, conversationId]);

  const loadMessages = useCallback(async () => {
    if (!conversationId) return;
    try {
      const res = await api.get(`/messages/${conversationId}/messages?limit=100`);
      setMessages(res.data.messages);
      // Read receipts are an explicit write (never a side effect of GET).
      const me = getStoredUser();
      const myId = String(me?.id || me?._id || "");
      const hasUnread = res.data.messages.some((m) => {
        const senderId = String(m.sender?._id || m.sender || "");
        return senderId !== myId && !(m.readBy || []).some((id) => String(id) === myId);
      });
      if (hasUnread) api.put(`/messages/${conversationId}/read`).catch(() => {});
    } catch {
      showToast("Could not load conversation", "error");
    }
  }, [conversationId, showToast]);

  useEffect(() => {
    setMessages([]);
    loadMessages();
    const timer = setInterval(loadMessages, 5000);
    return () => clearInterval(timer);
  }, [loadMessages]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length]);

  useEffect(() => {
    let active = true;
    const query = search.trim();
    if (query.length < 2) {
      setResults([]);
      return undefined;
    }
    const timer = setTimeout(async () => {
      try {
        const res = await api.get(`/users/search?query=${encodeURIComponent(query)}`);
        if (active) setResults(res.data);
      } catch {
        // ignore
      }
    }, 300);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [search]);

  const activeConversation = conversations.find((c) => c._id === conversationId);

  const send = async (event) => {
    event.preventDefault();
    const content = text.trim();
    if (!content || sending || (!conversationId && !selectedUser)) return;
    setSending(true);
    try {
      if (conversationId) {
        const message = await api.post(`/messages/${conversationId}/messages`, { content });
        setMessages((prev) => [...prev, message.data]);
      } else {
        const res = await api.post("/messages", {
          participantId: selectedUser._id,
          content,
        });
        setSelectedUser(null);
        await loadConversations();
        bump();
        navigate(`/messages/${res.data.conversation._id}`);
      }
      setText("");
      bump();
    } catch (err) {
      showToast(err.response?.data?.message || "Could not send message", "error");
    } finally {
      setSending(false);
    }
  };

  const removeConversation = async (id, event) => {
    event.stopPropagation();
    try {
      await api.delete(`/messages/${id}`);
      await loadConversations();
      bump();
      if (id === conversationId) navigate("/messages");
    } catch {
      showToast("Could not delete conversation", "error");
    }
  };

  const title = activeConversation?.other?.name || selectedUser?.name || "New message";

  return (
    <div className="max-w-6xl mx-auto pb-16" data-clarity-mask="true">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-3xl font-black text-slate-900 tracking-tight">Messages</h1>
          <p className="text-slate-400 font-bold uppercase tracking-widest text-[10px] mt-1">
            Connect with your academic circle
          </p>
        </div>
        <button
          onClick={() => setShowNew(true)}
          className="px-5 py-2.5 rounded-xl bg-indigo-600 text-white font-black text-xs shadow-lg shadow-indigo-100 hover:bg-indigo-700"
        >
          New message
        </button>
      </div>

      <div className="bg-white rounded-[28px] border border-slate-100 shadow-sm overflow-hidden grid md:grid-cols-[320px_1fr] min-h-[520px]">
        <div className={`border-r border-slate-100 ${conversationId || selectedUser ? "hidden md:block" : ""}`}>
          <div className="p-4 border-b border-slate-100 font-black text-slate-500 text-xs uppercase tracking-widest">
            Conversations ({conversations.length})
          </div>
          <div className="overflow-y-auto max-h-[600px]">
            {conversations.map((conv) => (
              <div
                key={conv._id}
                onClick={() => {
                  setSelectedUser(null);
                  navigate(`/messages/${conv._id}`);
                }}
                className={`flex items-center gap-3 px-4 py-3 cursor-pointer transition-colors hover:bg-slate-50 ${
                  conv._id === conversationId ? "bg-indigo-50/60" : ""
                }`}
              >
                <div className="w-11 h-11 rounded-full bg-indigo-50 text-indigo-600 font-black flex items-center justify-center overflow-hidden shrink-0">
                  {conv.other?.profilePicture ? (
                    <img src={conv.other.profilePicture} alt="" className="w-full h-full object-cover" />
                  ) : (
                    conv.other?.name?.[0] || "?"
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <p className="font-bold text-slate-900 text-sm truncate">{conv.other?.name}</p>
                    <span className="text-[10px] text-slate-400 shrink-0">
                      {timeAgo(conv.lastMessageAt)}
                    </span>
                  </div>
                  <p className="text-xs text-slate-400 truncate">{conv.lastMessage?.content || "No messages yet"}</p>
                </div>
                {conv.unread > 0 && (
                  <span className="w-5 h-5 rounded-full bg-indigo-600 text-white text-[10px] font-black flex items-center justify-center">
                    {conv.unread}
                  </span>
                )}
                <button
                  onClick={(event) => removeConversation(conv._id, event)}
                  className="p-1 text-slate-300 hover:text-rose-500"
                  title="Remove conversation from your inbox"
                  aria-label={`Remove conversation with ${conv.other?.name || "user"} from your inbox`}
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
            {conversations.length === 0 && (
              <div className="py-16 text-center px-6">
                <MessageSquare className="w-10 h-10 text-slate-200 mx-auto mb-3" />
                <p className="text-slate-400 text-sm font-semibold">No conversations yet</p>
              </div>
            )}
          </div>
        </div>

        <div className={`flex flex-col ${conversationId || selectedUser ? "" : "hidden md:flex"}`}>
          {(conversationId || selectedUser) ? (
            <>
              <div className="flex items-center gap-3 px-5 py-4 border-b border-slate-100">
                <button
                  onClick={() => {
                    setSelectedUser(null);
                    navigate("/messages");
                  }}
                  className="md:hidden p-2 rounded-lg hover:bg-slate-100 text-slate-500"
                >
                  <ArrowLeft className="w-4 h-4" />
                </button>
                <div className="w-9 h-9 rounded-full bg-indigo-50 text-indigo-600 font-black flex items-center justify-center overflow-hidden">
                  {selectedUser?.profilePicture ? (
                    <img src={selectedUser.profilePicture} alt="" className="w-full h-full object-cover" />
                  ) : (
                    title[0]
                  )}
                </div>
                <div>
                  <p className="font-black text-slate-900 text-sm">{title}</p>
                  <p className="text-[11px] text-slate-400 capitalize">
                    {selectedUser?.role || activeConversation?.other?.role}
                  </p>
                </div>
              </div>

              <div className="flex-1 overflow-y-auto p-5 space-y-3 bg-slate-50/40 max-h-[440px]">
                {messages.map((message) => {
                  const mine = String(message.sender?._id) === String(getStoredUser()?.id);
                  return (
                    <div key={message._id} className={`flex ${mine ? "justify-end" : "justify-start"}`}>
                      <div
                        className={`max-w-[75%] px-4 py-2.5 rounded-2xl text-sm font-medium shadow-sm ${
                          mine
                            ? "bg-indigo-600 text-white rounded-br-sm"
                            : "bg-white text-slate-700 border border-slate-100 rounded-bl-sm"
                        }`}
                      >
                        {message.content}
                        <p className={`text-[10px] mt-1 ${mine ? "text-indigo-200" : "text-slate-400"}`}>
                          {timeAgo(message.createdAt)}
                        </p>
                      </div>
                    </div>
                  );
                })}
                {messages.length === 0 && (
                  <div className="py-12 text-center text-slate-400 text-sm font-semibold">
                    Say hello to start the conversation 👋
                  </div>
                )}
                <div ref={bottomRef} />
              </div>

              <form onSubmit={send} className="p-4 border-t border-slate-100 flex gap-2">
                <input
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  placeholder="Write a message..."
                  className="flex-1 px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-indigo-500 text-sm"
                />
                <button
                  type="submit"
                  disabled={sending || !text.trim()}
                  className="px-5 rounded-xl bg-indigo-600 text-white font-black disabled:opacity-50 hover:bg-indigo-700"
                >
                  <Send className="w-4 h-4" />
                </button>
              </form>
            </>
          ) : (
            <div className="flex-1 flex flex-col items-center justify-center text-center p-10">
              <MessageSquare className="w-14 h-14 text-indigo-100 mb-4" />
              <p className="font-black text-slate-800">Select a conversation</p>
              <p className="text-slate-400 text-sm mt-1">Or start a new one with a classmate or teacher.</p>
            </div>
          )}
        </div>
      </div>

      <Modal isOpen={showNew} onClose={() => setShowNew(false)} title="New message">
        <div className="space-y-4">
          <div className="relative">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search people..."
              className="w-full pl-11 pr-4 py-3 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-indigo-500 text-sm"
            />
          </div>
          <div className="max-h-72 overflow-y-auto space-y-1">
            {results.map((person) => (
              <button
                key={person._id}
                onClick={() => {
                  setSelectedUser(person);
                  setShowNew(false);
                  setSearch("");
                  setResults([]);
                }}
                className="w-full flex items-center gap-3 p-3 rounded-xl hover:bg-slate-50 text-left"
              >
                <div className="w-10 h-10 rounded-full bg-indigo-50 text-indigo-600 font-black flex items-center justify-center overflow-hidden">
                  {person.profilePicture ? (
                    <img src={person.profilePicture} alt="" className="w-full h-full object-cover" />
                  ) : (
                    person.name[0]
                  )}
                </div>
                <div>
                  <p className="font-bold text-slate-900 text-sm">{person.name}</p>
                  <p className="text-[11px] text-slate-400 capitalize">{person.role}</p>
                </div>
              </button>
            ))}
            {search.length >= 2 && results.length === 0 && (
              <p className="py-6 text-center text-slate-400 text-sm">No people found</p>
            )}
          </div>
        </div>
      </Modal>
    </div>
  );
}
