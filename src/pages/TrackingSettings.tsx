import { useEffect, useRef, useState } from 'react';
import { AdminLayout } from '@/components/admin/AdminLayout';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Save, Activity, RotateCcw, Send, CheckCircle2, AlertCircle, Loader2 } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';

const SETTING_KEY = 'meta_pixel';

const DEFAULT_EVENTS = {
  page_view: true,
  view_content: true,
  add_to_cart: true,
  initiate_checkout: true,
  add_payment_info: true,
  purchase: true,
  search: true,
};

type EventKey = keyof typeof DEFAULT_EVENTS;

interface MetaPixelValue {
  pixel_id: string;
  enabled: boolean;
  events: Record<EventKey, boolean>;
}

const EVENT_LABELS: Record<EventKey, string> = {
  page_view: 'PageView',
  view_content: 'ViewContent',
  add_to_cart: 'AddToCart',
  initiate_checkout: 'InitiateCheckout',
  add_payment_info: 'AddPaymentInfo',
  purchase: 'Purchase',
  search: 'Search',
};

const PIXEL_ID_REGEX = /^\d{10,20}$/;

declare global {
  interface Window {
    fbq?: ((...args: unknown[]) => void) & { callMethod?: unknown; queue?: unknown[] };
    _fbq?: unknown;
  }
}

function loadFbq(pixelId: string) {
  if (typeof window === 'undefined') return;
  if (!window.fbq) {
    /* eslint-disable */
    (function (f: any, b: any, e: any, v: any, n?: any, t?: any, s?: any) {
      if (f.fbq) return;
      n = f.fbq = function () {
        n.callMethod ? n.callMethod.apply(n, arguments) : n.queue.push(arguments);
      };
      if (!f._fbq) f._fbq = n;
      n.push = n;
      n.loaded = !0;
      n.version = '2.0';
      n.queue = [];
      t = b.createElement(e);
      t.async = !0;
      t.src = v;
      s = b.getElementsByTagName(e)[0];
      s.parentNode.insertBefore(t, s);
    })(window, document, 'script', 'https://connect.facebook.net/en_US/fbevents.js');
    /* eslint-enable */
  }
  window.fbq?.('init', pixelId);
}

type TestResult =
  | { status: 'idle' }
  | { status: 'pending' }
  | { status: 'success'; message: string; networkSeen: boolean }
  | { status: 'error'; message: string };

type InlineStatus =
  | { kind: 'idle' }
  | { kind: 'saving' }
  | { kind: 'saved' }
  | { kind: 'error'; message: string };

async function logAudit(action: string, details: Record<string, unknown>) {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return;
  await supabase.from('tracking_audit_logs').insert({
    user_id: user.id,
    action,
    details: details as never,
  });
}

