BEGIN;

ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS customer_name text,
  ADD COLUMN IF NOT EXISTS customer_email text,
  ADD COLUMN IF NOT EXISTS customer_mobile text;

ALTER TABLE public.payment_proofs
  ADD COLUMN IF NOT EXISTS screenshot_url text,
  ADD COLUMN IF NOT EXISTS gateway_id uuid,
  ADD COLUMN IF NOT EXISTS verification_status text NOT NULL DEFAULT 'pending',
  ADD COLUMN IF NOT EXISTS verification_notes text,
  ADD COLUMN IF NOT EXISTS verified_at timestamptz,
  ADD COLUMN IF NOT EXISTS verified_by uuid;

ALTER TABLE public.order_payments
  ADD COLUMN IF NOT EXISTS gateway_id uuid,
  ADD COLUMN IF NOT EXISTS gateway_name text,
  ADD COLUMN IF NOT EXISTS advance_amount numeric NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS remaining_amount numeric NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS transaction_id text,
  ADD COLUMN IF NOT EXISTS verification_status text NOT NULL DEFAULT 'not_required';

INSERT INTO storage.buckets (id, name, public)
VALUES ('payment-proofs', 'payment-proofs', false)
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.site_settings (key, value)
VALUES (
  'checkout_payment_methods',
  jsonb_build_object(
    'cod_enabled', true,
    'cod_advance_enabled', false,
    'cod_advance_type', 'percentage',
    'cod_advance_value', 20,
    'manual_enabled', false,
    'manual_instructions', 'Send the payment and enter your transaction ID.'
  )
)
ON CONFLICT (key) DO NOTHING;

CREATE OR REPLACE FUNCTION public.save_checkout_payment_methods(p_value jsonb)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_advance_value numeric;
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Only administrators can update checkout payment methods'
      USING ERRCODE = '42501';
  END IF;

  IF p_value IS NULL
    OR jsonb_typeof(p_value) <> 'object'
    OR jsonb_typeof(p_value->'cod_enabled') <> 'boolean'
    OR jsonb_typeof(p_value->'cod_advance_enabled') <> 'boolean'
    OR jsonb_typeof(p_value->'manual_enabled') <> 'boolean'
  THEN
    RAISE EXCEPTION 'Invalid checkout payment method configuration'
      USING ERRCODE = '22023';
  END IF;

  IF p_value->>'cod_advance_type' NOT IN ('percentage', 'amount') THEN
    RAISE EXCEPTION 'Invalid COD advance calculation type'
      USING ERRCODE = '22023';
  END IF;

  BEGIN
    v_advance_value := (p_value->>'cod_advance_value')::numeric;
  EXCEPTION WHEN others THEN
    RAISE EXCEPTION 'Invalid COD advance value'
      USING ERRCODE = '22023';
  END;

  IF v_advance_value IS NULL OR v_advance_value < 0
    OR (p_value->>'cod_advance_type' = 'percentage' AND v_advance_value > 100)
  THEN
    RAISE EXCEPTION 'Invalid COD advance value'
      USING ERRCODE = '22023';
  END IF;

  INSERT INTO public.site_settings (key, value)
  VALUES ('checkout_payment_methods', p_value)
  ON CONFLICT (key)
  DO UPDATE SET value = EXCLUDED.value, updated_at = now();

  RETURN true;
END;
$$;

