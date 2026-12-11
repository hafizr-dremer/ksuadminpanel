import { useEffect, useState } from 'react';
import { AdminLayout } from '@/components/admin/AdminLayout';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Search, MoreHorizontal, Ban, CheckCircle, User, ShoppingBag, Phone, Mail, Trash2 } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { useToast } from '@/hooks/use-toast';
import { getOrderCustomerDetails } from '@/lib/orderCustomer';
import { useAuth } from '@/contexts/AuthContext';

interface Profile {
  id: string;
  user_id: string;
  name: string;
  email: string;
  phone: string;
  address: string;
  city: string;
  country: string;
  is_blocked: boolean;
  created_at: string;
}

interface Customer {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  city: string | null;
  country: string | null;
  is_blocked: boolean;
  created_at: string;
  source: 'registered' | 'order';
  order_count?: number;
  profile_id?: string;
}

export default function Customers() {
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const { toast } = useToast();
  const { isAdmin } = useAuth();

  useEffect(() => {
    fetchCustomers();
  }, []);

  const fetchCustomers = async () => {
    setLoading(true);
    
    // Fetch registered profiles
    const { data: profiles, error: profilesError } = await supabase
      .from('profiles')
      .select('*')
      .order('created_at', { ascending: false });

    if (profilesError) {
      toast({ title: 'Error', description: 'Failed to load customers', variant: 'destructive' });
      setLoading(false);
      return;
    }

    // Fetch order customers (guest orders)
    const { data: orders, error: ordersError } = await supabase
      .from('orders')
      .select('id, user_id, customer_name, customer_email, customer_mobile, created_at, metadata')
      .order('created_at', { ascending: false });

    if (ordersError) {
      toast({ title: 'Error', description: 'Failed to load order customers', variant: 'destructive' });
      setLoading(false);
      return;
    }

    // Create a map to deduplicate customers by email or phone
    const customerMap = new Map<string, Customer>();
    const profileKeysByUserId = new Map<string, string>();

    // Add registered profiles first
    profiles?.forEach((profile) => {
      const key = profile.email?.toLowerCase() || profile.phone || profile.user_id;
      const profileName = profile.name || profile.display_name || 'Unknown';
      customerMap.set(key, {
        id: profile.user_id,
        profile_id: profile.id,
        name: profileName,
        email: profile.email,
        phone: profile.phone,
        city: profile.city,
        country: profile.country,
        is_blocked: profile.is_blocked || false,
        created_at: profile.created_at,
        source: 'registered',
        order_count: 0,
      });
      profileKeysByUserId.set(profile.user_id, key);
    });

    // Process order customers - count orders and add guests
    orders?.forEach((order) => {
      const details = getOrderCustomerDetails(order);
      const emailKey = details.email?.toLowerCase();
      const phoneKey = details.phone;
      
      let existingKey = order.user_id ? profileKeysByUserId.get(order.user_id) || null : null;
      if (!existingKey && emailKey && customerMap.has(emailKey)) {
        existingKey = emailKey;
      }
      if (!existingKey && phoneKey) {
        // Check if any existing customer has this phone
        for (const [key, customer] of customerMap) {
          if (
            (customer.phone === phoneKey) ||
            (emailKey && customer.email?.toLowerCase() === emailKey)
          ) {
            existingKey = key;
            break;
          }
        }
      }

      if (existingKey) {
        // Increment order count for existing customer
        const existing = customerMap.get(existingKey)!;
        existing.order_count = (existing.order_count || 0) + 1;
        if (existing.name === 'Unknown' && details.name) existing.name = details.name;
        if (!existing.email && details.email) existing.email = details.email;
        if (!existing.phone && details.phone) existing.phone = details.phone;
        if (!existing.city && details.city) existing.city = details.city;
      } else {
        // Add as new guest customer using order details
        const key = emailKey || phoneKey || `order_${order.id}`;
        if (!customerMap.has(key)) {
          customerMap.set(key, {
            id: key,
            name: details.name || 'Unknown',
            email: details.email,
            phone: details.phone,
            city: details.city,
            country: null,
            is_blocked: false,
            created_at: order.created_at || new Date().toISOString(),
            source: 'order',
            order_count: 1,
          });
        } else {
          const existing = customerMap.get(key)!;
          existing.order_count = (existing.order_count || 0) + 1;
          // Update name from order if current name is Unknown
          if (existing.name === 'Unknown' && details.name) {
            existing.name = details.name;
          }
        }
      }
    });

    setCustomers(Array.from(customerMap.values()));
    setLoading(false);
  };

  const toggleBlocked = async (customer: Customer) => {
    if (customer.source !== 'registered' || !customer.profile_id) {
      toast({ title: 'Info', description: 'Guest customers cannot be blocked', variant: 'default' });
      return;
    }

    const { error } = await supabase
      .from('profiles')
      .update({ is_blocked: !customer.is_blocked })
      .eq('id', customer.profile_id);

    if (error) {
      toast({ title: 'Error', description: 'Failed to update customer', variant: 'destructive' });
    } else {
      toast({ title: 'Success', description: customer.is_blocked ? 'Customer unblocked' : 'Customer blocked' });
      fetchCustomers();
    }
  };

  const removeCustomer = async (customer: Customer) => {
    if (customer.source === 'registered' && customer.profile_id) {
      const { error } = await supabase
        .from('profiles')
        .delete()
        .eq('id', customer.profile_id);

      if (error) {
        toast({ title: 'Error', description: 'Failed to remove customer', variant: 'destructive' });
      } else {
        toast({ title: 'Success', description: 'Customer removed successfully' });
        fetchCustomers();
      }
    } else {
      // For guest customers, just remove from local state
      setCustomers(prev => prev.filter(c => c.id !== customer.id));
      toast({ title: 'Success', description: 'Guest customer removed from list' });
    }
  };

  const filteredCustomers = customers.filter(customer =>
    customer.name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
    customer.email?.toLowerCase().includes(searchQuery.toLowerCase()) ||
    customer.phone?.includes(searchQuery)
  );

  return (
    <AdminLayout>
      <div className="mb-8">
        <h1 className="text-2xl font-semibold text-foreground">Customers</h1>
        <p className="text-muted-foreground">
          Manage your customer base ({customers.length} total, {filteredCustomers.length} shown)
        </p>
      </div>

      <div className="mb-6">
        <div className="relative max-w-md">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Search by name, email, or phone..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-10"
          />
        </div>
      </div>

      <div className="rounded-xl border border-border bg-card shadow-sm">
        {loading ? (
          <div className="flex h-64 items-center justify-center">
            <div className="h-8 w-8 animate-spin rounded-full border-4 border-accent border-t-transparent" />
          </div>
        ) : filteredCustomers.length === 0 ? (
          <div className="flex h-64 flex-col items-center justify-center text-muted-foreground">
            <p>No customers found</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-border">
                  <th className="px-6 py-3 text-left text-xs font-medium uppercase tracking-wider text-muted-foreground">Customer</th>
                  <th className="px-6 py-3 text-left text-xs font-medium uppercase tracking-wider text-muted-foreground">Contact</th>
                  <th className="px-6 py-3 text-left text-xs font-medium uppercase tracking-wider text-muted-foreground">Source</th>
                  <th className="px-6 py-3 text-left text-xs font-medium uppercase tracking-wider text-muted-foreground">Orders</th>
                  <th className="px-6 py-3 text-left text-xs font-medium uppercase tracking-wider text-muted-foreground">Status</th>
                  <th className="px-6 py-3 text-left text-xs font-medium uppercase tracking-wider text-muted-foreground">Joined</th>
                  {isAdmin && (
                    <th className="px-6 py-3 text-left text-xs font-medium uppercase tracking-wider text-muted-foreground">Actions</th>
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filteredCustomers.map((customer) => (
                  <tr key={customer.id} className="transition-colors hover:bg-muted/50">
                    <td className="whitespace-nowrap px-6 py-4">
                      <div className="flex items-center gap-3">
                        <div className="flex h-10 w-10 items-center justify-center rounded-full bg-accent/10 text-accent">
                          {customer.name?.[0]?.toUpperCase() || '?'}
                        </div>
                        <div>
                          <span className="font-medium text-card-foreground">{customer.name || 'Unknown'}</span>
                          {customer.city && (
                            <p className="text-xs text-muted-foreground">{customer.city}{customer.country ? `, ${customer.country}` : ''}</p>
                          )}
                        </div>
                      </div>
                    </td>
                    <td className="whitespace-nowrap px-6 py-4">
                      <div className="space-y-1">
                        {customer.phone && (
                          <a 
                            href={`tel:${customer.phone}`}
                            className="flex items-center gap-1 text-sm text-accent hover:underline"
                          >
                            <Phone className="h-3 w-3" />
                            {customer.phone}
                          </a>
                        )}
                        {customer.email && (
                          <a 
                            href={`mailto:${customer.email}`}
                            className="flex items-center gap-1 text-sm text-muted-foreground hover:text-accent hover:underline"
                          >
                            <Mail className="h-3 w-3" />
                            {customer.email}
                          </a>
                        )}
                        {!customer.phone && !customer.email && (
                          <p className="text-sm text-muted-foreground">-</p>
                        )}
                      </div>
                    </td>
                    <td className="whitespace-nowrap px-6 py-4">
                      <Badge variant="outline" className={customer.source === 'registered' ? 'bg-accent/10 text-accent' : 'bg-muted text-muted-foreground'}>
                        {customer.source === 'registered' ? (
                          <><User className="mr-1 h-3 w-3" /> Registered</>
                        ) : (
                          <><ShoppingBag className="mr-1 h-3 w-3" /> Guest</>
                        )}
                      </Badge>
                    </td>
                    <td className="whitespace-nowrap px-6 py-4">
                      <span className="font-medium text-card-foreground">{customer.order_count || 0}</span>
                    </td>
                    <td className="whitespace-nowrap px-6 py-4">
                      <Badge variant="outline" className={customer.is_blocked ? 'bg-destructive/10 text-destructive' : 'bg-success/10 text-success'}>
                        {customer.is_blocked ? 'Blocked' : 'Active'}
                      </Badge>
                    </td>
                    <td className="whitespace-nowrap px-6 py-4 text-sm text-muted-foreground">
                      {new Date(customer.created_at).toLocaleDateString()}
                    </td>
                    {isAdmin && <td className="whitespace-nowrap px-6 py-4">
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="icon">
                            <MoreHorizontal className="h-4 w-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          {customer.source === 'registered' && (
                            <DropdownMenuItem onClick={() => toggleBlocked(customer)}>
                              {customer.is_blocked ? (
                                <><CheckCircle className="mr-2 h-4 w-4" /> Unblock</>
                              ) : (
                                <><Ban className="mr-2 h-4 w-4" /> Block</>
                              )}
                            </DropdownMenuItem>
                          )}
                          <DropdownMenuItem 
                            onClick={() => removeCustomer(customer)}
                            className="text-destructive"
                          >
                            <Trash2 className="mr-2 h-4 w-4" /> Remove
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </td>}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </AdminLayout>
  );
}
