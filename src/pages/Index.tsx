import { useEffect, useState } from "react";
import { DollarSign, ShoppingCart, Users, Package } from "lucide-react";
import { AdminLayout } from "@/components/admin/AdminLayout";
import { StatCard } from "@/components/admin/StatCard";
import { SalesChart } from "@/components/admin/SalesChart";
import { RecentOrders } from "@/components/admin/RecentOrders";
import { TopProducts } from "@/components/admin/TopProducts";
import { supabase } from "@/integrations/supabase/client";
import { getOrderTotal } from "@/lib/orderAmounts";
import { getCustomerMetrics } from "@/lib/customerMetrics";
import { useAuth } from "@/contexts/AuthContext";

interface DashboardStats {
  totalRevenue: number;
  totalOrders: number;
  totalCustomers: number;
  totalProducts: number;
  revenueChange: number;
  ordersChange: number;
  customersChange: number;
  productsChange: number;
}

const Index = () => {
  const { isManager } = useAuth();
  const [stats, setStats] = useState<DashboardStats>({
    totalRevenue: 0,
    totalOrders: 0,
    totalCustomers: 0,
    totalProducts: 0,
    revenueChange: 0,
    ordersChange: 0,
    customersChange: 0,
    productsChange: 0,
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchStats();
  }, []);

  const fetchStats = async () => {
    try {
      const now = new Date();
      const thisMonthStart = new Date(now.getFullYear(), now.getMonth(), 1);
      const lastMonthStart = new Date(now.getFullYear(), now.getMonth() - 1, 1);
      const lastMonthEnd = new Date(now.getFullYear(), now.getMonth(), 0);

      // Fetch orders
      const { data: allOrders } = await supabase
        .from("orders")
        .select("id, total, created_at, user_id, customer_name, customer_email, customer_mobile, metadata");
      
      const thisMonthOrders = allOrders?.filter(o => new Date(o.created_at!) >= thisMonthStart) || [];
      const lastMonthOrders = allOrders?.filter(o => {
        const date = new Date(o.created_at!);
        return date >= lastMonthStart && date <= lastMonthEnd;
      }) || [];

      const thisMonthRevenue = thisMonthOrders.reduce((sum, o) => sum + getOrderTotal(o), 0);
      const lastMonthRevenue = lastMonthOrders.reduce((sum, o) => sum + getOrderTotal(o), 0);

      // Include guest customers from orders as well as registered profiles.
      const { data: customerProfiles, error: profilesError } = await supabase
        .from("profiles")
        .select("id, user_id, created_at");

      if (profilesError) {
        console.error("Failed to load customer profiles for dashboard metrics:", profilesError);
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

      // Calculate changes
      const revenueChange = lastMonthRevenue > 0 
        ? ((thisMonthRevenue - lastMonthRevenue) / lastMonthRevenue) * 100 
        : 0;
      const ordersChange = lastMonthOrders.length > 0 
        ? ((thisMonthOrders.length - lastMonthOrders.length) / lastMonthOrders.length) * 100 
        : 0;
      const customersChange = customerMetrics.previousCustomers > 0
        ? ((customerMetrics.totalCustomers - customerMetrics.previousCustomers) / customerMetrics.previousCustomers) * 100
        : customerMetrics.totalCustomers > 0 ? 100 : 0;
      const productsChange = (lastMonthProducts || 0) > 0 
        ? (((totalProducts || 0) - (lastMonthProducts || 0)) / (lastMonthProducts || 1)) * 100 
        : 0;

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
      console.error("Error fetching stats:", error);
    } finally {
      setLoading(false);
    }
  };

  const statCards = [
    {
      title: "Total Revenue",
      value: `৳${stats.totalRevenue.toLocaleString()}`,
      change: stats.revenueChange,
      changeLabel: "vs last month",
      icon: DollarSign,
      iconColor: "bg-accent/10 text-accent",
      href: "/orders",
    },
    {
      title: "Total Orders",
      value: stats.totalOrders.toLocaleString(),
      change: stats.ordersChange,
      changeLabel: "vs last month",
      icon: ShoppingCart,
      iconColor: "bg-info/10 text-info",
      href: "/orders",
    },
    {
      title: "Total Customers",
      value: stats.totalCustomers.toLocaleString(),
      change: stats.customersChange,
      changeLabel: "vs last month",
      icon: Users,
      iconColor: "bg-chart-3/10 text-chart-3",
      href: "/customers",
    },
    {
      title: "Total Products",
      value: stats.totalProducts.toLocaleString(),
      change: stats.productsChange,
      changeLabel: "vs last month",
      icon: Package,
      iconColor: "bg-warning/10 text-warning",
      href: "/products",
    },
  ];

  return (
    <AdminLayout>
      <div className="mb-8">
        <h1 className="text-2xl font-semibold text-foreground">Dashboard</h1>
        <p className="text-muted-foreground">Welcome back! Here's what's happening with your store.</p>
      </div>

      <div className={`mb-8 grid gap-6 sm:grid-cols-2 ${isManager ? 'lg:grid-cols-3' : 'lg:grid-cols-4'}`}>
        {statCards
          .filter((stat) => !isManager || stat.title !== "Total Products")
          .map((stat, index) => (
          <StatCard key={stat.title} {...stat} delay={index * 50} />
        ))}
      </div>

      <div className="mb-8">
        <SalesChart />
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <RecentOrders />
        </div>
        <div>
          <TopProducts />
        </div>
      </div>
    </AdminLayout>
  );
};

export default Index;
