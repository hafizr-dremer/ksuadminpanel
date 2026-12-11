-- Create customer_actions table to track user behavior on the website
CREATE TABLE public.customer_actions (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID,
  session_id TEXT NOT NULL,
  action_type TEXT NOT NULL, -- 'page_view', 'product_click', 'add_to_cart', 'search', 'checkout_start', etc.
  page_url TEXT,
  product_id UUID REFERENCES public.products(id) ON DELETE SET NULL,
  metadata JSONB DEFAULT '{}',
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Create index for efficient querying
CREATE INDEX idx_customer_actions_created_at ON public.customer_actions(created_at DESC);
CREATE INDEX idx_customer_actions_action_type ON public.customer_actions(action_type);
CREATE INDEX idx_customer_actions_session_id ON public.customer_actions(session_id);
CREATE INDEX idx_customer_actions_user_id ON public.customer_actions(user_id);

-- Enable RLS
ALTER TABLE public.customer_actions ENABLE ROW LEVEL SECURITY;

-- Allow public INSERT from frontend (for tracking)
CREATE POLICY "Anyone can insert customer actions"
ON public.customer_actions
FOR INSERT
WITH CHECK (true);

-- Allow SELECT only for admins
CREATE POLICY "Admins can view all customer actions"
ON public.customer_actions
FOR SELECT
USING (is_admin());

-- No UPDATE or DELETE allowed from frontend