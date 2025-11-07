import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import ReactMarkdown from "react-markdown";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Card } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ArrowLeft, Plus, Edit, Trash2, Eye } from "lucide-react";

interface Note {
  id: string;
  title: string;
  content: string;
  created_at: string;
}

const Notes = () => {
  const [notes, setNotes] = useState<Note[]>([]);
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [user, setUser] = useState<any>(null);
  const navigate = useNavigate();
  const { toast } = useToast();

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (!session) {
        navigate("/auth");
      } else {
        setUser(session.user);
        loadNotes(session.user.id);
      }
    });
  }, [navigate]);

  const loadNotes = async (userId: string) => {
    const { data, error } = await supabase
      .from("notes")
      .select("*")
      .eq("user_id", userId)
      .order("created_at", { ascending: false });

    if (!error && data) {
      setNotes(data);
    }
  };

  const handleSave = async () => {
    if (!user || !title.trim()) return;

    try {
      if (editingId) {
        const { error } = await supabase
          .from("notes")
          .update({ title, content })
          .eq("id", editingId);

        if (error) throw error;
        toast({ title: "Note updated", description: "Your note has been updated successfully." });
      } else {
        const { error } = await supabase.from("notes").insert({
          user_id: user.id,
          title,
          content,
        });

        if (error) throw error;
        toast({ title: "Note created", description: "Your note has been created successfully." });
      }

      loadNotes(user.id);
      setTitle("");
      setContent("");
      setEditingId(null);
      setDialogOpen(false);
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    }
  };

  const handleEdit = (note: Note) => {
    setTitle(note.title);
    setContent(note.content || "");
    setEditingId(note.id);
    setDialogOpen(true);
  };

  const handleDelete = async (id: string) => {
    const { error } = await supabase.from("notes").delete().eq("id", id);

    if (!error) {
      toast({ title: "Note deleted", description: "Your note has been deleted." });
      loadNotes(user.id);
    }
  };

  return (
    <div className="min-h-screen relative overflow-hidden">
      {/* Animated background */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute w-96 h-96 bg-primary/10 rounded-full blur-3xl circle-animation -top-20 right-0" />
        <div className="absolute w-80 h-80 bg-accent/10 rounded-full blur-3xl circle-animation bottom-20 left-0" style={{ animationDelay: '2s' }} />
      </div>

      <div className="relative z-10 p-4 md:p-8">
        <div className="max-w-6xl mx-auto">
          <div className="flex items-center justify-between mb-8">
            <Button variant="ghost" onClick={() => navigate("/")}>
              <ArrowLeft className="mr-2 h-4 w-4" />
              Back to Chat
            </Button>
            <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
              <DialogTrigger asChild>
                <Button className="gradient-primary" onClick={() => {
                  setTitle("");
                  setContent("");
                  setEditingId(null);
                }}>
                  <Plus className="mr-2 h-4 w-4" />
                  New Note
                </Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>{editingId ? "Edit Note" : "Create Note"}</DialogTitle>
                </DialogHeader>
                <div className="space-y-4">
                  <Input
                    placeholder="Note title"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                  />
                  <Tabs defaultValue="write" className="w-full">
                    <TabsList className="w-full">
                      <TabsTrigger value="write" className="flex-1">
                        <Edit className="mr-2 h-4 w-4" />
                        Write
                      </TabsTrigger>
                      <TabsTrigger value="preview" className="flex-1">
                        <Eye className="mr-2 h-4 w-4" />
                        Preview
                      </TabsTrigger>
                    </TabsList>
                    <TabsContent value="write">
                      <Textarea
                        placeholder="Note content (supports Markdown)"
                        value={content}
                        onChange={(e) => setContent(e.target.value)}
                        rows={10}
                        className="font-mono"
                      />
                      <p className="text-xs text-muted-foreground mt-2">
                        Supports Markdown: **bold**, *italic*, # headings, - lists, etc.
                      </p>
                    </TabsContent>
                    <TabsContent value="preview">
                      <div className="min-h-[240px] p-4 border rounded-lg prose prose-invert max-w-none">
                        {content ? (
                          <ReactMarkdown>{content}</ReactMarkdown>
                        ) : (
                          <p className="text-muted-foreground">Nothing to preview yet...</p>
                        )}
                      </div>
                    </TabsContent>
                  </Tabs>
                  <Button onClick={handleSave} className="w-full gradient-primary">
                    Save Note
                  </Button>
                </div>
              </DialogContent>
            </Dialog>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {notes.map((note) => (
              <Card key={note.id} className="p-4 bg-card/80 backdrop-blur-sm hover:shadow-primary transition-all hover:scale-105">
                <h3 className="font-semibold text-lg mb-2 gradient-primary bg-clip-text text-transparent">
                  {note.title}
                </h3>
                <div className="text-muted-foreground mb-4 line-clamp-3 prose prose-invert prose-sm">
                  <ReactMarkdown>{note.content || ""}</ReactMarkdown>
                </div>
                <div className="flex gap-2 pt-2 border-t border-border">
                  <Button size="sm" variant="outline" onClick={() => handleEdit(note)} className="flex-1">
                    <Edit className="h-4 w-4 mr-1" />
                    Edit
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => handleDelete(note.id)} className="flex-1">
                    <Trash2 className="h-4 w-4 mr-1" />
                    Delete
                  </Button>
                </div>
              </Card>
            ))}
          </div>

          {notes.length === 0 && (
            <div className="text-center py-12">
              <p className="text-muted-foreground">No notes yet. Create your first note!</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default Notes;