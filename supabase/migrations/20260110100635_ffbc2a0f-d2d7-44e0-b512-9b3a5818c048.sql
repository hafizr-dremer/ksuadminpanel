-- Add admin_reply column to reviews table
ALTER TABLE public.reviews ADD COLUMN admin_reply text;
ALTER TABLE public.reviews ADD COLUMN admin_reply_at timestamp with time zone;