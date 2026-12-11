-- Create payment_gateways table for storing payment gateway configurations
CREATE TABLE public.payment_gateways (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  type text NOT NULL DEFAULT 'custom', -- 'bkash', 'nagad', 'card', 'custom'
  account_type text DEFAULT 'personal', -- 'personal', 'merchant'
  account_number text,
  account_name text,
  is_active boolean DEFAULT true,
  display_order integer DEFAULT 0,
  additional_info jsonb DEFAULT '{}',
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.payment_gateways ENABLE ROW LEVEL SECURITY;

-- Admins can manage payment gateways
CREATE POLICY "Admins can manage payment gateways"
ON public.payment_gateways
FOR ALL
USING (is_admin())
WITH CHECK (is_admin());

-- Public can view active payment gateways
CREATE POLICY "Public can view active payment gateways"
ON public.payment_gateways
FOR SELECT
USING (is_active = true);

-- Create trigger for updated_at
CREATE TRIGGER update_payment_gateways_updated_at
BEFORE UPDATE ON public.payment_gateways
FOR EACH ROW
EXECUTE FUNCTION public.handle_updated_at();

-- Insert default payment gateways
INSERT INTO public.payment_gateways (name, type, account_type, display_order)
VALUES 
  ('Bkash', 'bkash', 'personal', 1),
  ('Nagad', 'nagad', 'personal', 2),
  ('Card', 'card', 'merchant', 3);