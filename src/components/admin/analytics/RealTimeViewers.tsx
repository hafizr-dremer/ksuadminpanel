import { useEffect, useState } from 'react';
import { Users, Activity } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent } from '@/components/ui/card';

export function RealTimeViewers() {
  const [activeViewers, setActiveViewers] = useState(0);
  const [recentActions, setRecentActions] = useState(0);

  useEffect(() => {
    fetchRealTimeStats();
    // Refresh every 30 seconds
    const interval = setInterval(fetchRealTimeStats, 30000);
    return () => clearInterval(interval);
  }, []);

  const fetchRealTimeStats = async () => {
    const fiveMinutesAgo = new Date(Date.now() - 5 * 60 * 1000).toISOString();
    const oneHourAgo = new Date(Date.now() - 60 * 60 * 1000).toISOString();

    // Get unique sessions in last 5 minutes (active viewers)
    const { data: viewsData } = await supabase
      .from('product_views')
      .select('id')
      .gte('created_at', fiveMinutesAgo);

    // Get actions in last hour
    const { data: actionsData } = await supabase
      .from('customer_actions')
      .select('id')
      .gte('created_at', oneHourAgo);

    setActiveViewers(viewsData?.length || 0);
    setRecentActions(actionsData?.length || 0);
  };

  return (
    <div className="flex items-center gap-4">
      <Card className="border-accent/30 bg-accent/5">
        <CardContent className="flex items-center gap-3 p-3">
          <div className="relative">
            <Users className="h-5 w-5 text-accent" />
            <span className="absolute -right-1 -top-1 h-2 w-2 animate-pulse rounded-full bg-accent" />
          </div>
          <div>
            <p className="text-xs text-muted-foreground">Viewing Now</p>
            <p className="text-lg font-semibold">{activeViewers}</p>
          </div>
        </CardContent>
      </Card>

      <Card className="border-chart-3/30 bg-chart-3/5">
        <CardContent className="flex items-center gap-3 p-3">
          <Activity className="h-5 w-5 text-chart-3" />
          <div>
            <p className="text-xs text-muted-foreground">Actions (1hr)</p>
            <p className="text-lg font-semibold">{recentActions}</p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
