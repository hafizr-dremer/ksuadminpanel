import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Skeleton } from "@/components/ui/skeleton";
import { Package } from "lucide-react";
import { toFiniteNumber } from "@/lib/orderAmounts";

interface Product {
  id: string;
  name: string;
  category: string;
  sales: number;
  revenue: number;
  image: string | null;
}

export function TopProducts() {
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchTopProducts();
  }, []);

  const fetchTopProducts = async () => {
    try {
      // Fetch order items with product info to calculate sales
      const { data: orderItems } = await supabase
        .from("order_items")
        .select("product_id, name, qty, unit_price, total");

      // Aggregate sales by product
      const productSales: Record<string, { name: string; sales: number; revenue: number }> = {};

      orderItems?.forEach(item => {
        if (item.product_id) {
          if (!productSales[item.product_id]) {
            productSales[item.product_id] = {
              name: item.name || "Unknown",
              sales: 0,
              revenue: 0,
            };
          }
          const quantity = toFiniteNumber(item.qty) ?? 0;
          const lineTotal = toFiniteNumber(item.total)
            ?? (toFiniteNumber(item.unit_price) ?? 0) * quantity;
          productSales[item.product_id].sales += quantity;
          productSales[item.product_id].revenue += lineTotal;
        }
      });

      // Get product details
      const productIds = Object.keys(productSales);
      
      if (productIds.length === 0) {
        // If no sales, just show top products by stock
        const { data: allProducts } = await supabase
          .from("products")
          .select("id, name, category, image_url")
          .eq("is_active", true)
          .limit(5);

        setProducts(
          allProducts?.map(p => ({
            id: p.id,
            name: p.name || "Unnamed",
            category: p.category || "General",
            sales: 0,
            revenue: 0,
            image: p.image_url,
          })) || []
        );
      } else {
        const { data: productDetails } = await supabase
          .from("products")
          .select("id, name, category, image_url")
          .in("id", productIds);

        const productDetailsById = new Map((productDetails || []).map(product => [product.id, product]));
        const topProducts = productIds
          .map(id => {
            const product = productDetailsById.get(id);
            const sales = productSales[id];

            return {
              id,
              name: product?.name || sales.name || "Unnamed",
              category: product?.category || "General",
              sales: sales.sales,
              revenue: sales.revenue,
              image: product?.image_url || null,
            };
          })
          .sort((a, b) => b.sales - a.sales)
          .slice(0, 5) || [];

        setProducts(topProducts);
      }
    } catch (error) {
      console.error("Error fetching top products:", error);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="animate-slide-up rounded-xl border border-border bg-card p-6 shadow-sm" style={{ animationDelay: '400ms' }}>
        <Skeleton className="h-6 w-32 mb-2" />
        <Skeleton className="h-4 w-48 mb-6" />
        <div className="space-y-4">
          {[...Array(5)].map((_, i) => (
            <Skeleton key={i} className="h-16 w-full" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="animate-slide-up rounded-xl border border-border bg-card p-6 shadow-sm" style={{ animationDelay: '400ms' }}>
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h3 className="text-lg font-semibold text-card-foreground">Top Products</h3>
          <p className="text-sm text-muted-foreground">Best selling products</p>
        </div>
        <a 
          href="/products" 
          className="text-sm font-medium text-accent hover:underline"
        >
          View all
        </a>
      </div>
      
      <div className="space-y-4">
        {products.length === 0 ? (
          <div className="text-center text-muted-foreground py-4">
            No products found
          </div>
        ) : (
          products.map((product, index) => (
            <div 
              key={product.id} 
              className="flex items-center gap-4 rounded-lg p-3 transition-colors hover:bg-muted/50"
            >
              <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-muted overflow-hidden">
                {product.image ? (
                  <img 
                    src={product.image} 
                    alt={product.name}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <Package className="h-6 w-6 text-muted-foreground" />
                )}
              </div>
              <div className="flex-1 min-w-0">
                <p className="truncate font-medium text-card-foreground">{product.name}</p>
                <p className="text-sm text-muted-foreground">{product.category}</p>
              </div>
              <div className="text-right">
                <p className="font-medium text-card-foreground">${product.revenue.toLocaleString()}</p>
                <p className="text-sm text-muted-foreground">{product.sales} sales</p>
              </div>
              <div className="flex h-8 w-8 items-center justify-center rounded-full bg-muted text-sm font-medium text-muted-foreground">
                {index + 1}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
