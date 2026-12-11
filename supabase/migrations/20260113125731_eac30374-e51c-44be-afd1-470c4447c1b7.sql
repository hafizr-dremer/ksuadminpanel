-- Fix delivery_offers RLS policies - make admin policy PERMISSIVE
-- Drop existing restrictive policies
DROP POLICY IF EXISTS "Admins can manage delivery offers" ON public.delivery_offers;
DROP POLICY IF EXISTS "Public can view active delivery offers" ON public.delivery_offers;

-- Create permissive policies
CREATE POLICY "Admins can manage delivery offers" 
ON public.delivery_offers 
FOR ALL 
USING (is_admin()) 
WITH CHECK (is_admin());

CREATE POLICY "Public can view active delivery offers" 
ON public.delivery_offers 
FOR SELECT 
USING (is_active = true);

-- Fix delivery_offer_products RLS policies
DROP POLICY IF EXISTS "Admins can manage delivery offer products" ON public.delivery_offer_products;
DROP POLICY IF EXISTS "Public can view delivery offer products" ON public.delivery_offer_products;

CREATE POLICY "Admins can manage delivery offer products" 
ON public.delivery_offer_products 
FOR ALL 
USING (is_admin()) 
WITH CHECK (is_admin());

CREATE POLICY "Public can view delivery offer products" 
ON public.delivery_offer_products 
FOR SELECT 
USING (true);