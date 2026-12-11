-- Add voice_url column for voice messages
ALTER TABLE public.inbox_messages 
ADD COLUMN IF NOT EXISTS voice_url text;