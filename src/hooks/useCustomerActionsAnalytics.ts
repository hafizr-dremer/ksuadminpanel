import { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';

interface ActionStats {
  actionType: string;
  count: number;
  percentChange: number;
}

interface HourlyActivity {
  hour: string;
  actions: number;
}

interface CustomerActionsAnalytics {
  totalActions: number;
  uniqueSessions: number;
  actionBreakdown: ActionStats[];
  hourlyActivity: HourlyActivity[];
  topPages: { page: string; views: number }[];
  loading: boolean;
  error: string | null;
  refetch: () => void;
}

export function useCustomerActionsAnalytics(startDate?: Date, endDate?: Date): CustomerActionsAnalytics {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [totalActions, setTotalActions] = useState(0);
  const [uniqueSessions, setUniqueSessions] = useState(0);
  const [actionBreakdown, setActionBreakdown] = useState<ActionStats[]>([]);
  const [hourlyActivity, setHourlyActivity] = useState<HourlyActivity[]>([]);
  const [topPages, setTopPages] = useState<{ page: string; views: number }[]>([]);

  const fetchAnalytics = async () => {
    try {
      setLoading(true);
      setError(null);

      // Use type assertion since customer_actions table was just created
      let query = (supabase.from('customer_actions') as any).select('*');

      if (startDate) {
        query = query.gte('created_at', startDate.toISOString());
      }
      if (endDate) {
        query = query.lte('created_at', endDate.toISOString());
      }

      const { data: actions, error: actionsError } = await query;

      if (actionsError) throw actionsError;

      if (!actions || actions.length === 0) {
        setTotalActions(0);
        setUniqueSessions(0);
        setActionBreakdown([]);
        setHourlyActivity([]);
        setTopPages([]);
        return;
      }

      // Total actions
      setTotalActions(actions.length);

      // Unique sessions
      const sessions = new Set(actions.map(a => a.session_id));
      setUniqueSessions(sessions.size);

      // Action breakdown
      const actionCounts: Record<string, number> = {};
      actions.forEach(action => {
        actionCounts[action.action_type] = (actionCounts[action.action_type] || 0) + 1;
      });

      const breakdown = Object.entries(actionCounts)
        .map(([actionType, count]) => ({
          actionType,
          count,
          percentChange: 0, // Would need previous period data to calculate
        }))
        .sort((a, b) => b.count - a.count);
      setActionBreakdown(breakdown);

      // Hourly activity (last 24 hours)
      const hourlyMap: Record<string, number> = {};
      for (let i = 0; i < 24; i++) {
        const hour = i.toString().padStart(2, '0') + ':00';
        hourlyMap[hour] = 0;
      }

      actions.forEach(action => {
        const hour = new Date(action.created_at).getHours();
        const hourStr = hour.toString().padStart(2, '0') + ':00';
        if (hourlyMap[hourStr] !== undefined) {
          hourlyMap[hourStr]++;
        }
      });

      const hourly = Object.entries(hourlyMap)
        .map(([hour, actionCount]) => ({ hour, actions: actionCount }));
      setHourlyActivity(hourly);

      // Top pages
      const pageCounts: Record<string, number> = {};
      actions
        .filter(a => a.page_url)
        .forEach(action => {
          const page = action.page_url || '/';
          pageCounts[page] = (pageCounts[page] || 0) + 1;
        });

      const pages = Object.entries(pageCounts)
        .map(([page, views]) => ({ page, views }))
        .sort((a, b) => b.views - a.views)
        .slice(0, 10);
      setTopPages(pages);

    } catch (err) {
      console.error('Error fetching customer actions:', err);
      setError(err instanceof Error ? err.message : 'Failed to fetch analytics');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAnalytics();
  }, [startDate, endDate]);

  return {
    totalActions,
    uniqueSessions,
    actionBreakdown,
    hourlyActivity,
    topPages,
    loading,
    error,
    refetch: fetchAnalytics,
  };
}
