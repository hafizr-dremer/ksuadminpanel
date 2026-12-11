import { useEffect, useState } from 'react';
import { AdminLayout } from '@/components/admin/AdminLayout';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';
import { Switch } from '@/components/ui/switch';
import { Bell } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';

const SETTING_KEY = 'notification_preferences';
const DEFAULT_NOTIFICATIONS = {
  email: true,
  orders: true,
};

export default function NotificationSettings() {
  const [notifications, setNotifications] = useState(DEFAULT_NOTIFICATIONS);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const { toast } = useToast();

  useEffect(() => {
    const fetchNotifications = async () => {
      const { data, error } = await supabase
        .from('site_settings')
        .select('value')
        .eq('key', SETTING_KEY)
        .maybeSingle();

      if (error) {
        toast({ title: 'Error', description: error.message, variant: 'destructive' });
      } else if (data?.value && typeof data.value === 'object' && !Array.isArray(data.value)) {
        const saved = data.value.value;
        if (saved && typeof saved === 'object' && !Array.isArray(saved)) {
          setNotifications({
            email: typeof saved.email === 'boolean' ? saved.email : DEFAULT_NOTIFICATIONS.email,
            orders: typeof saved.orders === 'boolean' ? saved.orders : DEFAULT_NOTIFICATIONS.orders,
          });
        }
      }
      setLoading(false);
    };

    void fetchNotifications();
  }, [toast]);

  const handleSave = async () => {
    setSaving(true);
    const { error } = await supabase
      .from('site_settings')
      .upsert({ key: SETTING_KEY, value: { value: notifications } }, { onConflict: 'key' });

    if (error) {
      toast({ title: 'Error', description: error.message, variant: 'destructive' });
    } else {
      toast({ title: 'Success', description: 'Notification preferences saved' });
    }
    setSaving(false);
  };

  return (
    <AdminLayout>
      <div className="mb-8">
        <h1 className="text-2xl font-semibold text-foreground">Notification Settings</h1>
        <p className="text-muted-foreground">Choose which store notifications you receive</p>
      </div>

      <Card>
        <CardHeader>
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-info/10">
              <Bell className="h-5 w-5 text-info" />
            </div>
            <div>
              <CardTitle>Notification Preferences</CardTitle>
              <CardDescription>Choose what notifications you want to receive</CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-4">
            {loading ? (
              <div className="flex h-24 items-center justify-center">
                <div className="h-8 w-8 animate-spin rounded-full border-4 border-accent border-t-transparent" />
              </div>
            ) : (
              <>
                <div className="flex items-center justify-between">
                  <div>
                    <p className="font-medium text-foreground">Email Notifications</p>
                    <p className="text-sm text-muted-foreground">Receive updates via email</p>
                  </div>
                  <Switch
                    checked={notifications.email}
                    onCheckedChange={(checked) => setNotifications({ ...notifications, email: checked })}
                  />
                </div>
                <Separator />
                <div className="flex items-center justify-between">
                  <div>
                    <p className="font-medium text-foreground">Order Updates</p>
                    <p className="text-sm text-muted-foreground">Get notified about order status changes</p>
                  </div>
                  <Switch
                    checked={notifications.orders}
                    onCheckedChange={(checked) => setNotifications({ ...notifications, orders: checked })}
                  />
                </div>
              </>
            )}
          </div>
          <div className="flex justify-end pt-2">
            <Button onClick={handleSave} variant="outline" disabled={loading || saving}>
              {saving ? 'Saving...' : 'Save Preferences'}
            </Button>
          </div>
        </CardContent>
      </Card>
    </AdminLayout>
  );
}
