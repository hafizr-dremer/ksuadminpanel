import { useEffect, useState } from 'react';
import { AdminLayout } from '@/components/admin/AdminLayout';
import { StatCard } from '@/components/admin/StatCard';
import { DollarSign, ShoppingCart, Users, Package } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { getOrderTotal } from '@/lib/orderAmounts';
import { getCustomerMetrics } from '@/lib/customerMetrics';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, BarChart, Bar, PieChart, Pie, Cell } from 'recharts';

const COLORS = ['hsl(160, 84%, 39%)', 'hsl(199, 89%, 48%)', 'hsl(280, 65%, 60%)', 'hsl(43, 96%, 56%)', 'hsl(0, 84%, 60%)'];
const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

interface MonthlyData {
  name: string;
  revenue: number;
  orders: number;
}

interface CategoryData {
  name: string;
  value: number;
}

interface AnalyticsStats {
  totalRevenue: number;
  totalOrders: number;
  totalCustomers: number;
  totalProducts: number;
  revenueChange: number;
  ordersChange: number;
  customersChange: number;
  productsChange: number;
}

export default function Analytics() {
  const [stats, setStats] = useState<AnalyticsStats>({
    totalRevenue: 0,
    totalOrders: 0,
    totalCustomers: 0,
    totalProducts: 0,
    revenueChange: 0,
    ordersChange: 0,
    customersChange: 0,
    productsChange: 0
  });
  const [monthlyData, setMonthlyData] = useState<MonthlyData[]>([]);
  const [categoryData, setCategoryData] = useState<CategoryData[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchAnalytics();
  }, []);

  const fetchAnalytics = async () => {
    try {
      const now = new Date();
      const thisMonthStart = new Date(now.getFullYear(), now.getMonth(), 1);
      const lastMonthStart = new Date(now.getFullYear(), now.getMonth() - 1, 1);
      const lastMonthEnd = new Date(now.getFullYear(), now.getMonth(), 0);
      const startOfYear = new Date(now.getFullYear(), 0, 1);

      // Fetch all orders
      const { data: allOrders } = await supabase
        .from('orders')
        .select('id, total, created_at, user_id, customer_name, customer_email, customer_mobile, metadata');
      
      // Calculate monthly data for charts
      const monthlyMap: Record<number, { revenue: number; orders: number }> = {};
      for (let i = 0; i <= now.getMonth(); i++) {
        monthlyMap[i] = { revenue: 0, orders: 0 };
      }
      
      allOrders?.forEach(order => {
        if (order.created_at) {
          const orderDate = new Date(order.created_at);
          if (orderDate >= startOfYear) {
            const month = orderDate.getMonth();
            if (monthlyMap[month]) {
              monthlyMap[month].revenue += getOrderTotal(order);
              monthlyMap[month].orders += 1;
            }
          }
        }
      });

      const chartData: MonthlyData[] = Object.entries(monthlyMap).map(([month, values]) => ({
        name: monthNames[parseInt(month)],
        revenue: values.revenue,
        orders: values.orders,
      }));
      setMonthlyData(chartData);

      // Calculate this month vs last month stats
      const thisMonthOrders = allOrders?.filter(o => o.created_at && new Date(o.created_at) >= thisMonthStart) || [];
      const lastMonthOrders = allOrders?.filter(o => {
        if (!o.created_at) return false;
        const date = new Date(o.created_at);
        return date >= lastMonthStart && date <= lastMonthEnd;
      }) || [];

      const thisMonthRevenue = thisMonthOrders.reduce((sum, o) => sum + getOrderTotal(o), 0);
      const lastMonthRevenue = lastMonthOrders.reduce((sum, o) => sum + getOrderTotal(o), 0);

      // Include guest customers from orders as well as registered profiles.
      const { data: customerProfiles, error: profilesError } = await supabase
        .from("profiles")
        .select("id, user_id, created_at");

      if (profilesError) {
        console.error("Failed to load customer profiles for analytics:", profilesError);
      }

      const customerMetrics = getCustomerMetrics(
        allOrders || [],
        customerProfiles || [],
        thisMonthStart,
      );

      // Fetch products
      const { count: totalProducts } = await supabase.from("products").select("*", { count: "exact", head: true });
      const { count: lastMonthProducts } = await supabase
        .from("products")
        .select("*", { count: "exact", head: true })
        .lt("created_at", thisMonthStart.toISOString());

      // Fetch categories for pie chart
      const { data: products } = await supabase.from('products').select('category');
      const categoryCount: Record<string, number> = {};
      products?.forEach(p => {
        const cat = p.category || 'Other';
        categoryCount[cat] = (categoryCount[cat] || 0) + 1;
      });
      
      const totalProductsInCategories = Object.values(categoryCount).reduce((a, b) => a + b, 0);
      const categoryChartData: CategoryData[] = Object.entries(categoryCount)
        .map(([name, count]) => ({
          name,
          value: totalProductsInCategories > 0 ? Math.round((count / totalProductsInCategories) * 100) : 0
        }))
        .sort((a, b) => b.value - a.value)
        .slice(0, 5);
      
      setCategoryData(categoryChartData.length > 0 ? categoryChartData : [{ name: 'No Data', value: 100 }]);

      // Calculate changes
      const revenueChange = lastMonthRevenue > 0 
        ? ((thisMonthRevenue - lastMonthRevenue) / lastMonthRevenue) * 100 
        : thisMonthRevenue > 0 ? 100 : 0;
      const ordersChange = lastMonthOrders.length > 0 
        ? ((thisMonthOrders.length - lastMonthOrders.length) / lastMonthOrders.length) * 100 
        : thisMonthOrders.length > 0 ? 100 : 0;
      const customersChange = customerMetrics.previousCustomers > 0
        ? ((customerMetrics.totalCustomers - customerMetrics.previousCustomers) / customerMetrics.previousCustomers) * 100
        : customerMetrics.totalCustomers > 0 ? 100 : 0;
      const productsChange = (lastMonthProducts || 0) > 0 
        ? (((totalProducts || 0) - (lastMonthProducts || 0)) / (lastMonthProducts || 1)) * 100 
        : (totalProducts || 0) > 0 ? 100 : 0;

      setStats({
        totalRevenue: allOrders?.reduce((sum, o) => sum + getOrderTotal(o), 0) || 0,
        totalOrders: allOrders?.length || 0,
        totalCustomers: customerMetrics.totalCustomers,
        totalProducts: totalProducts || 0,
        revenueChange: Math.round(revenueChange * 10) / 10,
        ordersChange: Math.round(ordersChange * 10) / 10,
        customersChange: Math.round(customersChange * 10) / 10,
        productsChange: Math.round(productsChange * 10) / 10,
      });
    } catch (error) {
      console.error('Error fetching analytics:', error);
    } finally {
      setLoading(false);
    }
  };

  const statsCards = [
    { title: 'Total Revenue', value: `৳${stats.totalRevenue.toLocaleString()}`, change: stats.revenueChange, changeLabel: 'vs last month', icon: DollarSign, iconColor: 'bg-accent/10 text-accent' },
    { title: 'Total Orders', value: stats.totalOrders.toString(), change: stats.ordersChange, changeLabel: 'vs last month', icon: ShoppingCart, iconColor: 'bg-info/10 text-info' },
    { title: 'Total Customers', value: stats.totalCustomers.toString(), change: stats.customersChange, changeLabel: 'vs last month', icon: Users, iconColor: 'bg-chart-3/10 text-chart-3' },
    { title: 'Total Products', value: stats.totalProducts.toString(), change: stats.productsChange, changeLabel: 'vs last month', icon: Package, iconColor: 'bg-warning/10 text-warning' },
  ];

  return (
    <AdminLayout>
      <div className="mb-8">
        <h1 className="text-2xl font-semibold text-foreground">Analytics</h1>
        <p className="text-muted-foreground">Track your store performance</p>
      </div>

      {loading ? (
        <div className="flex h-64 items-center justify-center">
          <div className="h-8 w-8 animate-spin rounded-full border-4 border-accent border-t-transparent" />
        </div>
      ) : (
        <>
          <div className="mb-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {statsCards.map((stat, index) => (
              <StatCard key={stat.title} {...stat} delay={index * 50} />
            ))}
          </div>

          <div className="mb-8 grid gap-6 lg:grid-cols-2">
            <div className="rounded-xl border border-border bg-card p-6 shadow-sm">
              <h3 className="mb-6 text-lg font-semibold text-card-foreground">Revenue Trend</h3>
              <div className="h-[300px]">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={monthlyData}>
                    <defs>
                      <linearGradient id="revenueGradient" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="hsl(160, 84%, 39%)" stopOpacity={0.3} />
                        <stop offset="95%" stopColor="hsl(160, 84%, 39%)" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="hsl(214, 32%, 91%)" vertical={false} />
                    <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fill: 'hsl(215, 16%, 47%)', fontSize: 12 }} />
                    <YAxis axisLine={false} tickLine={false} tick={{ fill: 'hsl(215, 16%, 47%)', fontSize: 12 }} tickFormatter={(v) => `৳${v / 1000}k`} />
                    <Tooltip formatter={(value: number) => [`৳${value.toLocaleString()}`, 'Revenue']} />
                    <Area type="monotone" dataKey="revenue" stroke="hsl(160, 84%, 39%)" strokeWidth={2} fill="url(#revenueGradient)" />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="rounded-xl border border-border bg-card p-6 shadow-sm">
              <h3 className="mb-6 text-lg font-semibold text-card-foreground">Orders by Month</h3>
              <div className="h-[300px]">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={monthlyData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="hsl(214, 32%, 91%)" vertical={false} />
                    <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fill: 'hsl(215, 16%, 47%)', fontSize: 12 }} />
                    <YAxis axisLine={false} tickLine={false} tick={{ fill: 'hsl(215, 16%, 47%)', fontSize: 12 }} />
                    <Tooltip formatter={(value: number) => [value, 'Orders']} />
                    <Bar dataKey="orders" fill="hsl(199, 89%, 48%)" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-border bg-card p-6 shadow-sm">
            <h3 className="mb-6 text-lg font-semibold text-card-foreground">Products by Category</h3>
            <div className="flex items-center justify-center">
              <div className="h-[300px] w-full max-w-md">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={categoryData}
                      cx="50%"
                      cy="50%"
                      innerRadius={60}
                      outerRadius={100}
                      paddingAngle={5}
                      dataKey="value"
                    >
                      {categoryData.map((_, index) => (
                        <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip formatter={(value: number) => [`${value}%`, 'Percentage']} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="space-y-2">
                {categoryData.map((item, index) => (
                  <div key={item.name} className="flex items-center gap-2">
                    <div className="h-3 w-3 rounded-full" style={{ backgroundColor: COLORS[index % COLORS.length] }} />
                    <span className="text-sm text-muted-foreground">{item.name}: {item.value}%</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </>
      )}
    </AdminLayout>
  );
}