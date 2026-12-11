import { useEffect, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { supabase } from "@/integrations/supabase/client";
import { Skeleton } from "@/components/ui/skeleton";
import { formatDistanceToNow } from "date-fns";
import { getOrderCustomerDetails } from "@/lib/orderCustomer";
import { getOrderDisplayId } from "@/lib/orderId";
import { getOrderTotal } from "@/lib/orderAmounts";

interface Order {
  id: string;
  customer: string;
  email: string;
  product: string;
  amount: number;
  status: 'pending' | 'processing' | 'shipped' | 'delivered' | 'cancelled';
  date: string;
}

const statusStyles = {
  pending: "bg-warning/10 text-warning border-warning/20",
  processing: "bg-info/10 text-info border-info/20",
  shipped: "bg-accent/10 text-accent border-accent/20",
  delivered: "bg-success/10 text-success border-success/20",
  cancelled: "bg-destructive/10 text-destructive border-destructive/20",
};

export function RecentOrders() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchRecentOrders();
  }, []);

  const fetchRecentOrders = async () => {
    try {
      const { data: ordersData } = await supabase
        .from("orders")
        .select(`
          id,
          order_number,
          total,
          status,
          created_at,
          customer_name,
          customer_email,
          metadata
        `)
        .order("created_at", { ascending: false })
        .limit(5);

      if (ordersData) {
        const ordersWithItems = await Promise.all(
          ordersData.map(async (order) => {
            const customer = getOrderCustomerDetails(order);
            const { data: items } = await supabase
              .from("order_items")
              .select("name")
              .eq("order_id", order.id)
              .limit(1);

            return {
              id: getOrderDisplayId(order),
              customer: customer.name || "Unknown",
              email: customer.email || "N/A",
              product: items?.[0]?.name || "Multiple items",
              amount: getOrderTotal(order),
              status: (order.status || 'pending') as Order['status'],
              date: formatDistanceToNow(new Date(order.created_at!), { addSuffix: true }),
            };
          })
        );

        setOrders(ordersWithItems);
      }
    } catch (error) {
      console.error("Error fetching recent orders:", error);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="animate-slide-up rounded-xl border border-border bg-card shadow-sm" style={{ animationDelay: '300ms' }}>
        <div className="flex items-center justify-between border-b border-border px-6 py-4">
          <div>
            <Skeleton className="h-6 w-32 mb-2" />
            <Skeleton className="h-4 w-48" />
          </div>
        </div>
        <div className="p-6 space-y-4">
          {[...Array(5)].map((_, i) => (
            <Skeleton key={i} className="h-12 w-full" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="animate-slide-up rounded-xl border border-border bg-card shadow-sm" style={{ animationDelay: '300ms' }}>
      <div className="flex items-center justify-between border-b border-border px-6 py-4">
        <div>
          <h3 className="text-lg font-semibold text-card-foreground">Recent Orders</h3>
          <p className="text-sm text-muted-foreground">Latest customer orders and status</p>
        </div>
        <a 
          href="/orders" 
          className="text-sm font-medium text-accent hover:underline"
        >
          View all
        </a>
      </div>
      
      <div className="overflow-x-auto">
        {orders.length === 0 ? (
          <div className="p-6 text-center text-muted-foreground">
            No orders found
          </div>
        ) : (
          <table className="w-full">
            <thead>
              <tr className="border-b border-border">
                <th className="px-6 py-3 text-left text-xs font-medium uppercase tracking-wider text-muted-foreground">Order</th>
                <th className="px-6 py-3 text-left text-xs font-medium uppercase tracking-wider text-muted-foreground">Customer</th>
                <th className="px-6 py-3 text-left text-xs font-medium uppercase tracking-wider text-muted-foreground">Product</th>
                <th className="px-6 py-3 text-left text-xs font-medium uppercase tracking-wider text-muted-foreground">Amount</th>
                <th className="px-6 py-3 text-left text-xs font-medium uppercase tracking-wider text-muted-foreground">Status</th>
                <th className="px-6 py-3 text-left text-xs font-medium uppercase tracking-wider text-muted-foreground">Date</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {orders.map((order) => (
                <tr key={order.id} className="transition-colors hover:bg-muted/50">
                  <td className="whitespace-nowrap px-6 py-4">
                    <span className="font-medium text-card-foreground">{order.id}</span>
                  </td>
                  <td className="whitespace-nowrap px-6 py-4">
                    <div>
                      <p className="font-medium text-card-foreground">{order.customer}</p>
                      <p className="text-sm text-muted-foreground">{order.email}</p>
                    </div>
                  </td>
                  <td className="whitespace-nowrap px-6 py-4 text-sm text-muted-foreground">
                    {order.product}
                  </td>
                  <td className="whitespace-nowrap px-6 py-4">
                    <span className="font-medium text-card-foreground">৳{order.amount.toLocaleString()}</span>
                  </td>
                  <td className="whitespace-nowrap px-6 py-4">
                    <Badge 
                      variant="outline"
                      className={cn("capitalize", statusStyles[order.status])}
                    >
                      {order.status}
                    </Badge>
                  </td>
                  <td className="whitespace-nowrap px-6 py-4 text-sm text-muted-foreground">
                    {order.date}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
