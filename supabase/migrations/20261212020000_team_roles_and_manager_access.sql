ALTER TYPE public.app_role ADD VALUE IF NOT EXISTS 'manager';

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

REVOKE ALL ON FUNCTION public.is_manager() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_manager() TO authenticated;

CREATE OR REPLACE FUNCTION public.manager_update_order_status(_order_id uuid, _status text)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.is_manager() THEN
    RAISE EXCEPTION 'Only managers can use this operation'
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

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payment_proofs ENABLE ROW LEVEL SECURITY;

CREATE POLICY managers_view_profiles
  ON public.profiles
  FOR SELECT TO authenticated
  USING (public.is_manager());

CREATE POLICY managers_view_orders
  ON public.orders
  FOR SELECT TO authenticated
  USING (public.is_manager());

CREATE POLICY managers_view_order_items
  ON public.order_items
  FOR SELECT TO authenticated
  USING (public.is_manager());

CREATE POLICY managers_view_order_payments
  ON public.order_payments
  FOR SELECT TO authenticated
  USING (public.is_manager());

CREATE POLICY managers_view_payment_proofs
  ON public.payment_proofs
  FOR SELECT TO authenticated
  USING (public.is_manager());

CREATE POLICY managers_view_payment_proof_files
  ON storage.objects
  FOR SELECT TO authenticated
  USING (bucket_id = 'payment-proofs' AND public.is_manager());

GRANT SELECT ON TABLE
  public.profiles,
  public.orders,
  public.order_items,
  public.order_payments,
  public.payment_proofs
TO authenticated;