REVOKE ALL ON FUNCTION public.save_checkout_payment_methods(jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.save_checkout_payment_methods(jsonb) TO authenticated;

CREATE OR REPLACE FUNCTION public.place_checkout_order(
  p_payload jsonb,
  p_items jsonb
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_config jsonb;
  v_method text;
  v_gateway record;
  v_gateway_selected boolean := false;
  v_subtotal numeric := 0;
  v_item jsonb;
  v_product record;
  v_qty integer;
  v_shipping numeric := 120;
  v_free_min numeric := 0;
  v_custom jsonb := '{}'::jsonb;
  v_total numeric;
  v_advance numeric := 0;
  v_remaining numeric;
  v_order_id uuid := gen_random_uuid();
  v_order_number text;
  v_payment_status text;
  v_detail_status text;
  v_transaction_id text;
  v_provider text;
  v_metadata jsonb;
BEGIN
  IF p_payload IS NULL OR p_items IS NULL OR jsonb_array_length(p_items) = 0 THEN
    RAISE EXCEPTION 'Order payload and items are required';
  END IF;

  v_config := COALESCE(
    (SELECT value FROM public.site_settings WHERE key = 'checkout_payment_methods'),
    '{}'::jsonb
  );
  IF v_config ? 'value' THEN v_config := v_config->'value'; END IF;

  v_method := lower(trim(COALESCE(p_payload->>'payment_method', '')));
  IF v_method = 'cod' THEN
    IF COALESCE((v_config->>'cod_enabled')::boolean, false) IS NOT TRUE THEN RAISE EXCEPTION 'COD is disabled'; END IF;
  ELSIF v_method = 'cod_advance' THEN
    IF COALESCE((v_config->>'cod_advance_enabled')::boolean, false) IS NOT TRUE THEN RAISE EXCEPTION 'COD Advance is disabled'; END IF;
  ELSIF v_method = 'manual' THEN
    IF COALESCE((v_config->>'manual_enabled')::boolean, false) IS NOT TRUE THEN RAISE EXCEPTION 'Manual online payment is disabled'; END IF;
  ELSE
    RAISE EXCEPTION 'Invalid payment method';
  END IF;

  SELECT COALESCE(custom, '{}'::jsonb) INTO v_custom
  FROM public.store_settings
  WHERE store_id = '040ae741-effe-488a-a33f-72a022b931cf';

  BEGIN
    v_shipping := COALESCE(
      NULLIF(v_custom->>'shipping_fee', '')::numeric,
      NULLIF(v_custom->>'delivery_fee', '')::numeric,
      NULLIF(v_custom->>'flat_rate', '')::numeric,
      NULLIF(v_custom->>'standard_fee', '')::numeric,
      NULLIF(v_custom->>'fee', '')::numeric,
      120
    );
  EXCEPTION WHEN others THEN v_shipping := 120; END;

  BEGIN
    v_free_min := COALESCE(NULLIF(v_custom->>'free_delivery_min', '')::numeric, 0);
  EXCEPTION WHEN others THEN v_free_min := 0; END;

  FOR v_item IN SELECT * FROM jsonb_array_elements(p_items)
  LOOP
    v_qty := GREATEST(1, LEAST(99, COALESCE((v_item->>'qty')::integer, 1)));
    SELECT id, name, price INTO v_product
    FROM public.products
    WHERE id = (v_item->>'product_id')::uuid
      AND store_id = '040ae741-effe-488a-a33f-72a022b931cf'
      AND status = 'active';
    IF NOT FOUND THEN RAISE EXCEPTION 'Invalid or unavailable product'; END IF;
    v_subtotal := v_subtotal + COALESCE(v_product.price, 0) * v_qty;
  END LOOP;

  IF v_free_min > 0 AND v_subtotal >= v_free_min THEN v_shipping := 0; END IF;
  v_total := v_subtotal + v_shipping;

  IF v_method IN ('cod_advance', 'manual') THEN
    v_transaction_id := trim(COALESCE(p_payload->>'transaction_id', ''));
    IF length(v_transaction_id) < 4 THEN RAISE EXCEPTION 'A valid transaction ID is required'; END IF;
    SELECT * INTO v_gateway
    FROM public.payment_gateways
    WHERE id = (p_payload->>'gateway_id')::uuid
      AND is_active = true;
    IF NOT FOUND THEN RAISE EXCEPTION 'The selected payment account is unavailable'; END IF;
    v_gateway_selected := true;
  END IF;

  IF v_method = 'cod_advance' THEN
    IF lower(COALESCE(v_config->>'cod_advance_type', 'percentage')) = 'percentage' THEN
      v_advance := round(v_total * LEAST(GREATEST(COALESCE((v_config->>'cod_advance_value')::numeric, 0), 0), 100) / 100, 2);
    ELSE
      v_advance := LEAST(v_total, GREATEST(COALESCE((v_config->>'cod_advance_value')::numeric, 0), 0));
    END IF;
    IF v_advance <= 0 THEN RAISE EXCEPTION 'COD Advance amount must be greater than zero'; END IF;
    v_remaining := v_total - v_advance;
    v_payment_status := 'partial';
    v_detail_status := 'advance_pending_verification';
  ELSIF v_method = 'manual' THEN
    v_remaining := v_total;
    v_payment_status := 'unpaid';
    v_detail_status := 'pending_verification';
  ELSE
    v_remaining := v_total;
    v_payment_status := 'unpaid';
    v_detail_status := 'unpaid';
  END IF;

  v_order_number := 'KUS-' || upper(left(replace(v_order_id::text, '-', ''), 10));
  v_provider := CASE WHEN NOT v_gateway_selected THEN v_method ELSE COALESCE(v_gateway.type, v_gateway.name, v_method) END;
  v_metadata := jsonb_build_object(
    'customer', p_payload->'customer',
    'payment_method', v_method,
    'payment_status_detail', v_detail_status,
    'gateway_id', CASE WHEN NOT v_gateway_selected THEN NULL ELSE v_gateway.id END,
    'gateway_name', CASE WHEN NOT v_gateway_selected THEN NULL ELSE v_gateway.name END,
    'transaction_id', CASE WHEN v_transaction_id IS NULL THEN NULL ELSE v_transaction_id END,
    'advance_amount', v_advance,
    'remaining_amount', v_remaining
  );

  INSERT INTO public.orders (
    id, store_id, order_number, customer_name, customer_email, customer_mobile,
    status, payment_status, fulfillment_status, subtotal, tax, shipping, total,
    currency, metadata
  ) VALUES (
    v_order_id,
    '040ae741-effe-488a-a33f-72a022b931cf',
    v_order_number,
    trim(COALESCE(p_payload->>'customer_name', p_payload->'customer'->>'name')),
    NULLIF(trim(COALESCE(p_payload->>'customer_email', p_payload->'customer'->>'email')), ''),
    trim(COALESCE(p_payload->>'customer_mobile', p_payload->'customer'->>'phone')),
    'pending',
    v_payment_status,
    'unfulfilled',
    v_subtotal,
    0,
    v_shipping,
    v_total,
    'BDT',
    v_metadata
  );

  INSERT INTO public.order_payments (
    order_id, payment_type, payment_status, product_total, delivery_fee,
    delivery_discount, final_amount_to_pay, paid_amount, remaining_amount,
    payment_method, gateway_id, gateway_name, advance_amount, transaction_id,
    verification_status
  ) VALUES (
    v_order_id,
    CASE WHEN v_method IN ('cod', 'cod_advance') THEN 'COD' ELSE 'Online' END,
    CASE WHEN v_method = 'cod_advance' THEN 'Partial'
         WHEN v_method = 'manual' THEN 'Pending'
         ELSE 'Pending' END,
    v_subtotal,
    v_shipping,
    0,
    v_total,
    v_advance,
    v_remaining,
    CASE WHEN v_gateway_selected THEN v_gateway.name ELSE v_method END,
    CASE WHEN v_gateway_selected THEN v_gateway.id ELSE NULL END,
    CASE WHEN v_gateway_selected THEN v_gateway.name ELSE NULL END,
    v_advance,
    CASE WHEN v_transaction_id = '' THEN NULL ELSE v_transaction_id END,
    CASE WHEN v_method IN ('cod_advance', 'manual') THEN 'pending'
         ELSE 'not_required' END
  );

  FOR v_item IN SELECT * FROM jsonb_array_elements(p_items)
  LOOP
    v_qty := GREATEST(1, LEAST(99, COALESCE((v_item->>'qty')::integer, 1)));
    SELECT id, name, price INTO v_product
    FROM public.products
    WHERE id = (v_item->>'product_id')::uuid
      AND store_id = '040ae741-effe-488a-a33f-72a022b931cf'
      AND status = 'active';
    INSERT INTO public.order_items (
      order_id, store_id, product_id, name, qty, unit_price, total, metadata
    ) VALUES (
      v_order_id,
      '040ae741-effe-488a-a33f-72a022b931cf',
      v_product.id,
      v_product.name,
      v_qty,
      v_product.price,
      v_product.price * v_qty,
      jsonb_build_object('product_slug', v_item->>'product_slug', 'weight', v_item->>'weight')
    );
  END LOOP;

  IF v_method IN ('cod_advance', 'manual') THEN
    INSERT INTO public.payment_proofs (
      order_id, payment_method, transaction_id, payer_mobile_number,
      screenshot_url, gateway_id, verification_status
    ) VALUES (
      v_order_id,
      CASE WHEN lower(v_gateway.type) IN ('bkash', 'nagad', 'card') THEN lower(v_gateway.type) ELSE 'other' END,
      v_transaction_id,
      trim(COALESCE(p_payload->>'customer_mobile', p_payload->'customer'->>'phone')),
      NULLIF(trim(COALESCE(p_payload->>'screenshot_url', '')), ''),
      v_gateway.id,
      'pending'
    );
  END IF;

  RETURN jsonb_build_object(
    'order_id', v_order_id,
    'order_number', v_order_number,
    'subtotal', v_subtotal,
    'shipping', v_shipping,
    'total', v_total,
    'advance_amount', v_advance,
    'remaining_amount', v_remaining,
    'payment_status_detail', v_detail_status
  );
END;
$$;

REVOKE ALL ON FUNCTION public.place_checkout_order(jsonb, jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.place_checkout_order(jsonb, jsonb) TO anon, authenticated;

CREATE OR REPLACE FUNCTION public.update_payment_proof_verification(
  p_order_id uuid,
  p_status text,
  p_notes text DEFAULT NULL
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_proof public.payment_proofs%ROWTYPE;
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Only administrators can verify payments'
      USING ERRCODE = '42501';
  END IF;

  IF p_status NOT IN ('verified', 'rejected') THEN
    RAISE EXCEPTION 'Invalid verification status'
      USING ERRCODE = '22023';
  END IF;

  SELECT * INTO v_proof
  FROM public.payment_proofs
  WHERE order_id = p_order_id
  ORDER BY created_at DESC
  LIMIT 1;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Payment proof not found'
      USING ERRCODE = 'P0002';
  END IF;

  UPDATE public.payment_proofs
  SET verification_status = p_status,
      verification_notes = NULLIF(trim(COALESCE(p_notes, '')), ''),
      verified_at = now(),
      verified_by = auth.uid()
  WHERE id = v_proof.id;

  UPDATE public.order_payments
  SET verification_status = p_status,
      payment_status = CASE
        WHEN p_status = 'verified' THEN 'Paid'
        ELSE 'Pending'
      END,
      paid_amount = CASE
        WHEN p_status = 'verified' AND payment_type = 'COD'
          THEN COALESCE(advance_amount, 0)
        WHEN p_status = 'verified' THEN COALESCE(final_amount_to_pay, 0)
        ELSE 0
      END,
      remaining_amount = CASE
        WHEN p_status = 'verified' THEN GREATEST(
          0,
          COALESCE(final_amount_to_pay, 0) - COALESCE(advance_amount, 0)
        )
        ELSE COALESCE(remaining_amount, 0)
      END,
      updated_at = now()
  WHERE order_id = p_order_id;

  UPDATE public.orders
  SET payment_status = CASE
        WHEN p_status = 'verified' AND COALESCE(payment_status, '') = 'partial'
          THEN 'partial'
        WHEN p_status = 'verified' THEN 'paid'
        ELSE 'unpaid'
      END,
      metadata = jsonb_set(
        COALESCE(metadata, '{}'::jsonb),
        '{payment_status_detail}',
        to_jsonb(CASE WHEN p_status = 'verified' THEN 'verified' ELSE 'rejected' END),
        true
      )
  WHERE id = p_order_id;

  RETURN true;
END;
$$;

REVOKE ALL ON FUNCTION public.update_payment_proof_verification(uuid, text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.update_payment_proof_verification(uuid, text, text) TO authenticated;

COMMIT;