export default function TrackingSettings() {
  const [pixelId, setPixelId] = useState('');
  const [enabled, setEnabled] = useState(false);
  const [events, setEvents] = useState<Record<EventKey, boolean>>(DEFAULT_EVENTS);
  const [pixelError, setPixelError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<TestResult>({ status: 'idle' });
  const [status, setStatus] = useState<InlineStatus>({ kind: 'idle' });
  const [showSaveDialog, setShowSaveDialog] = useState(false);
  const [showResetDialog, setShowResetDialog] = useState(false);
  const savedTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    (async () => {
      const { data, error } = await supabase
        .from('site_settings')
        .select('value')
        .eq('key', SETTING_KEY)
        .maybeSingle();

      if (error) {
        toast.error('Failed to load tracking settings');
      } else if (data?.value) {
        const v = data.value as Partial<MetaPixelValue>;
        setPixelId(v.pixel_id || '');
        setEnabled(Boolean(v.enabled));
        setEvents({ ...DEFAULT_EVENTS, ...(v.events || {}) });
      }
      setLoading(false);
    })();
    return () => {
      if (savedTimer.current) clearTimeout(savedTimer.current);
    };
  }, []);

  const validatePixelId = (id: string, isEnabled: boolean): string | null => {
    const trimmed = id.trim();
    if (!isEnabled) return null;
    if (!trimmed) return 'Pixel ID is required when tracking is enabled';
    if (!PIXEL_ID_REGEX.test(trimmed)) return 'Pixel ID must be 10-20 digits (numbers only)';
    return null;
  };

  const handlePixelIdChange = (val: string) => {
    setPixelId(val);
    const err = validatePixelId(val, enabled);
    setPixelError(err);
    setStatus(err ? { kind: 'error', message: err } : { kind: 'idle' });
  };

  const handleEnabledChange = (val: boolean) => {
    setEnabled(val);
    const err = validatePixelId(pixelId, val);
    setPixelError(err);
    setStatus(err ? { kind: 'error', message: err } : { kind: 'idle' });
  };

  const requestSave = () => {
    const err = validatePixelId(pixelId, enabled);
    if (err) {
      setPixelError(err);
      setStatus({ kind: 'error', message: err });
      toast.error(err);
      return;
    }
    setShowSaveDialog(true);
  };

  const handleSave = async () => {
    setShowSaveDialog(false);
    setSaving(true);
    setStatus({ kind: 'saving' });
    const value = {
      pixel_id: pixelId.trim(),
      enabled,
      events,
    } as unknown as Record<string, unknown>;

    const { error } = await supabase
      .from('site_settings')
      .upsert(
        { key: SETTING_KEY, value: value as never, updated_at: new Date().toISOString() },
        { onConflict: 'key' },
      );

    setSaving(false);
    if (error) {
      setStatus({ kind: 'error', message: error.message });
      toast.error('Failed to save: ' + error.message);
      void logAudit('save_failed', { error: error.message });
    } else {
      setStatus({ kind: 'saved' });
      toast.success('Tracking settings saved');
      void logAudit('save', { pixel_id: pixelId.trim(), enabled, events });
      if (savedTimer.current) clearTimeout(savedTimer.current);
      savedTimer.current = setTimeout(() => setStatus({ kind: 'idle' }), 4000);
    }
  };

  const handleReset = () => {
    setShowResetDialog(false);
    setPixelId('');
    setEnabled(false);
    setEvents({ ...DEFAULT_EVENTS });
    setPixelError(null);
    setStatus({ kind: 'idle' });
    toast.info('Reset to defaults — click Save to apply');
    void logAudit('reset', {});
  };

  const handleSendTestEvent = async () => {
    const err = validatePixelId(pixelId, true);
    if (err) {
      setPixelError(err);
      setStatus({ kind: 'error', message: err });
      toast.error(err);
      return;
    }
    setTesting(true);
    setTestResult({ status: 'pending' });
    let networkSeen = false;
    try {
      // Observe network calls to fb tracking endpoints
      const obs =
        typeof PerformanceObserver !== 'undefined'
          ? new PerformanceObserver((list) => {
              for (const entry of list.getEntries()) {
                if (/facebook\.(net|com)/.test(entry.name)) networkSeen = true;
              }
            })
          : null;
      try {
        obs?.observe({ entryTypes: ['resource'] });
      } catch {
        /* ignore */
      }

      loadFbq(pixelId.trim());

      await new Promise<void>((resolve) => {
        // fbq is queued synchronously; wait briefly for script + network
        window.fbq?.('trackCustom', 'LovableTestEvent', {
          source: 'admin_tracking_settings',
          timestamp: Date.now(),
        });
        setTimeout(resolve, 1500);
      });

      obs?.disconnect();

      const ok = typeof window.fbq === 'function';
      if (ok) {
        setTestResult({
          status: 'success',
          message: networkSeen
            ? 'Test event fired and network request to Facebook detected.'
            : 'Test event fired (no network confirmation — check Meta Events Manager Test Events).',
          networkSeen,
        });
        toast.success('Test event sent');
        void logAudit('test_event', { pixel_id: pixelId.trim(), networkSeen, result: 'success' });
      } else {
        setTestResult({ status: 'error', message: 'fbq script failed to load' });
        void logAudit('test_event', { pixel_id: pixelId.trim(), result: 'error', error: 'fbq missing' });
      }
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'Unknown error';
      setTestResult({ status: 'error', message: msg });
      toast.error('Failed to send test event');
      void logAudit('test_event', { pixel_id: pixelId.trim(), result: 'error', error: msg });
    } finally {
      setTesting(false);
    }
  };

  if (loading) {
    return (
      <AdminLayout>
        <div className="flex h-64 items-center justify-center">
          <div className="h-8 w-8 animate-spin rounded-full border-4 border-accent border-t-transparent" />
        </div>
      </AdminLayout>
    );
  }

  return (
    <AdminLayout>
      <div className="mb-8">
        <h1 className="text-2xl font-semibold text-foreground">Tracking Settings</h1>
        <p className="text-muted-foreground">Configure analytics and pixel tracking</p>
      </div>

      <div className="space-y-6 max-w-3xl">
        <div className="rounded-xl border border-border bg-card p-6 shadow-sm">
          <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Activity className="h-5 w-5 text-primary" />
              <h3 className="text-lg font-semibold text-card-foreground">Meta Pixel Setup</h3>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button
                onClick={() => setShowResetDialog(true)}
                variant="outline"
                size="sm"
                disabled={saving}
              >
                <RotateCcw className="mr-2 h-4 w-4" />
                Reset to defaults
              </Button>
              <Button
                onClick={handleSendTestEvent}
                variant="secondary"
                size="sm"
                disabled={testing || saving}
              >
                <Send className="mr-2 h-4 w-4" />
                {testing ? 'Sending...' : 'Send test event'}
              </Button>
              <Button onClick={requestSave} disabled={saving} size="sm">
                <Save className="mr-2 h-4 w-4" />
                {saving ? 'Saving...' : 'Save'}
              </Button>
            </div>
          </div>

          <div className="space-y-6">
            <div className="space-y-2">
              <Label htmlFor="pixel-id">Meta Pixel ID</Label>
              <Input
                id="pixel-id"
                value={pixelId}
                onChange={(e) => handlePixelIdChange(e.target.value)}
                placeholder="123456789012345"
                aria-invalid={Boolean(pixelError)}
                className={pixelError ? 'border-destructive' : ''}
              />
              {pixelError && (
                <p className="text-sm font-medium text-destructive">{pixelError}</p>
              )}
            </div>

            {/* Inline status */}
            {status.kind !== 'idle' && (
              <div
                className={`flex items-center gap-2 rounded-md border p-3 text-sm ${
                  status.kind === 'saved'
                    ? 'border-green-500/30 bg-green-500/10 text-green-600 dark:text-green-400'
                    : status.kind === 'error'
                      ? 'border-destructive/30 bg-destructive/10 text-destructive'
                      : 'border-border bg-muted text-muted-foreground'
                }`}
              >
                {status.kind === 'saving' && <Loader2 className="h-4 w-4 animate-spin" />}
                {status.kind === 'saved' && <CheckCircle2 className="h-4 w-4" />}
                {status.kind === 'error' && <AlertCircle className="h-4 w-4" />}
                <span>
                  {status.kind === 'saving' && 'Saving settings...'}
                  {status.kind === 'saved' && 'Settings saved successfully'}
                  {status.kind === 'error' && `Cannot save: ${status.message}`}
                </span>
              </div>
            )}

            <div className="flex items-center justify-between rounded-lg border border-border p-4">
              <div className="space-y-1">
                <Label>Enable Meta Pixel</Label>
                <p className="text-sm text-muted-foreground">
                  Turn tracking on or off across the storefront
                </p>
              </div>
              <Switch checked={enabled} onCheckedChange={handleEnabledChange} />
            </div>

            <div>
              <h4 className="mb-3 text-sm font-medium text-card-foreground">Tracked Events</h4>
              <div className="grid gap-3 sm:grid-cols-2">
                {(Object.keys(events) as EventKey[]).map((key) => (
                  <div
                    key={key}
                    className="flex items-center justify-between rounded-lg border border-border p-3"
                  >
                    <Label className="cursor-pointer">{EVENT_LABELS[key]}</Label>
                    <Switch
                      checked={events[key]}
                      onCheckedChange={(checked) =>
                        setEvents((prev) => ({ ...prev, [key]: checked }))
                      }
                    />
                  </div>
                ))}
              </div>
            </div>

            {/* Test event result panel */}
            {testResult.status !== 'idle' && (
              <div
                className={`rounded-lg border p-4 ${
                  testResult.status === 'success'
                    ? 'border-green-500/30 bg-green-500/10'
                    : testResult.status === 'error'
                      ? 'border-destructive/30 bg-destructive/10'
                      : 'border-border bg-muted'
                }`}
              >
                <div className="flex items-start gap-2">
                  {testResult.status === 'pending' && (
                    <Loader2 className="mt-0.5 h-4 w-4 animate-spin text-muted-foreground" />
                  )}
                  {testResult.status === 'success' && (
                    <CheckCircle2 className="mt-0.5 h-4 w-4 text-green-600 dark:text-green-400" />
                  )}
                  {testResult.status === 'error' && (
                    <AlertCircle className="mt-0.5 h-4 w-4 text-destructive" />
                  )}
                  <div className="flex-1">
                    <p className="text-sm font-medium text-card-foreground">
                      {testResult.status === 'pending' && 'Sending test event...'}
                      {testResult.status === 'success' && 'Test event succeeded'}
                      {testResult.status === 'error' && 'Test event failed'}
                    </p>
                    {testResult.status !== 'pending' && (
                      <p className="mt-1 text-sm text-muted-foreground">{testResult.message}</p>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Save confirmation */}
      <AlertDialog open={showSaveDialog} onOpenChange={setShowSaveDialog}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Save tracking settings?</AlertDialogTitle>
            <AlertDialogDescription>
              This will overwrite the current Meta Pixel configuration for the storefront.
              {enabled
                ? ' Tracking will be ENABLED with the provided Pixel ID.'
                : ' Tracking will be DISABLED.'}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleSave}>Save changes</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Reset confirmation */}
      <AlertDialog open={showResetDialog} onOpenChange={setShowResetDialog}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Reset to defaults?</AlertDialogTitle>
            <AlertDialogDescription>
              This will clear the Pixel ID, disable tracking, and re-enable all default event
              toggles. You'll still need to click Save to persist the change.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleReset}>Reset</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </AdminLayout>
  );
}
