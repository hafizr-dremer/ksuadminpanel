import { useState, useEffect, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';

interface ProductViewStats {
  productId: string;
  productName: string;
  totalViews: number;
  viewsToday: number;
  viewsThisMonth: number;
}

interface DailyViewData {
  date: string;
  views: number;
}

interface ProductViewsAnalytics {
  totalViews: number;
  viewsToday: number;
  viewsLast7Days: number;
  topProducts: { name: string; views: number }[];
  productStats: ProductViewStats[];
  dailyData: DailyViewData[];
  loading: boolean;
  error: string | null;
  refetch: () => void;
}

interface UseProductViewsAnalyticsOptions {
  startDate?: Date;
  endDate?: Date;
}

export function useProductViewsAnalytics(options?: UseProductViewsAnalyticsOptions): ProductViewsAnalytics {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [totalViews, setTotalViews] = useState(0);
  const [viewsToday, setViewsToday] = useState(0);
  const [viewsLast7Days, setViewsLast7Days] = useState(0);
  const [topProducts, setTopProducts] = useState<{ name: string; views: number }[]>([]);
  const [productStats, setProductStats] = useState<ProductViewStats[]>([]);
  const [dailyData, setDailyData] = useState<DailyViewData[]>([]);

  const fetchAnalytics = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);

      const now = new Date();
      const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).toISOString();
      const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000).toISOString();
      const monthStart = new Date(now.getFullYear(), now.getMonth(), 1).toISOString();

      // Build query with date filters
      let query = supabase
        .from('product_views')
        .select('id, product_id, created_at');

      if (options?.startDate) {
        query = query.gte('created_at', options.startDate.toISOString());
      }
      if (options?.endDate) {
        query = query.lte('created_at', options.endDate.toISOString());
      }

      const { data: allViews, error: viewsError } = await query;

      if (viewsError) throw viewsError;

      // Fetch products for names
      const { data: products, error: productsError } = await supabase
        .from('products')
        .select('id, name');

      if (productsError) throw productsError;

      const productMap = new Map(products?.map(p => [p.id, p.name || 'Unnamed Product']) || []);

      // Calculate totals
      const total = allViews?.length || 0;
      const today = allViews?.filter(v => v.created_at >= todayStart).length || 0;
      const last7 = allViews?.filter(v => v.created_at >= sevenDaysAgo).length || 0;

      setTotalViews(total);
      setViewsToday(today);
      setViewsLast7Days(last7);

      // Calculate per-product stats
      const productViewCounts: Record<string, { total: number; today: number; month: number }> = {};
      
      allViews?.forEach(view => {
        const pid = view.product_id;
        if (!productViewCounts[pid]) {
          productViewCounts[pid] = { total: 0, today: 0, month: 0 };
        }
        productViewCounts[pid].total++;
        if (view.created_at >= todayStart) {
          productViewCounts[pid].today++;
        }
        if (view.created_at >= monthStart) {
          productViewCounts[pid].month++;
        }
      });

      // Build product stats array
      const stats: ProductViewStats[] = Object.entries(productViewCounts)
        .map(([productId, counts]) => ({
          productId,
          productName: productMap.get(productId) || 'Unknown Product',
          totalViews: counts.total,
          viewsToday: counts.today,
          viewsThisMonth: counts.month,
        }))
        .sort((a, b) => b.totalViews - a.totalViews);

      setProductStats(stats);

      // Top 5 products
      const top5 = stats.slice(0, 5).map(s => ({
        name: s.productName,
        views: s.totalViews,
      }));
      setTopProducts(top5);

      // Daily data for the selected range or last 30 days
      const dailyMap: Record<string, number> = {};
      const rangeStart = options?.startDate || new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
      const rangeEnd = options?.endDate || now;
      const daysDiff = Math.ceil((rangeEnd.getTime() - rangeStart.getTime()) / (24 * 60 * 60 * 1000));
      
      for (let i = 0; i <= daysDiff; i++) {
        const date = new Date(rangeStart.getTime() + i * 24 * 60 * 60 * 1000);
        const dateStr = date.toISOString().split('T')[0];
        dailyMap[dateStr] = 0;
      }

      allViews?.forEach(view => {
        const dateStr = view.created_at.split('T')[0];
        if (dailyMap[dateStr] !== undefined) {
          dailyMap[dateStr]++;
        }
      });

      const daily = Object.entries(dailyMap)
        .map(([date, views]) => ({ date, views }))
        .sort((a, b) => a.date.localeCompare(b.date));

      setDailyData(daily);

    } catch (err) {
      console.error('Error fetching product views analytics:', err);
      setError(err instanceof Error ? err.message : 'Failed to fetch analytics');
    } finally {
      setLoading(false);
    }
  }, [options?.startDate, options?.endDate]);

  useEffect(() => {
    fetchAnalytics();
  }, [fetchAnalytics]);

  return {
    totalViews,
    viewsToday,
    viewsLast7Days,
    topProducts,
    productStats,
    dailyData,
    loading,
    error,
    refetch: fetchAnalytics,
  };
}
