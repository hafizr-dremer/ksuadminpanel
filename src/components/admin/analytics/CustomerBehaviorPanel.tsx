import { MousePointer, Users, FileText, ShoppingCart, Search, Eye } from 'lucide-react';
import { useCustomerActionsAnalytics } from '@/hooks/useCustomerActionsAnalytics';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';

interface CustomerBehaviorPanelProps {
  startDate?: Date;
  endDate?: Date;
}

const actionIcons: Record<string, typeof MousePointer> = {
  page_view: Eye,
  product_click: MousePointer,
  add_to_cart: ShoppingCart,
  search: Search,
  checkout_start: ShoppingCart,
};

const actionLabels: Record<string, string> = {
  page_view: 'Page Views',
  product_click: 'Product Clicks',
  add_to_cart: 'Add to Cart',
  search: 'Searches',
  checkout_start: 'Checkout Started',
};

export function CustomerBehaviorPanel({ startDate, endDate }: CustomerBehaviorPanelProps) {
  const {
    totalActions,
    uniqueSessions,
    actionBreakdown,
    hourlyActivity,
    topPages,
    loading,
    error,
  } = useCustomerActionsAnalytics(startDate, endDate);

  if (loading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-accent border-t-transparent" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-lg border border-destructive/50 bg-destructive/10 p-4 text-destructive">
        Error loading customer behavior: {error}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Summary Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardContent className="flex items-center gap-4 p-4">
            <div className="rounded-lg bg-accent/10 p-3">
              <MousePointer className="h-5 w-5 text-accent" />
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Total Actions</p>
              <p className="text-2xl font-bold">{totalActions.toLocaleString()}</p>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="flex items-center gap-4 p-4">
            <div className="rounded-lg bg-chart-3/10 p-3">
              <Users className="h-5 w-5 text-chart-3" />
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Unique Sessions</p>
              <p className="text-2xl font-bold">{uniqueSessions.toLocaleString()}</p>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="flex items-center gap-4 p-4">
            <div className="rounded-lg bg-warning/10 p-3">
              <FileText className="h-5 w-5 text-warning" />
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Top Pages</p>
              <p className="text-2xl font-bold">{topPages.length}</p>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="flex items-center gap-4 p-4">
            <div className="rounded-lg bg-info/10 p-3">
              <ShoppingCart className="h-5 w-5 text-info" />
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Action Types</p>
              <p className="text-2xl font-bold">{actionBreakdown.length}</p>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Charts Section */}
      <div className="grid gap-6 lg:grid-cols-2">
        {/* Hourly Activity */}
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Activity by Hour</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-[250px]">
              {hourlyActivity.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={hourlyActivity}>
                    <CartesianGrid strokeDasharray="3 3" stroke="hsl(214, 32%, 91%)" vertical={false} />
                    <XAxis 
                      dataKey="hour" 
                      axisLine={false} 
                      tickLine={false}
                      tick={{ fill: 'hsl(215, 16%, 47%)', fontSize: 10 }}
                      interval={2}
                    />
                    <YAxis axisLine={false} tickLine={false} tick={{ fill: 'hsl(215, 16%, 47%)', fontSize: 12 }} />
                    <Tooltip />
                    <Bar dataKey="actions" fill="hsl(199, 89%, 48%)" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              ) : (
                <div className="flex h-full items-center justify-center text-muted-foreground">
                  No activity data available
                </div>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Action Breakdown */}
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Action Breakdown</CardTitle>
          </CardHeader>
          <CardContent>
            {actionBreakdown.length > 0 ? (
              <div className="space-y-3">
                {actionBreakdown.map((action) => {
                  const Icon = actionIcons[action.actionType] || MousePointer;
                  const label = actionLabels[action.actionType] || action.actionType;
                  const percentage = totalActions > 0 ? (action.count / totalActions) * 100 : 0;
                  
                  return (
                    <div key={action.actionType} className="space-y-1">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <Icon className="h-4 w-4 text-muted-foreground" />
                          <span className="text-sm font-medium">{label}</span>
                        </div>
                        <span className="text-sm text-muted-foreground">
                          {action.count.toLocaleString()} ({percentage.toFixed(1)}%)
                        </span>
                      </div>
                      <div className="h-2 overflow-hidden rounded-full bg-muted">
                        <div
                          className="h-full bg-accent transition-all"
                          style={{ width: `${percentage}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="flex h-[200px] items-center justify-center text-muted-foreground">
                No actions recorded yet
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Top Pages Table */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Top Pages</CardTitle>
        </CardHeader>
        <CardContent>
          {topPages.length > 0 ? (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Page URL</TableHead>
                  <TableHead className="text-right">Views</TableHead>
                  <TableHead className="text-right">% of Total</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {topPages.map((page, index) => (
                  <TableRow key={index}>
                    <TableCell className="font-mono text-sm">{page.page}</TableCell>
                    <TableCell className="text-right">{page.views.toLocaleString()}</TableCell>
                    <TableCell className="text-right">
                      {totalActions > 0 ? ((page.views / totalActions) * 100).toFixed(1) : 0}%
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (
            <div className="py-8 text-center text-muted-foreground">
              No page views recorded yet
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
