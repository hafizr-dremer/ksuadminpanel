ALTER TYPE public.app_role ADD VALUE IF NOT EXISTS 'manager';
ALTER TYPE public.app_role ADD VALUE IF NOT EXISTS 'staff';

CREATE OR REPLACE FUNCTION public.is_manager()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.user_roles
    WHERE user_id = auth.uid()
      AND role::text = 'manager'
  )
  AND NOT public.is_admin()
$$;

CREATE OR REPLACE FUNCTION public.is_staff()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.user_roles
    WHERE user_id = auth.uid()
      AND role::text = 'staff'
  )
  AND NOT public.is_admin()
  AND NOT public.is_manager()
$$;

REVOKE ALL ON FUNCTION public.is_manager() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_manager() TO authenticated;
REVOKE ALL ON FUNCTION public.is_staff() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_staff() TO authenticated;

CREATE OR REPLACE FUNCTION public.manager_update_order_status(_order_id uuid, _status text)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.is_manager() AND NOT public.is_staff() THEN
    RAISE EXCEPTION 'Only managers and staff can use this operation'
      USING ERRCODE = '42501';
  END IF;

  IF _status IS NULL OR _status NOT IN ('pending', 'processing', 'shipped', 'delivered', 'cancelled') THEN
    RAISE EXCEPTION 'Invalid order status'
      USING ERRCODE = '22023';
  END IF;

  UPDATE public.orders
  SET status = _status
  WHERE id = _order_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Order not found'
      USING ERRCODE = 'P0002';
  END IF;

  RETURN true;
END;
$$;

REVOKE ALL ON FUNCTION public.manager_update_order_status(uuid, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.manager_update_order_status(uuid, text) TO authenticated;

ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.product_images ENABLE ROW LEVEL SECURITY;

CREATE POLICY staff_view_orders
  ON public.orders
  FOR SELECT TO authenticated
  USING (public.is_staff());

CREATE POLICY staff_view_order_items
  ON public.order_items
  FOR SELECT TO authenticated
  USING (public.is_staff());

CREATE POLICY staff_manage_products
  ON public.products
  FOR ALL TO authenticated
  USING (public.is_staff())
  WITH CHECK (public.is_staff());

CREATE POLICY staff_manage_product_images
  ON public.product_images
  FOR ALL TO authenticated
  USING (public.is_staff())
  WITH CHECK (public.is_staff());

GRANT SELECT ON TABLE
  public.orders,
  public.order_items
TO authenticated;

GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE
  public.products,
  public.product_images
TO authenticated;

CREATE POLICY staff_manage_product_image_files
  ON storage.objects
  FOR ALL TO authenticated
  USING (bucket_id = 'product-images' AND public.is_staff())
  WITH CHECK (bucket_id = 'product-images' AND public.is_staff());
