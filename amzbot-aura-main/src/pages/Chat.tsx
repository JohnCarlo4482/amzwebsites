import { useState, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";
import { Loader2, Send, Menu, LogOut, FileText, Trash2, Download, Share2, Copy } from "lucide-react";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import LiveClock from "@/components/LiveClock";
import { exportChatAsText, exportChatAsJSON } from "@/utils/exportChat";
import botAvatar from "@/assets/amzbot-avatar.png";

interface Message {
  role: "user" | "assistant";
  content: string;
}

const Chat = () => {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [user, setUser] = useState<any>(null);
  const [shareDialogOpen, setShareDialogOpen] = useState(false);
  const [shareUrl, setShareUrl] = useState("");
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();
  const { toast } = useToast();

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (!session) {
        navigate("/auth");
      } else {
        setUser(session.user);
        loadChatHistory(session.user.id);
      }
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (!session) {
        navigate("/auth");
      } else {
        setUser(session.user);
      }
    });

    return () => subscription.unsubscribe();
  }, [navigate]);

  const loadChatHistory = async (userId: string) => {
    const { data, error } = await supabase
      .from("chat_messages")
      .select("*")
      .eq("user_id", userId)
      .order("created_at", { ascending: true });

    if (!error && data) {
      setMessages(data.map(msg => ({ role: msg.role as any, content: msg.content })));
    }
  };

  const saveChatMessage = async (role: string, content: string) => {
    if (!user) return;
    await supabase.from("chat_messages").insert({
      user_id: user.id,
      role,
      content,
    });
  };

  const clearHistory = async () => {
    if (!user) return;
    const { error } = await supabase
      .from("chat_messages")
      .delete()
      .eq("user_id", user.id);

    if (!error) {
      setMessages([]);
      toast({ title: "History cleared", description: "All chat messages have been deleted." });
    }
  };

  const handleSignOut = async () => {
    await supabase.auth.signOut();
    navigate("/auth");
  };

  const handleExport = (format: "text" | "json") => {
    if (messages.length === 0) {
      toast({ title: "No messages", description: "There are no messages to export." });
      return;
    }
    if (format === "text") {
      exportChatAsText(messages);
    } else {
      exportChatAsJSON(messages);
    }
    toast({ title: "Exported!", description: `Chat history exported as ${format.toUpperCase()}.` });
  };

  const handleShare = async () => {
    if (!user || messages.length === 0) {
      toast({ title: "Cannot share", description: "You need messages to share." });
      return;
    }

    const shareCode = Math.random().toString(36).substring(2, 10);
    const { error } = await supabase.from("shared_chats").insert({
      user_id: user.id,
      title: `Chat from ${new Date().toLocaleDateString()}`,
      messages: messages as any,
      share_code: shareCode,
    });

    if (!error) {
      const url = `${window.location.origin}/shared/${shareCode}`;
      setShareUrl(url);
      setShareDialogOpen(true);
    } else {
      toast({ title: "Error", description: "Failed to share chat.", variant: "destructive" });
    }
  };

  const copyShareUrl = () => {
    navigator.clipboard.writeText(shareUrl);
    toast({ title: "Copied!", description: "Share link copied to clipboard." });
  };

  const sendMessage = async () => {
    if (!input.trim() || loading) return;

    const userMessage: Message = { role: "user", content: input };
    setMessages(prev => [...prev, userMessage]);
    await saveChatMessage("user", input);
    setInput("");
    setLoading(true);

    try {
      const response = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/chat`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY}`,
          },
          body: JSON.stringify({ messages: [...messages, userMessage] }),
        }
      );

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || "Failed to get response");
      }

      const reader = response.body?.getReader();
      if (!reader) throw new Error("No reader available");

      const decoder = new TextDecoder();
      let assistantMessage = "";
      let buffer = "";

      setMessages(prev => [...prev, { role: "assistant", content: "" }]);

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop() || "";

        for (let line of lines) {
          line = line.trim();
          if (!line || line.startsWith(":")) continue;
          if (!line.startsWith("data: ")) continue;

          const data = line.slice(6).trim();
          if (data === "[DONE]") continue;

          try {
            const parsed = JSON.parse(data);
            const content = parsed.choices?.[0]?.delta?.content;
            if (content) {
              assistantMessage += content;
              setMessages(prev => {
                const newMessages = [...prev];
                newMessages[newMessages.length - 1].content = assistantMessage;
                return newMessages;
              });
            }
          } catch (e) {
            // Ignore parse errors for incomplete chunks
          }
        }
      }

      if (assistantMessage) {
        await saveChatMessage("assistant", assistantMessage);
      }
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
      setMessages(prev => prev.slice(0, -1));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  return (
    <div className="min-h-screen flex flex-col relative overflow-hidden">
      {/* Animated background */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute w-96 h-96 bg-primary/10 rounded-full blur-3xl circle-animation -top-20 -left-20" />
        <div className="absolute w-80 h-80 bg-accent/10 rounded-full blur-3xl circle-animation bottom-0 -right-20" style={{ animationDelay: '3s' }} />
        <div className="absolute w-72 h-72 bg-secondary/10 rounded-full blur-3xl circle-glow top-1/3 right-1/4" />
      </div>

      {/* Header */}
      <header className="bg-card/80 backdrop-blur-xl border-b border-border p-4 relative z-10">
        <div className="max-w-4xl mx-auto">
          <div className="flex items-center justify-between mb-2">
            <div className="flex items-center gap-3">
              <img src={botAvatar} alt="Amzbot" className="w-12 h-12 rounded-full glow-primary" />
              <h1 className="text-2xl font-bold gradient-primary bg-clip-text text-transparent">
                Amzbot 4.0
              </h1>
            </div>
            <div className="flex gap-2">
              <Button variant="ghost" size="icon" onClick={() => navigate("/notes")}>
                <FileText className="h-5 w-5" />
              </Button>
              <Sheet>
                <SheetTrigger asChild>
                  <Button variant="ghost" size="icon">
                    <Menu className="h-5 w-5" />
                  </Button>
                </SheetTrigger>
                <SheetContent>
                  <div className="py-4 space-y-4">
                    <Button onClick={handleShare} variant="outline" className="w-full justify-start">
                      <Share2 className="mr-2 h-4 w-4" />
                      Share Chat
                    </Button>
                    <Button onClick={() => handleExport("text")} variant="outline" className="w-full justify-start">
                      <Download className="mr-2 h-4 w-4" />
                      Export as Text
                    </Button>
                    <Button onClick={() => handleExport("json")} variant="outline" className="w-full justify-start">
                      <Download className="mr-2 h-4 w-4" />
                      Export as JSON
                    </Button>
                    <Button onClick={clearHistory} variant="outline" className="w-full justify-start">
                      <Trash2 className="mr-2 h-4 w-4" />
                      Clear History
                    </Button>
                    <Button onClick={handleSignOut} variant="outline" className="w-full justify-start">
                      <LogOut className="mr-2 h-4 w-4" />
                      Sign Out
                    </Button>
                  </div>
                </SheetContent>
              </Sheet>
            </div>
          </div>
          <LiveClock />
        </div>
      </header>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-4 relative z-10">
        <div className="max-w-4xl mx-auto space-y-4">
          {messages.length === 0 && (
            <div className="text-center py-12">
              <h2 className="text-3xl font-bold gradient-primary bg-clip-text text-transparent mb-4">
                Welcome to Amzbot 4.0
              </h2>
              <p className="text-muted-foreground">
                I'm here to help you find meaning, set objectives, and have meaningful conversations.
              </p>
            </div>
          )}
          {messages.map((msg, idx) => (
            <div
              key={idx}
              className={`flex gap-3 ${msg.role === "user" ? "justify-end" : "justify-start"}`}
            >
              {msg.role === "assistant" && (
                <img src={botAvatar} alt="Amzbot" className="w-10 h-10 rounded-full flex-shrink-0" />
              )}
              <div
                className={`max-w-[80%] rounded-2xl p-4 shadow-lg ${
                  msg.role === "user"
                    ? "gradient-primary text-primary-foreground"
                    : "bg-card/80 backdrop-blur-sm border border-border"
                }`}
              >
                {msg.content}
              </div>
            </div>
          ))}
          <div ref={messagesEndRef} />
        </div>
      </div>

      {/* Input */}
      <div className="bg-card/80 backdrop-blur-xl border-t border-border p-4 relative z-10">
        <div className="max-w-4xl mx-auto flex gap-2">
          <Input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyPress={(e) => e.key === "Enter" && sendMessage()}
            placeholder="Type your message..."
            disabled={loading}
            className="flex-1"
          />
          <Button
            onClick={sendMessage}
            disabled={loading || !input.trim()}
            className="gradient-primary"
          >
            {loading ? <Loader2 className="h-5 w-5 animate-spin" /> : <Send className="h-5 w-5" />}
          </Button>
        </div>
      </div>

      {/* Share Dialog */}
      <Dialog open={shareDialogOpen} onOpenChange={setShareDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Share Your Chat</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <p className="text-sm text-muted-foreground">
              Anyone with this link can view your chat conversation.
            </p>
            <div className="flex gap-2">
              <Input value={shareUrl} readOnly className="flex-1" />
              <Button onClick={copyShareUrl} size="icon">
                <Copy className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default Chat;