
CREATE OR REPLACE FUNCTION public.notify_new_order()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  admin_record RECORD;
BEGIN
  FOR admin_record IN
    SELECT user_id FROM user_roles WHERE role = 'admin'
  LOOP
    INSERT INTO notifications (user_id, message, type, metadata)
    VALUES (
      admin_record.user_id,
      'New order #' || LEFT(NEW.id::text, 8) || ' from ' || COALESCE(NEW.customer_name, 'Unknown') || ' — ' || NEW.amount || ' DA',
      'order',
      jsonb_build_object('order_id', NEW.id, 'customer_name', NEW.customer_name, 'amount', NEW.amount)
    );
  END LOOP;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.notify_new_review()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  admin_record RECORD;
  product_name TEXT;
BEGIN
  SELECT name INTO product_name FROM products WHERE id = NEW.product_id;
  
  FOR admin_record IN
    SELECT user_id FROM user_roles WHERE role = 'admin'
  LOOP
    INSERT INTO notifications (user_id, message, type, metadata)
    VALUES (
      admin_record.user_id,
      'New ' || COALESCE(NEW.rating, 0) || '-star review on "' || COALESCE(product_name, 'Unknown Product') || '" by ' || COALESCE(NEW.reviewer_name, 'Anonymous'),
      'review',
      jsonb_build_object('review_id', NEW.id, 'product_id', NEW.product_id, 'rating', NEW.rating)
    );
  END LOOP;
  RETURN NEW;
END;
$$;

CREATE TRIGGER on_new_order_notify
  AFTER INSERT ON orders
  FOR EACH ROW
  EXECUTE FUNCTION notify_new_order();

CREATE TRIGGER on_new_review_notify
  AFTER INSERT ON reviews
  FOR EACH ROW
  EXECUTE FUNCTION notify_new_review();
