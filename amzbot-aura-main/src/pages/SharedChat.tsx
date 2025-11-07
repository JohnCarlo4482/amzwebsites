import { useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { ArrowLeft } from "lucide-react";
import botAvatar from "@/assets/amzbot-avatar.png";

interface Message {
  role: "user" | "assistant";
  content: string;
}

const SharedChat = () => {
  const { shareCode } = useParams();
  const navigate = useNavigate();
  const [messages, setMessages] = useState<Message[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    loadSharedChat();
  }, [shareCode]);

  const loadSharedChat = async () => {
    if (!shareCode) return;

    const { data, error } = await supabase
      .from("shared_chats")
      .select("*")
      .eq("share_code", shareCode)
      .single();

    if (error || !data) {
      setError("Shared chat not found or expired.");
    } else {
      setMessages((data.messages as any) as Message[]);
    }
    setLoading(false);
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <p className="text-muted-foreground">Loading shared chat...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-4">
        <p className="text-destructive">{error}</p>
        <Button onClick={() => navigate("/")}>Go to Chat</Button>
      </div>
    );
  }

  return (
    <div className="min-h-screen relative overflow-hidden">
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute w-96 h-96 bg-primary/10 rounded-full blur-3xl circle-animation -top-20 -left-20" />
        <div className="absolute w-80 h-80 bg-accent/10 rounded-full blur-3xl circle-animation bottom-0 -right-20" />
      </div>

      <header className="bg-card/80 backdrop-blur-xl border-b border-border p-4 relative z-10">
        <div className="max-w-4xl mx-auto flex items-center gap-4">
          <Button variant="ghost" size="icon" onClick={() => navigate("/")}>
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <div className="flex items-center gap-3">
            <img src={botAvatar} alt="Amzbot" className="w-10 h-10 rounded-full glow-primary" />
            <h1 className="text-xl font-bold gradient-primary bg-clip-text text-transparent">
              Shared Chat - Amzbot 4.0
            </h1>
          </div>
        </div>
      </header>

      <div className="p-4 relative z-10">
        <div className="max-w-4xl mx-auto space-y-4">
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
        </div>
      </div>
    </div>
  );
};

export default SharedChat;