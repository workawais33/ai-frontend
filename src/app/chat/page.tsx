  "use client";

  import { useState, useEffect, useRef, useMemo } from "react";
  import ReactMarkdown from "react-markdown";
  import remarkGfm from "remark-gfm";
  import { useRouter } from "next/navigation";
  import { toast } from "sonner";

  import { Button } from "@/components/ui/button";
  import { Input } from "@/components/ui/input";

  import {
    Menu,
    Copy,
    Send,
    Trash2,
    Square,
    RotateCcw,
    LogOut,
    Edit2,
    Check,
    X,
  } from "lucide-react";

  type Message = {
    id?: number;
    role: "user" | "bot";
    text: string;
    createdAt?: string;
  };

  type Conversation = {
    id: number;
    title: string;
    messages: Message[];
    userId?: number;
    guestId?: string;
    createdAt?: string;
    updatedAt?: string;
  };

  // Generate or get guest ID from localStorage
  const getGuestId = () => {
    if (typeof window === "undefined") return "";

    let guestId = localStorage.getItem("guestId");

    if (!guestId) {
      guestId = crypto.randomUUID();
      localStorage.setItem("guestId", guestId);
    }

    return guestId;
  };

  export default function Home() {
    const router = useRouter();

    const [message, setMessage] = useState("");
    const [conversations, setConversations] = useState<Conversation[]>([]);
    const [activeChatId, setActiveChatId] = useState<number | null>(null);
    const [loading, setLoading] = useState(false);
    const [sidebarOpen, setSidebarOpen] = useState(true);
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    setIsLoggedIn(!!localStorage.getItem("token"));
  }, []);

    const [editingId, setEditingId] = useState<number | null>(null);
    const [editingTitle, setEditingTitle] = useState("");

    const abortRef = useRef<AbortController | null>(null);
    const bottomRef = useRef<HTMLDivElement>(null);

    const activeConversation = useMemo(
      () => conversations.find((c) => c.id === activeChatId) || null,
      [conversations, activeChatId]
    );

    // ================= AUTH =================
    // isLoggedIn initialized from localStorage on mount

    // ================= LOAD CONVERSATIONS =================
    useEffect(() => {
      const loadConversations = async () => {
        try {
          const API = process.env.NEXT_PUBLIC_API_URL;
          const token = localStorage.getItem("token");
          const guestId = !token ? getGuestId() : undefined;

          const headers: Record<string, string> = {};
          if (token) {
            headers["Authorization"] = `Bearer ${token}`;
          } else if (guestId) {
            headers["x-guest-id"] = guestId;
          }

          const res = await fetch(`${API}/chat/conversations`, {
            headers,
          });

          const data = await res.json();
          const safe = Array.isArray(data) ? data : data?.data ?? [];

          setConversations(safe);
          if (safe.length > 0) {
            setActiveChatId(safe[0].id);
          } else {
            const chat: Conversation = {
    id: -1,
    title: "New Chat",
    messages: [],
  };
            setConversations([chat]);
            setActiveChatId(chat.id);
          }
        } catch (e) {
          console.error("Failed to load conversations:", e);
        }
      };

      loadConversations();
    }, [isLoggedIn]);

    // ================= SCROLL =================
    useEffect(() => {
      bottomRef.current?.scrollIntoView({ behavior: "smooth" });
    }, [conversations, activeChatId]);

    // ================= CREATE CHAT =================
    const createChat = () => {
      const chat: Conversation = {
        id: crypto.randomUUID() as any, 
        title: "New Chat",
        messages: [],
      };

      setConversations((p) => [chat, ...p]);
      setActiveChatId(chat.id);
    };

    // ================= DELETE CHAT =================
    const deleteChat = async (id: number) => {
      try {
        const API = process.env.NEXT_PUBLIC_API_URL;
        const token = localStorage.getItem("token");
        const guestId = !token ? getGuestId() : undefined;

        const headers: Record<string, string> = {};
        if (token) {
          headers["Authorization"] = `Bearer ${token}`;
        } else if (guestId) {
          headers["x-guest-id"] = guestId;
        }

        await fetch(`${API}/chat/conversations/${id}`, {
          method: "DELETE",
          headers,
        });

        setConversations((p) => {
          const updated = p.filter((c) => c.id !== id);
          if (activeChatId === id) setActiveChatId(updated[0]?.id ?? null);
          return updated;
        });

        toast.success("Conversation deleted");
      } catch (e) {
        console.error("Failed to delete conversation:", e);
        toast.error("Failed to delete conversation");
      }
    };

    // ================= UPDATE TITLE =================
    const updateTitle = async (id: number, newTitle: string) => {
      if (!newTitle.trim()) return;

      try {
        const API = process.env.NEXT_PUBLIC_API_URL;
        const token = localStorage.getItem("token");
        const guestId = !token ? getGuestId() : undefined;

        const headers: Record<string, string> = {
          "Content-Type": "application/json",
        };
        if (token) {
          headers["Authorization"] = `Bearer ${token}`;
        } else if (guestId) {
          headers["x-guest-id"] = guestId;
        }

        await fetch(`${API}/chat/conversations/${id}`, {
          method: "PUT",
          headers,
          body: JSON.stringify({ title: newTitle }),
        });

        setConversations((p) =>
          p.map((c) => (c.id === id ? { ...c, title: newTitle } : c))
        );

        setEditingId(null);
        setEditingTitle("");
        toast.success("Title updated");
      } catch (e) {
        console.error("Failed to update title:", e);
        toast.error("Failed to update title");
      }
    };

    // ================= COPY =================
    const copyText = (text: string) => {
      navigator.clipboard.writeText(text);
      toast.success("Copied");
    };

    // ================= REGENERATE =================
    const regenerate = () => {
      const chat = activeConversation;
      if (!chat) return;

      const lastUser = [...chat.messages]
        .reverse()
        .find((m) => m.role === "user");

      if (!lastUser) return;

      setConversations((p) =>
        p.map((c) =>
          c.id === chat.id
            ? { ...c, messages: c.messages.slice(0, -1) }
            : c
        )
      );

      setTimeout(() => sendMessage(lastUser.text), 0);
    };

    // ================= DELETE USER MSG =================
    const deleteMessage = (i: number) => {
      setConversations((p) =>
        p.map((c) =>
          c.id === activeChatId
            ? {
                ...c,
                messages: c.messages.filter((_, idx) => idx !== i),
              }
            : c
        )
      );
    };

    // ================= SEND MESSAGE =================
    const sendMessage = async (custom?: string) => {
      const text = (custom ?? message).trim();
      if (!text || loading || !activeChatId) return;

      const token = localStorage.getItem("token");
      const guestId = !token ? getGuestId() : undefined;

      setMessage("");
      setLoading(true);

      setConversations((p) =>
        p.map((c) =>
          c.id === activeChatId
            ? {
                ...c,
                messages: [
                  ...c.messages,
                  { role: "user", text },
                  { role: "bot", text: "" },
                ],
              }
            : c
        )
      );

      try {
        abortRef.current = new AbortController();

        const API = process.env.NEXT_PUBLIC_API_URL;

        const headers: Record<string, string> = {
          "Content-Type": "application/json",
        };
        if (token) {
          headers["Authorization"] = `Bearer ${token}`;
        } else if (guestId) {
          headers["x-guest-id"] = guestId;
        }

        const res = await fetch(`${API}/chat/send`, {
          method: "POST",
          headers,
          body: JSON.stringify({
            message: text,
            conversationId: activeChatId,
            guestId: guestId,
          }),
          signal: abortRef.current.signal,
        });
        if (res.status === 403) {
    const data = await res.json();

    toast.error(data.message);

    setLoading(false);

    router.push("/auth");

    return;
  }

        if (!res.ok || !res.body) {
          throw new Error("Failed to send message");
        }

        const reader = res.body.getReader();
        const decoder = new TextDecoder();

        let ai = "";

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;

          ai += decoder.decode(value, { stream: true });

          setConversations((p) =>
            p.map((c) => {
              if (c.id !== activeChatId) return c;

              const msgs = [...c.messages];
              msgs[msgs.length - 1] = { role: "bot", text: ai };

              return { ...c, messages: msgs };
            })
          );
        }
      } catch (e: unknown) {
        if (e instanceof Error && e.name !== "AbortError") {
          console.error("Failed to send message:", e);
          toast.error("Failed to send message");
        }
      } finally {
        setLoading(false);
      }
    };

    const authButtons = !isLoggedIn ? (
      <div className="flex gap-2">
        <Button onClick={() => router.push("/auth?mode=login")}>Login</Button>
        <Button onClick={() => router.push("/auth?mode=signup")}>Sign Up</Button>
      </div>
    ) : (
      <Button
        variant="destructive"
        onClick={() => {
          localStorage.removeItem("token");
          setIsLoggedIn(false);
          router.push("/auth");
        }}
      >
        <LogOut size={16} />
      </Button>
    );
  if (!mounted) {
    return (
      <div className="h-screen bg-[#070A12]" />
    );
  }
    return (
      <div className="h-screen flex bg-gradient-to-br from-[#070A12] via-[#0B1220] to-[#0A0F1C] text-white">

        {/* SIDEBAR */}
        <div
          className={`fixed md:relative z-50 h-full transition-all duration-300
          ${sidebarOpen ? "w-72" : "w-0 overflow-hidden"} 
          bg-black/30 backdrop-blur-xl border-r border-white/10`}
        >
          <div className="p-2">
            <Button onClick={() => setSidebarOpen(false)}>
              <Menu />
            </Button>

            <Button onClick={createChat} className="w-full mt-2">
              + New Chat
            </Button>

            <div className="mt-4 space-y-1 max-h-[calc(100vh-150px)] overflow-y-auto">
              {conversations.map((c) => (
                <div
                  key={c.id}
                  className={`flex items-center justify-between p-2 rounded hover:bg-white/10 group ${
                    activeChatId === c.id ? "bg-blue-600/20" : ""
                  }`}
                >
                  {editingId === c.id ? (
                    <div className="flex-1 flex gap-1">
                      <Input
                        autoFocus
                        value={editingTitle}
                        onChange={(e) => setEditingTitle(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") updateTitle(c.id, editingTitle);
                          if (e.key === "Escape") setEditingId(null);
                        }}
                        className="h-6 text-xs bg-white/10"
                      />
                      <button
                        onClick={() => updateTitle(c.id, editingTitle)}
                        className="p-1"
                      >
                        <Check size={14} className="text-green-400" />
                      </button>
                      <button
                        onClick={() => setEditingId(null)}
                        className="p-1"
                      >
                        <X size={14} className="text-red-400" />
                      </button>
                    </div>
                  ) : (
                    <>
                      <button
                        onClick={() => setActiveChatId(c.id)}
                        className="flex-1 text-left truncate text-sm"
                      >
                        {c.title}
                      </button>

                      <div className="flex gap-1 opacity-0 group-hover:opacity-100">
                        <button
                          onClick={() => {
                            setEditingId(c.id);
                            setEditingTitle(c.title);
                          }}
                          className="p-1"
                        >
                          <Edit2 size={14} />
                        </button>

                        <button
                          onClick={() => deleteChat(c.id)}
                          className="p-1"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* FLOATING SIDEBAR BUTTON (FIXED) */}
        {!sidebarOpen && (
          <Button
            className="absolute top-4 left-4 z-50"
            onClick={() => setSidebarOpen(true)}
          >
            <Menu />
          </Button>
        )}

        {/* MAIN */}
        <div className="flex-1 flex flex-col">

          {/* TOP BAR */}
          <div className="flex justify-between items-center p-3 border-b border-white/10">
            <h1 className="text-lg font-semibold text-blue-200">
              AI Assistant
            </h1>

            {authButtons}
          </div>

          {/* CHAT */}
          <div className="flex-1 overflow-y-auto p-4">

            {activeConversation?.messages.map((m, i) => (
              <div
                key={i}
                className={`flex my-3 ${
                  m.role === "user" ? "justify-end" : "justify-start"
                }`}
              >
                <div className={`p-3 rounded-xl max-w-[75%]
                  ${m.role === "user"
                    ? "bg-blue-600/20 border border-blue-400/20"
                    : "bg-white/5 border border-white/10"
                  }`}
                >

                  <ReactMarkdown remarkPlugins={[remarkGfm]}>
                    {m.text}
                  </ReactMarkdown>

                  {m.role === "user" && (
                    <Trash2
                      size={14}
                      className="mt-2 cursor-pointer"
                      onClick={() => deleteMessage(i)}
                    />
                  )}

                  {m.role === "bot" && m.text && (
                    <div className="flex gap-2 mt-2">
                      <Copy
                        size={14}
                        onClick={() => copyText(m.text)}
                        className="cursor-pointer"
                      />
                      <RotateCcw
                        size={14}
                        onClick={regenerate}
                        className="cursor-pointer"
                      />
                    </div>
                  )}
                </div>
              </div>
            ))}

            <div ref={bottomRef} />
          </div>

          {/* INPUT */}
          <div className="p-3 border-t border-white/10 flex gap-2">
            <Input
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && sendMessage()}
              className="bg-white/5 border-white/10"
              placeholder="Type your message..."
            />

            <Button onClick={() => sendMessage()} disabled={loading}>
              <Send />
            </Button>

            {loading && (
              <Button onClick={() => abortRef.current?.abort()}>
                <Square />
              </Button>
            )}
          </div>
        </div>
      </div>
    );
  }