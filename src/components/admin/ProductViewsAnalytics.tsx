import { useState } from 'react';
import { Eye, TrendingUp, Calendar, BarChart3, ArrowUpDown, Users } from 'lucide-react';
import { useProductViewsAnalytics } from '@/hooks/useProductViewsAnalytics';
import { StatCard } from './StatCard';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, BarChart, Bar } from 'recharts';
import { DateRangePicker } from './analytics/DateRangePicker';
import { RealTimeViewers } from './analytics/RealTimeViewers';
import { CustomerBehaviorPanel } from './analytics/CustomerBehaviorPanel';

type SortField = 'productName' | 'totalViews' | 'viewsToday' | 'viewsThisMonth';
type SortDirection = 'asc' | 'desc';

export function ProductViewsAnalytics() {
  // Date range state - default to last 30 days
  const [startDate, setStartDate] = useState<Date | undefined>(
    new Date(Date.now() - 30 * 24 * 60 * 60 * 1000)
  );
  const [endDate, setEndDate] = useState<Date | undefined>(new Date());
  const [activeTab, setActiveTab] = useState('overview');

  const { 
    totalViews, 
    viewsToday, 
    viewsLast7Days, 
    topProducts, 
    productStats, 
    dailyData, 
    loading, 
    error 
  } = useProductViewsAnalytics({ startDate, endDate });

  const [sortField, setSortField] = useState<SortField>('totalViews');
  const [sortDirection, setSortDirection] = useState<SortDirection>('desc');

  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortDirection(prev => prev === 'asc' ? 'desc' : 'asc');
    } else {
      setSortField(field);
      setSortDirection('desc');
    }
  };

  const sortedStats = [...productStats].sort((a, b) => {
    const multiplier = sortDirection === 'asc' ? 1 : -1;
    if (sortField === 'productName') {
      return multiplier * a.productName.localeCompare(b.productName);
    }
    return multiplier * (a[sortField] - b[sortField]);
  });

  const SortButton = ({ field, label }: { field: SortField; label: string }) => (
    <Button
      variant="ghost"
      size="sm"
      className="-ml-3 h-8 data-[state=open]:bg-accent"
      onClick={() => handleSort(field)}
    >
      {label}
      <ArrowUpDown className="ml-2 h-4 w-4" />
    </Button>
  );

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
        Error loading analytics: {error}
      </div>
    );
  }

  const statsCards = [
    { 
      title: 'Total Views', 
      value: totalViews.toLocaleString(), 
      change: 0, 
      changeLabel: 'in selected period', 
      icon: Eye, 
      iconColor: 'bg-accent/10 text-accent' 
    },
    { 
      title: "Today's Views", 
      value: viewsToday.toLocaleString(), 
      change: viewsToday > 0 ? 100 : 0, 
      changeLabel: 'today', 
      icon: Calendar, 
      iconColor: 'bg-info/10 text-info' 
    },
    { 
      title: 'Last 7 Days', 
      value: viewsLast7Days.toLocaleString(), 
      change: viewsLast7Days > 0 ? Math.round((viewsLast7Days / 7) * 10) / 10 : 0, 
      changeLabel: 'avg/day', 
      icon: TrendingUp, 
      iconColor: 'bg-chart-3/10 text-chart-3' 
    },
    { 
      title: 'Top Product Views', 
      value: topProducts[0]?.views.toLocaleString() || '0', 
      change: 0, 
      changeLabel: topProducts[0]?.name || 'No data', 
      icon: BarChart3, 
      iconColor: 'bg-warning/10 text-warning' 
    },
  ];

  return (
    <div className="space-y-6">
      {/* Header with Date Range and Real-time Stats */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <DateRangePicker
          startDate={startDate}
          endDate={endDate}
          onStartDateChange={setStartDate}
          onEndDateChange={setEndDate}
        />
        <RealTimeViewers />
      </div>

      {/* Tabs for different views */}
      <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">
        <TabsList className="grid w-full max-w-md grid-cols-3">
          <TabsTrigger value="overview" className="flex items-center gap-2">
            <Eye className="h-4 w-4" />
            Overview
          </TabsTrigger>
          <TabsTrigger value="products" className="flex items-center gap-2">
            <BarChart3 className="h-4 w-4" />
            Products
          </TabsTrigger>
          <TabsTrigger value="behavior" className="flex items-center gap-2">
            <Users className="h-4 w-4" />
            Behavior
          </TabsTrigger>
        </TabsList>

        {/* Overview Tab */}
        <TabsContent value="overview" className="space-y-6">
          {/* Summary Cards */}
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {statsCards.map((stat, index) => (
              <StatCard key={stat.title} {...stat} delay={index * 50} />
            ))}
          </div>

          {/* Charts Section */}
          <div className="grid gap-6 lg:grid-cols-2">
            {/* Views Over Time */}
            <Card>
              <CardHeader>
                <CardTitle className="text-lg font-semibold">Views Over Time</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="h-[300px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={dailyData}>
                      <defs>
                        <linearGradient id="viewsGradient" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="hsl(199, 89%, 48%)" stopOpacity={0.3} />
                          <stop offset="95%" stopColor="hsl(199, 89%, 48%)" stopOpacity={0} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" stroke="hsl(214, 32%, 91%)" vertical={false} />
                      <XAxis 
                        dataKey="date" 
                        axisLine={false} 
                        tickLine={false} 
                        tick={{ fill: 'hsl(215, 16%, 47%)', fontSize: 11 }}
                        tickFormatter={(value) => {
                          const date = new Date(value);
                          return `${date.getDate()}/${date.getMonth() + 1}`;
                        }}
                      />
                      <YAxis 
                        axisLine={false} 
                        tickLine={false} 
                        tick={{ fill: 'hsl(215, 16%, 47%)', fontSize: 12 }} 
                      />
                      <Tooltip 
                        formatter={(value: number) => [value, 'Views']}
                        labelFormatter={(label) => new Date(label).toLocaleDateString()}
                      />
                      <Area 
                        type="monotone" 
                        dataKey="views" 
                        stroke="hsl(199, 89%, 48%)" 
                        strokeWidth={2} 
                        fill="url(#viewsGradient)" 
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </CardContent>
            </Card>

            {/* Top 5 Products Bar Chart */}
            <Card>
              <CardHeader>
                <CardTitle className="text-lg font-semibold">Top 5 Most Viewed Products</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="h-[300px]">
                  {topProducts.length > 0 ? (
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={topProducts} layout="vertical">
                        <CartesianGrid strokeDasharray="3 3" stroke="hsl(214, 32%, 91%)" horizontal={true} vertical={false} />
                        <XAxis type="number" axisLine={false} tickLine={false} tick={{ fill: 'hsl(215, 16%, 47%)', fontSize: 12 }} />
                        <YAxis 
                          type="category" 
                          dataKey="name" 
                          axisLine={false} 
                          tickLine={false} 
                          tick={{ fill: 'hsl(215, 16%, 47%)', fontSize: 12 }}
                          width={120}
                          tickFormatter={(value) => value.length > 15 ? `${value.slice(0, 15)}...` : value}
                        />
                        <Tooltip formatter={(value: number) => [value, 'Views']} />
                        <Bar dataKey="views" fill="hsl(160, 84%, 39%)" radius={[0, 4, 4, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  ) : (
                    <div className="flex h-full items-center justify-center text-muted-foreground">
                      No product view data available
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* Products Tab */}
        <TabsContent value="products" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="text-lg font-semibold">Product Views Breakdown</CardTitle>
            </CardHeader>
            <CardContent>
              {sortedStats.length > 0 ? (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>
                        <SortButton field="productName" label="Product Name" />
                      </TableHead>
                      <TableHead className="text-right">
                        <SortButton field="totalViews" label="Total Views" />
                      </TableHead>
                      <TableHead className="text-right">
                        <SortButton field="viewsToday" label="Views Today" />
                      </TableHead>
                      <TableHead className="text-right">
                        <SortButton field="viewsThisMonth" label="Views This Month" />
                      </TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {sortedStats.map((stat) => (
                      <TableRow key={stat.productId}>
                        <TableCell className="font-medium">{stat.productName}</TableCell>
                        <TableCell className="text-right">{stat.totalViews.toLocaleString()}</TableCell>
                        <TableCell className="text-right">{stat.viewsToday.toLocaleString()}</TableCell>
                        <TableCell className="text-right">{stat.viewsThisMonth.toLocaleString()}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              ) : (
                <div className="py-8 text-center text-muted-foreground">
                  No product views recorded yet
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Customer Behavior Tab */}
        <TabsContent value="behavior">
          <CustomerBehaviorPanel startDate={startDate} endDate={endDate} />
        </TabsContent>
      </Tabs>
    </div>
  );
}
