"use client";

import { useState, useEffect, useRef } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { toast } from "sonner";
import { useRouter } from "next/navigation";
import {
  Menu,
  Copy,
  Send,
  Pencil,
  Trash2,
  Square,
  RotateCcw,
  LogOut,
} from "lucide-react";

type Message = {
  role: "user" | "bot";
  text: string;
};

type Conversation = {
  id: number;
  title: string;
  messages: Message[];
};

function TypingDots() {
  return (
    <div className="flex gap-1 text-zinc-400">
      <span className="animate-bounce">●</span>
      <span className="animate-bounce [animation-delay:0.2s]">●</span>
      <span className="animate-bounce [animation-delay:0.4s]">●</span>
    </div>
  );
}

export default function Home() {
  const router = useRouter();

  const [message, setMessage] = useState("");
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [activeChatId, setActiveChatId] = useState<number>(1);
  const [loading, setLoading] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [guestCount, setGuestCount] = useState(0);

  const [editingIndex, setEditingIndex] = useState<{
    chatId: number;
    msgIndex: number;
  } | null>(null);

  const [editText, setEditText] = useState("");

  const bottomRef = useRef<HTMLDivElement>(null);
  const abortControllerRef = useRef<AbortController | null>(null);

  const activeConversation =
    conversations.find((c) => c.id === activeChatId) || conversations[0];

  const isLoggedIn =
    typeof window !== "undefined" && !!localStorage.getItem("token");

  useEffect(() => {
    const token = localStorage.getItem("token");
    const saved = localStorage.getItem("conversations");
    const savedCount = localStorage.getItem("guestCount");

    if (savedCount) setGuestCount(Number(savedCount));

    const first = {
      id: Date.now(),
      title: "New Chat",
      messages: [],
    };

    if (!token) {
      localStorage.removeItem("conversations");
      setConversations([first]);
      setActiveChatId(first.id);
      return;
    }

    if (!saved) {
      setConversations([first]);
      setActiveChatId(first.id);
      return;
    }

    try {
      const parsed = JSON.parse(saved);
      if (!Array.isArray(parsed) || parsed.length === 0) {
        setConversations([first]);
        setActiveChatId(first.id);
        return;
      }

      setConversations(parsed);
      setActiveChatId(parsed[0].id);
    } catch {
      localStorage.removeItem("conversations");
      setConversations([first]);
      setActiveChatId(first.id);
    }
  }, []);

  useEffect(() => {
    localStorage.setItem("guestCount", guestCount.toString());
  }, [guestCount]);

  useEffect(() => {
    localStorage.setItem("conversations", JSON.stringify(conversations));
  }, [conversations]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [conversations, activeChatId]);

  const createNewChat = () => {
    const newChat = {
      id: Date.now(),
      title: `Chat ${conversations.length + 1}`,
      messages: [],
    };

    setConversations((prev) => [...prev, newChat]);
    setActiveChatId(newChat.id);
  };

  const renameChat = (id: number) => {
    const newTitle = prompt("Enter chat title");
    if (!newTitle) return;

    setConversations((prev) =>
      prev.map((chat) =>
        chat.id === id ? { ...chat, title: newTitle } : chat
      )
    );
  };

  const deleteChat = (id: number) => {
    setConversations((prev) => {
      const updated = prev.filter((c) => c.id !== id);

      if (updated.length === 0) {
        const reset = { id: Date.now(), title: "New Chat", messages: [] };
        setActiveChatId(reset.id);
        return [reset];
      }

      if (activeChatId === id) setActiveChatId(updated[0].id);
      return updated;
    });
  };

  const clearChats = () => {
    const reset = { id: 1, title: "New Chat", messages: [] };
    setConversations([reset]);
    setActiveChatId(1);
    localStorage.removeItem("conversations");
  };

  const saveEdit = () => {
    if (!editingIndex) return;

    setConversations((prev) =>
      prev.map((chat) => {
        if (chat.id !== editingIndex.chatId) return chat;

        const updatedMsgs = chat.messages.map((m, i) =>
          i === editingIndex.msgIndex ? { ...m, text: editText } : m
        );

        return { ...chat, messages: updatedMsgs };
      })
    );

    setEditingIndex(null);
    setEditText("");
  };

  const deleteMessage = (messageIndex: number) => {
    setConversations((prev) =>
      prev.map((chat) =>
        chat.id === activeChatId
          ? {
              ...chat,
              messages: chat.messages.filter((_, i) => i !== messageIndex),
            }
          : chat
      )
    );
  };

  const copyMessage = (text: string) => {
    navigator.clipboard.writeText(text);
  };

  const regenerateResponse = () => {
    if (!activeConversation) return;

    const lastUserMessage = [...activeConversation.messages]
      .reverse()
      .find((m) => m.role === "user");

    if (!lastUserMessage) return;

    setConversations((prev) =>
      prev.map((chat) =>
        chat.id === activeChatId
          ? { ...chat, messages: chat.messages.slice(0, -1) }
          : chat
      )
    );

    setTimeout(() => {
  sendMessage(lastUserMessage.text);
}, 0);
  };

  const stopGenerating = () => {
    abortControllerRef.current?.abort();
    setLoading(false);
  };

  const logout = () => {
    localStorage.removeItem("token");
    router.push("/auth");
  };

  const sendMessage = async (customMessage?: string) => {
    const token = localStorage.getItem("token");
    const currentMessage = customMessage ?? message;

    if (!currentMessage.trim()) return;

    const nextCount = guestCount + 1;

    if (!token && nextCount > 10) {
      toast.warning("Free limit reached. Please Login or Sign Up.");
      router.push("/auth");
      return;
    }

    if (!token) setGuestCount(nextCount);

    setMessage("");
    setLoading(true);

    setConversations((prev) =>
      prev.map((chat) =>
        chat.id === activeChatId
          ? {
              ...chat,
              title:
                chat.messages.length === 0
                  ? currentMessage.slice(0, 30)
                  : chat.title,
              messages: [
                ...chat.messages,
                { role: "user", text: currentMessage },
                { role: "bot", text: "" },
              ],
            }
          : chat
      )
    );

    try {
      abortControllerRef.current = new AbortController();
     const API = process.env.NEXT_PUBLIC_API_URL;
      const response = await fetch(
  token ? `${API}/chat/send` : `${API}/chat`,
  {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(token && { Authorization: `Bearer ${token}` }),
    },
    body: JSON.stringify({ message: currentMessage }),
    signal: abortControllerRef.current.signal,
  }
);

      if (!response.body) return;

      const reader = response.body.getReader();
      const decoder = new TextDecoder();

      let aiText = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        const chunk = decoder.decode(value, { stream: true });

        aiText += chunk;

setConversations((prev) =>
  prev.map((chat) => {
    if (chat.id !== activeChatId) return chat;

    const updated = [...chat.messages];
    updated[updated.length - 1] = {
      role: "bot",
      text: aiText,
    };

    return { ...chat, messages: updated };
  })
);
        
      }
    } catch (err: any) {
      if (err?.name !== "AbortError") {
        setConversations((prev) =>
          prev.map((chat) =>
            chat.id === activeChatId
              ? {
                  ...chat,
                  messages: [
                    ...chat.messages.slice(0, -1),
                    { role: "bot", text: "Server not responding" },
                  ],
                }
              : chat
          )
        );
      }
    }

    setLoading(false);
  };

  if (!activeConversation) {
    return (
      <div className="h-screen bg-black text-white flex items-center justify-center">
        Loading...
      </div>
    );
  }

  return (
    <div className="h-screen flex bg-black text-white overflow-hidden">

      <div className={`bg-zinc-950 border-r border-zinc-800 flex flex-col transition-all duration-300
        ${sidebarOpen ? "w-72 absolute z-50 h-full md:relative" : "w-0 overflow-hidden"}`}>

        <div className="p-2 flex justify-between border-b border-zinc-800">
          <button onClick={() => setSidebarOpen(!sidebarOpen)}>
            <Menu />
          </button>
          <button onClick={clearChats}>Clear All</button>
        </div>

        <button
          onClick={createNewChat}
          className="m-2 bg-blue-600 hover:bg-blue-700 rounded-xl py-3"
        >
          + New Chat
        </button>

        <div className="flex-1 overflow-y-auto p-2">
          {conversations.map((c) => (
            <div
              key={c.id}
              className={`p-3 rounded-xl mb-2 flex justify-between items-center ${
                activeChatId === c.id ? "bg-zinc-800" : "hover:bg-zinc-900"
              }`}
            >
              <button onClick={() => setActiveChatId(c.id)} className="flex-1 text-left">
                {c.title}
              </button>

              <div className="flex gap-2 ml-2">
                <button onClick={() => renameChat(c.id)}><Pencil size={14} /></button>
                <button onClick={() => deleteChat(c.id)}><Trash2 size={14} /></button>
              </div>
            </div>
          ))}
        </div>
      </div>
      {!sidebarOpen && (
  <button
    onClick={() => setSidebarOpen(true)}
    className="fixed top-4  z-50 bg-zinc-900 p-1 rounded-lg border border-zinc-700"
  >
    <Menu />
  </button>
)}

      <div className="flex-1 flex flex-col">

        <div className="p-4 border-b border-zinc-800 flex justify-between items-center">
          <h1 className="font-bold">AI Chat Assistant</h1>

          {!isLoggedIn ? (
            <div className="flex gap-2">
              <button onClick={() => router.push("/auth?mode=login")} className="bg-zinc-800 px-3 py-1 rounded-lg">
                Login
              </button>

              <button onClick={() => router.push("/auth?mode=signup")} className="bg-blue-600 px-3 py-1 rounded-lg">
                Sign Up
              </button>
            </div>
          ) : (
            <button onClick={logout} className="bg-red-600 px-3  py-1 rounded-lg flex gap-2">
              <LogOut className="mt-1" size={16} />
              Logout
            </button>
          )}
        </div>

       <div className="flex-1 overflow-y-auto p-4">
  
  {activeConversation.messages.length === 0 && (
    <div className="h-full flex items-center justify-center text-zinc-500 text-lg">
      Ask anything...
    </div>
  )}

  {activeConversation.messages.map((m, i) => (
    <div key={i} className={`flex my-2 ${m.role === "user" ? "justify-end" : "justify-start"}`}>
      <div className="p-3 rounded-xl bg-zinc-800 max-w-[80%]">

        {editingIndex?.chatId === activeChatId && editingIndex?.msgIndex === i ? (
  <div className="flex flex-col gap-2">
    <input
      className="bg-zinc-900 p-2 rounded"
      value={editText}
      onChange={(e) => setEditText(e.target.value)}
    />

    <button
      onClick={saveEdit}
      className="bg-green-600 px-2 py-1 rounded text-sm"
    >
      Save
    </button>
  </div>
) : (
  <ReactMarkdown remarkPlugins={[remarkGfm]}>
    {m.text}
  </ReactMarkdown>
)}

        {m.role === "user" && (
          <div className="flex gap-2 mt-2">
            <button onClick={() => deleteMessage(i)}>
              <Trash2 size={14} />
            </button>
            <button
              onClick={() => {
                setEditingIndex({ chatId: activeChatId, msgIndex: i });
                setEditText(m.text);
              }}
            >
              <Pencil size={14} />
            </button>
          </div>
        )}

        {m.role === "bot" && (
          <div className="flex gap-2 mt-2">
            <button onClick={() => copyMessage(m.text)}>
              <Copy size={14} />
            </button>
            <button onClick={regenerateResponse}>
              <RotateCcw size={14} />
            </button>
          </div>
        )}

      </div>
    </div>
  ))}

  {loading && <TypingDots />}
  <div ref={bottomRef} />
</div>

        <div className="p-2 flex gap-2 border-t border-zinc-800">
          <input
            className="flex-1 bg-zinc-800 p-3 rounded-xl"
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && sendMessage()}
          />

          <button onClick={() => sendMessage()} className="bg-blue-600 px-4 rounded-xl">
            <Send size={18} />
          </button>

          {loading && (
            <button onClick={stopGenerating} className="bg-red-600 px-4 rounded-xl">
              <Square size={18} />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
