import { AdminLayout } from '@/components/admin/AdminLayout';
import { ProductViewsAnalytics as ProductViewsAnalyticsComponent } from '@/components/admin/ProductViewsAnalytics';

export default function ProductViewsAnalyticsPage() {
  return (
    <AdminLayout>
      <div className="mb-8">
        <h1 className="text-2xl font-semibold text-foreground">Product Views Analytics</h1>
        <p className="text-muted-foreground">Track how customers discover and view your products</p>
      </div>
      <ProductViewsAnalyticsComponent />
    </AdminLayout>
  );
}
