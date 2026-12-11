CREATE TABLE public.tracking_audit_logs (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID,
  action TEXT NOT NULL,
  details JSONB DEFAULT '{}'::jsonb,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

ALTER TABLE public.tracking_audit_logs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can view tracking audit logs"
ON public.tracking_audit_logs FOR SELECT
TO authenticated
USING (is_admin());

CREATE POLICY "Admins can insert tracking audit logs"
ON public.tracking_audit_logs FOR INSERT
TO authenticated
WITH CHECK (is_admin() AND auth.uid() = user_id);

CREATE INDEX idx_tracking_audit_logs_created_at ON public.tracking_audit_logs(created_at DESC);