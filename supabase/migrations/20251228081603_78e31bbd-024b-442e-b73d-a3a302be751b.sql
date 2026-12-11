-- Create inbox_conversations table
CREATE TABLE public.inbox_conversations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  user_name text,
  user_email text,
  category text NOT NULL DEFAULT 'primary' CHECK (category IN ('primary', 'orders', 'support', 'spam', 'archived')),
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'pending', 'resolved')),
  last_message text,
  last_message_type text NOT NULL DEFAULT 'text' CHECK (last_message_type IN ('text', 'image')),
  last_message_at timestamptz DEFAULT now(),
  unread_count int NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Create inbox_messages table
CREATE TABLE public.inbox_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id uuid NOT NULL REFERENCES public.inbox_conversations(id) ON DELETE CASCADE,
  sender_type text NOT NULL CHECK (sender_type IN ('user', 'admin')),
  message_type text NOT NULL DEFAULT 'text' CHECK (message_type IN ('text', 'image')),
  message text,
  image_url text,
  is_read boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Create indexes for performance
CREATE INDEX idx_inbox_conversations_user_id ON public.inbox_conversations(user_id);
CREATE INDEX idx_inbox_conversations_category ON public.inbox_conversations(category);
CREATE INDEX idx_inbox_conversations_last_message_at ON public.inbox_conversations(last_message_at DESC);
CREATE INDEX idx_inbox_messages_conversation_id ON public.inbox_messages(conversation_id);
CREATE INDEX idx_inbox_messages_created_at ON public.inbox_messages(created_at);

-- Enable RLS
ALTER TABLE public.inbox_conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.inbox_messages ENABLE ROW LEVEL SECURITY;

-- RLS policies for inbox_conversations
CREATE POLICY "Admins can manage all conversations"
ON public.inbox_conversations
FOR ALL
USING (is_admin())
WITH CHECK (is_admin());

CREATE POLICY "Users can view their own conversations"
ON public.inbox_conversations
FOR SELECT
USING (auth.uid() = user_id);

CREATE POLICY "Users can create their own conversations"
ON public.inbox_conversations
FOR INSERT
WITH CHECK (auth.uid() = user_id);

-- RLS policies for inbox_messages
CREATE POLICY "Admins can manage all messages"
ON public.inbox_messages
FOR ALL
USING (is_admin())
WITH CHECK (is_admin());

CREATE POLICY "Users can view messages in their conversations"
ON public.inbox_messages
FOR SELECT
USING (
  EXISTS (
    SELECT 1 FROM public.inbox_conversations
    WHERE id = inbox_messages.conversation_id
    AND user_id = auth.uid()
  )
);

CREATE POLICY "Users can insert messages in their conversations"
ON public.inbox_messages
FOR INSERT
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.inbox_conversations
    WHERE id = inbox_messages.conversation_id
    AND user_id = auth.uid()
  )
  AND sender_type = 'user'
);

-- Enable realtime for both tables
ALTER PUBLICATION supabase_realtime ADD TABLE public.inbox_conversations;
ALTER PUBLICATION supabase_realtime ADD TABLE public.inbox_messages;

-- Set replica identity for realtime
ALTER TABLE public.inbox_conversations REPLICA IDENTITY FULL;
ALTER TABLE public.inbox_messages REPLICA IDENTITY FULL;

-- Create storage bucket for inbox images
INSERT INTO storage.buckets (id, name, public) VALUES ('inbox-images', 'inbox-images', true);

-- Storage policies for inbox images
CREATE POLICY "Anyone can view inbox images"
ON storage.objects FOR SELECT
USING (bucket_id = 'inbox-images');

CREATE POLICY "Authenticated users can upload inbox images"
ON storage.objects FOR INSERT
WITH CHECK (bucket_id = 'inbox-images' AND auth.role() = 'authenticated');

CREATE POLICY "Admins can delete inbox images"
ON storage.objects FOR DELETE
USING (bucket_id = 'inbox-images' AND is_admin());