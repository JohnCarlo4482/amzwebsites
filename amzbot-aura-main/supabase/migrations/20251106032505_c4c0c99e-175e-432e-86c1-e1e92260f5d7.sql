-- Create shared_chats table for chat sharing
CREATE TABLE public.shared_chats (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL,
  title TEXT NOT NULL,
  messages JSONB NOT NULL,
  share_code TEXT NOT NULL UNIQUE,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  expires_at TIMESTAMP WITH TIME ZONE
);

-- Enable RLS
ALTER TABLE public.shared_chats ENABLE ROW LEVEL SECURITY;

-- Policies for shared_chats
CREATE POLICY "Users can create own shared chats"
  ON public.shared_chats FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can view own shared chats"
  ON public.shared_chats FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Anyone can view shared chats by code"
  ON public.shared_chats FOR SELECT
  USING (share_code IS NOT NULL);

CREATE POLICY "Users can delete own shared chats"
  ON public.shared_chats FOR DELETE
  USING (auth.uid() = user_id);

-- Index for share_code lookups
CREATE INDEX idx_shared_chats_share_code ON public.shared_chats(share_code);