-- Add admin SELECT policy for orders table
CREATE POLICY "Admins can view all orders"
ON public.orders
FOR SELECT
USING (is_admin());

-- Add admin SELECT policy for order_items table  
CREATE POLICY "Admins can view all order_items"
ON public.order_items
FOR SELECT
USING (is_admin());