-- Add is_delivered column for delivery status tracking
ALTER TABLE public.inbox_messages 
ADD COLUMN IF NOT EXISTS is_delivered boolean NOT NULL DEFAULT false;

-- Update existing messages to be delivered (they were already sent)
UPDATE public.inbox_messages SET is_delivered = true WHERE is_delivered = false;