import { useEffect, useState } from 'react';
import { AdminLayout } from '@/components/admin/AdminLayout';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Search, Eye, MoreHorizontal, Phone, Receipt, Image as ImageIcon, Mail, Save, AlertCircle, CheckCircle2, Copy } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { cn } from '@/lib/utils';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { useToast } from '@/hooks/use-toast';
import { getPaymentProof, type PaymentProof } from '@/services/imageService';
import { Label } from '@/components/ui/label';
import { Separator } from '@/components/ui/separator';
import { getOrderCustomerDetails } from '@/lib/orderCustomer';
import { getOrderDisplayId } from '@/lib/orderId';
import { getOrderSubtotal, getOrderTotal, toFiniteNumber } from '@/lib/orderAmounts';
import type { Json } from '@/integrations/supabase/types';
import { useAuth } from '@/contexts/AuthContext';

interface OrderItem {
  id: string;
  name: string | null;
  qty: number | null;
  unit_price: number | null;
  total: number | null;
  metadata: Json | null;
}

interface OrderPayment {
  id: string;
  order_id: string;
  payment_status: string;
  payment_type: string;
  payment_method: string | null;
  paid_amount: number;
  remaining_amount: number;
  product_total: number;
  delivery_fee: number;
  delivery_discount: number;
  final_amount_to_pay: number;
}

interface Order {
  id: string;
  order_number?: string | null;
  user_id: string | null;
  amount: number | null;
  total: number | null;
  subtotal: number | null;
  shipping: number | null;
  status: string;
  payment_status: string;
  created_at: string;
  customer_name: string | null;
  customer_email: string | null;
  customer_mobile: string | null;
  "Full Address": string | null;
  City: string | null;
  District: string | null;
  metadata: Json | null;
}

const statusStyles: Record<string, string> = {
  pending: "bg-warning/10 text-warning border-warning/20",
  processing: "bg-info/10 text-info border-info/20",
  shipped: "bg-accent/10 text-accent border-accent/20",
  delivered: "bg-success/10 text-success border-success/20",
  cancelled: "bg-destructive/10 text-destructive border-destructive/20",
};

const paymentStatusOptions = ['Pending', 'Partial', 'Paid'];
const paymentTypeOptions = ['COD', 'Online'];
const paymentMethodOptions = ['Bkash', 'Nagad', 'Card'];

export default function Orders() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [orderItems, setOrderItems] = useState<OrderItem[]>([]);
  const [paymentProof, setPaymentProof] = useState<PaymentProof | null>(null);
  const [orderPayment, setOrderPayment] = useState<OrderPayment | null>(null);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [loadingDetails, setLoadingDetails] = useState(false);
  const [savingPayment, setSavingPayment] = useState(false);
  
  // Editable payment form state
  const [paymentForm, setPaymentForm] = useState({
    payment_status: 'Pending',
    payment_type: 'COD',
    payment_method: '',
    paid_amount: 0,
    product_total: 0,
    delivery_fee: 60,
    delivery_discount: 0,
  });

  const { toast } = useToast();
  const { isAdmin, isManager, isStaff } = useAuth();

  useEffect(() => {
    fetchOrders();
  }, []);

  // Calculate derived values
  const finalAmountToPay = paymentForm.product_total - paymentForm.delivery_discount + paymentForm.delivery_fee;
  const remainingAmount = Math.max(0, finalAmountToPay - paymentForm.paid_amount);

  const updatePaymentVerification = async (status: 'verified' | 'rejected') => {
    if (!selectedOrder || !isAdmin) return;
    const { error } = await supabase.rpc('update_payment_proof_verification', {
      p_order_id: selectedOrder.id,
      p_status: status,
      p_notes: status === 'rejected' ? 'Payment proof rejected by administrator' : null,
    });
    if (error) {
      toast({
        title: 'Verification failed',
        description: error.message,
        variant: 'destructive',
      });
      return;
    }
    toast({
      title: status === 'verified' ? 'Payment verified' : 'Payment rejected',
      description: status === 'verified'
        ? 'The payment proof was verified.'
        : 'The payment proof was rejected.',
    });
    await viewOrderDetails(selectedOrder);
  };

  const copyOrderId = async (orderId: string) => {
    try {
      await navigator.clipboard.writeText(orderId);
      toast({ title: 'Copied', description: 'The exact order ID was copied.' });
    } catch (error) {
      toast({
        title: 'Copy failed',
        description: error instanceof Error ? error.message : 'Clipboard access is unavailable.',
        variant: 'destructive',
      });
    }
  };

  const fetchOrders = async () => {
    const { data, error } = await supabase
      .from('orders')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) {
      toast({ title: 'Error', description: 'Failed to load orders', variant: 'destructive' });
    } else {
      setOrders(data || []);
    }
    setLoading(false);
  };

  const updateOrderStatus = async (orderId: string, newStatus: string) => {
    const { error } = isManager || isStaff
      ? await supabase.rpc('manager_update_order_status', {
        _order_id: orderId,
        _status: newStatus,
      })
      : await supabase
        .from('orders')
        .update({ status: newStatus })
        .eq('id', orderId);

    if (error) {
      toast({ title: 'Error', description: 'Failed to update order', variant: 'destructive' });
    } else {
      toast({ title: 'Success', description: 'Order status updated' });
      fetchOrders();
    }
  };

  const viewOrderDetails = async (order: Order) => {
    setSelectedOrder(order);
    setLoadingDetails(true);
    setDetailsOpen(true);

    // Fetch order items
    const { data: items, error: itemsError } = await supabase
      .from('order_items')
      .select('*')
      .eq('order_id', order.id);

    if (itemsError) {
      toast({ title: 'Error', description: 'Failed to load order items', variant: 'destructive' });
    }

    const orderItemRows: OrderItem[] = items || [];
    setOrderItems(orderItemRows);

    // Calculate product total from items
    const itemTotals = orderItemRows.map((item) => {
      const total = toFiniteNumber(item.total);
      if (total !== null) return total;

      const unitPrice = toFiniteNumber(item.unit_price);
      const quantity = toFiniteNumber(item.qty);
      return unitPrice === null || quantity === null ? null : unitPrice * quantity;
    });
    const productTotal = itemTotals.length > 0 && itemTotals.every((amount) => amount !== null)
      ? itemTotals.reduce((sum, amount) => sum + (amount ?? 0), 0)
      : getOrderSubtotal(order);
    const orderShipping = toFiniteNumber(order.shipping) ?? 60;

    // Fetch order payment
    const { data: payment } = await supabase
      .from('order_payments')
      .select('*')
      .eq('order_id', order.id)
      .maybeSingle();

    if (payment) {
      setOrderPayment(payment as OrderPayment);
      const savedProductTotal = toFiniteNumber(payment.product_total);
      setPaymentForm({
        payment_status: payment.payment_status || 'Pending',
        payment_type: payment.payment_type || 'COD',
        payment_method: payment.payment_method || '',
        paid_amount: toFiniteNumber(payment.paid_amount) ?? 0,
        product_total: savedProductTotal !== null && (savedProductTotal > 0 || productTotal === 0)
          ? savedProductTotal
          : productTotal,
        delivery_fee: toFiniteNumber(payment.delivery_fee) ?? orderShipping,
        delivery_discount: toFiniteNumber(payment.delivery_discount) ?? 0,
      });
    } else {
      setOrderPayment(null);
      setPaymentForm({
        payment_status: 'Pending',
        payment_type: 'COD',
        payment_method: '',
        paid_amount: 0,
        product_total: productTotal,
        delivery_fee: orderShipping,
        delivery_discount: 0,
      });
    }

    // Fetch payment proof
    const proof = await getPaymentProof(order.id);
    setPaymentProof(proof);
    
    setLoadingDetails(false);
  };

  const savePaymentDetails = async () => {
    if (!selectedOrder || !isAdmin) return;
    
    setSavingPayment(true);
    
    const paymentData = {
      order_id: selectedOrder.id,
      payment_status: paymentForm.payment_status,
      payment_type: paymentForm.payment_type,
      payment_method: paymentForm.payment_method || null,
      paid_amount: paymentForm.paid_amount,
      remaining_amount: remainingAmount,
      product_total: paymentForm.product_total,
      delivery_fee: paymentForm.delivery_fee,
      delivery_discount: paymentForm.delivery_discount,
      final_amount_to_pay: finalAmountToPay,
    };

    let error;
    if (orderPayment) {
      // Update existing payment
      const result = await supabase
        .from('order_payments')
        .update(paymentData)
        .eq('id', orderPayment.id);
      error = result.error;
    } else {
      // Create new payment record
      const result = await supabase
        .from('order_payments')
        .insert(paymentData);
      error = result.error;
    }

    if (error) {
      toast({ title: 'Error', description: 'Failed to save payment details', variant: 'destructive' });
    } else {
      toast({ title: 'Success', description: 'Payment details saved successfully' });
      // Refresh the order payment data
      const { data: updatedPayment } = await supabase
        .from('order_payments')
        .select('*')
        .eq('order_id', selectedOrder.id)
        .maybeSingle();
      if (updatedPayment) {
        setOrderPayment(updatedPayment as OrderPayment);
      }
    }
    
    setSavingPayment(false);
  };

  const filteredOrders = orders.filter(order => {
    const customer = getOrderCustomerDetails(order);
    const matchesSearch = getOrderDisplayId(order).toLowerCase().includes(searchQuery.toLowerCase()) ||
      order.id.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (customer.name?.toLowerCase().includes(searchQuery.toLowerCase()) ?? false) ||
      (customer.phone?.includes(searchQuery) ?? false);
    const matchesStatus = statusFilter === 'all' || order.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  const selectedCustomer = selectedOrder ? getOrderCustomerDetails(selectedOrder) : null;

  const getPaymentMethodColor = (method: string) => {
    switch (method?.toLowerCase()) {
      case 'bkash': return 'bg-pink-500/10 text-pink-600';
      case 'nagad': return 'bg-orange-500/10 text-orange-600';
      case 'card': return 'bg-blue-500/10 text-blue-600';
      default: return 'bg-muted text-muted-foreground';
    }
  };

  const getPaymentStatusStyle = (status: string) => {
    switch (status) {
      case 'Paid': return 'bg-success/10 text-success border-success/20';
      case 'Partial': return 'bg-warning/10 text-warning border-warning/20';
      case 'Pending': return 'bg-muted text-muted-foreground border-border';
      default: return 'bg-muted text-muted-foreground';
    }
  };

  const renderPaymentStatusBadge = (status: string) => {
    return (
      <Badge variant="outline" className={cn("capitalize", getPaymentStatusStyle(status))}>
        {status}
      </Badge>
    );
  };

  return (
    <AdminLayout>
      <div className="mb-8">
        <div className="flex items-center gap-3">
          <h1 className="text-2xl font-semibold text-foreground">Orders</h1>
          <Badge variant="outline" className="text-sm font-medium">
            {filteredOrders.length}
          </Badge>
        </div>
        <p className="text-muted-foreground">
          Manage and track customer orders ({orders.length} total)
        </p>
      </div>

      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative max-w-md flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Search by ID, name, or mobile..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-10"
          />
        </div>
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-40">
            <SelectValue placeholder="Filter by status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Status</SelectItem>
            <SelectItem value="pending">Pending</SelectItem>
            <SelectItem value="processing">Processing</SelectItem>
            <SelectItem value="shipped">Shipped</SelectItem>
            <SelectItem value="delivered">Delivered</SelectItem>
            <SelectItem value="cancelled">Cancelled</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <div className="rounded-xl border border-border bg-card shadow-sm">
        {loading ? (
          <div className="flex h-64 items-center justify-center">
            <div className="h-8 w-8 animate-spin rounded-full border-4 border-accent border-t-transparent" />
          </div>
        ) : filteredOrders.length === 0 ? (
          <div className="flex h-64 flex-col items-center justify-center text-muted-foreground">
            <p>No orders found</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-border">
                  <th className="px-6 py-3 text-left text-xs font-medium uppercase tracking-wider text-muted-foreground">Order ID</th>
                  <th className="px-6 py-3 text-left text-xs font-medium uppercase tracking-wider text-muted-foreground">Amount</th>
                  <th className="px-6 py-3 text-left text-xs font-medium uppercase tracking-wider text-muted-foreground">Status</th>
                  <th className="px-6 py-3 text-left text-xs font-medium uppercase tracking-wider text-muted-foreground">Payment</th>
                  <th className="px-6 py-3 text-left text-xs font-medium uppercase tracking-wider text-muted-foreground">Date</th>
                  {isAdmin && (
                    <th className="px-6 py-3 text-left text-xs font-medium uppercase tracking-wider text-muted-foreground">Actions</th>
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filteredOrders.map((order) => {
                  const customer = getOrderCustomerDetails(order);
                  return (
                    <tr key={order.id} className="transition-colors hover:bg-muted/50">
                      <td className="whitespace-nowrap px-6 py-4">
                        <div>
                          <div className="flex items-center gap-1">
                            <span className="font-mono text-sm font-medium text-card-foreground">{getOrderDisplayId(order)}</span>
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              className="h-7 w-7"
                              aria-label={`Copy order ID ${order.id}`}
                              title="Copy order ID"
                              onClick={() => void copyOrderId(order.id)}
                            >
                              <Copy className="h-3.5 w-3.5" />
                            </Button>
                          </div>
                          {customer.name && (
                            <p className="text-xs text-muted-foreground">{customer.name}</p>
                          )}
                        </div>
                      </td>
                      <td className="whitespace-nowrap px-6 py-4">
                        <span className="font-medium text-card-foreground">৳{getOrderTotal(order).toFixed(2)}</span>
                      </td>
                      <td className="whitespace-nowrap px-6 py-4">
                        <Badge variant="outline" className={cn("capitalize", statusStyles[order.status] || '')}>
                          {order.status}
                        </Badge>
                      </td>
                      <td className="whitespace-nowrap px-6 py-4">
                        {renderPaymentStatusBadge(order.payment_status || 'Pending')}
                      </td>
                      <td className="whitespace-nowrap px-6 py-4 text-sm text-muted-foreground">
                        {new Date(order.created_at).toLocaleDateString()}
                      </td>
                      {isAdmin && <td className="whitespace-nowrap px-6 py-4">
                        <div className="flex items-center gap-2">
                          <Button variant="ghost" size="icon" onClick={() => viewOrderDetails(order)}>
                            <Eye className="h-4 w-4" />
                          </Button>
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button variant="ghost" size="icon">
                                <MoreHorizontal className="h-4 w-4" />
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end">
                              <DropdownMenuItem onClick={() => updateOrderStatus(order.id, 'processing')}>
                                Mark Processing
                              </DropdownMenuItem>
                              <DropdownMenuItem onClick={() => updateOrderStatus(order.id, 'shipped')}>
                                Mark Shipped
                              </DropdownMenuItem>
                              <DropdownMenuItem onClick={() => updateOrderStatus(order.id, 'delivered')}>
                                Mark Delivered
                              </DropdownMenuItem>
                              <DropdownMenuItem onClick={() => updateOrderStatus(order.id, 'cancelled')} className="text-destructive">
                                Cancel Order
                              </DropdownMenuItem>
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </div>
                      </td>}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Order Details Dialog */}
      <Dialog open={detailsOpen} onOpenChange={setDetailsOpen}>
        <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex flex-wrap items-center gap-2">
              <span>Order Details</span>
              {selectedOrder && (
                <span className="flex items-center gap-1">
                  <code className="font-mono text-sm">{getOrderDisplayId(selectedOrder)}</code>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="h-7 w-7"
                    aria-label={`Copy order ID ${selectedOrder.id}`}
                    title="Copy order ID"
                    onClick={() => void copyOrderId(selectedOrder.id)}
                  >
                    <Copy className="h-3.5 w-3.5" />
                  </Button>
                </span>
              )}
            </DialogTitle>
          </DialogHeader>

          {loadingDetails ? (
            <div className="flex h-40 items-center justify-center">
              <div className="h-8 w-8 animate-spin rounded-full border-4 border-accent border-t-transparent" />
            </div>
          ) : selectedOrder && (
            <div className="space-y-6">
              {/* Order Status */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <div>
                  <Label className="text-muted-foreground">Status</Label>
                  <Badge variant="outline" className={cn("capitalize mt-1", statusStyles[selectedOrder.status] || '')}>
                    {selectedOrder.status}
                  </Badge>
                </div>
                <div>
                  <Label className="text-muted-foreground">Order Date</Label>
                  <p className="font-medium">{new Date(selectedOrder.created_at).toLocaleString()}</p>
                </div>
                <div>
                  <Label className="text-muted-foreground">Total Amount</Label>
                  <p className="text-lg font-bold text-accent">৳{getOrderTotal(selectedOrder).toFixed(2)}</p>
                </div>
              </div>

              <Separator />

              {/* Customer Information */}
              <div>
                <Label className="text-muted-foreground mb-3 block">Customer Information</Label>
                <div className="grid grid-cols-2 md:grid-cols-3 gap-4 rounded-lg border border-border p-4">
                  <div>
                    <Label className="text-xs text-muted-foreground">Name</Label>
                    <p className="font-medium">{selectedCustomer?.name || 'Unknown'}</p>
                  </div>
                  <div>
                    <Label className="text-xs text-muted-foreground">Mobile</Label>
                    {selectedCustomer?.phone ? (
                      <a 
                        href={`tel:${selectedCustomer.phone}`}
                        className="font-medium text-accent hover:underline flex items-center gap-1"
                      >
                        <Phone className="h-3 w-3" />
                        {selectedCustomer.phone}
                      </a>
                    ) : (
                      <p className="text-muted-foreground">N/A</p>
                    )}
                  </div>
                  {selectedCustomer?.email && (
                    <div className="overflow-hidden">
                      <Label className="text-xs text-muted-foreground">Email</Label>
                      <a 
                        href={`mailto:${selectedCustomer.email}`}
                        className="font-medium text-accent hover:underline flex items-center gap-1 truncate"
                      >
                        <Mail className="h-3 w-3 flex-shrink-0" />
                        <span className="truncate">{selectedCustomer.email}</span>
                      </a>
                    </div>
                  )}
                  {selectedCustomer?.address && (
                    <div className="col-span-2 md:col-span-3">
                      <Label className="text-xs text-muted-foreground">Address</Label>
                      <p className="font-medium">{selectedCustomer.address}</p>
                    </div>
                  )}
                  {selectedCustomer?.city && (
                    <div>
                      <Label className="text-xs text-muted-foreground">City</Label>
                      <p className="font-medium">{selectedCustomer.city}</p>
                    </div>
                  )}
                  {selectedCustomer?.district && (
                    <div>
                      <Label className="text-xs text-muted-foreground">District</Label>
                      <p className="font-medium">{selectedCustomer.district}</p>
                    </div>
                  )}
                  {selectedCustomer?.note && (
                    <div className="col-span-2 md:col-span-3">
                      <Label className="text-xs text-muted-foreground">Customer Note</Label>
                      <p className="font-medium">{selectedCustomer.note}</p>
                    </div>
                  )}
                </div>
                <div className="flex items-center justify-between gap-3 border-t border-border pt-4">
                  <div>
                    <Label className="text-xs text-muted-foreground">Verification Status</Label>
                    <Badge
                      className={cn(
                        "mt-1",
                        paymentProof.verification_status === 'verified'
                          ? "bg-success/10 text-success"
                          : paymentProof.verification_status === 'rejected'
                            ? "bg-destructive/10 text-destructive"
                            : "bg-warning/10 text-warning"
                      )}
                    >
                      {(paymentProof.verification_status || 'pending').toUpperCase()}
                    </Badge>
                  </div>
                  {isAdmin && (paymentProof.verification_status || 'pending') === 'pending' && (
                    <div className="flex gap-2">
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => updatePaymentVerification('rejected')}
                      >
                        Reject
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        onClick={() => updatePaymentVerification('verified')}
                      >
                        Verify Payment
                      </Button>
                    </div>
                  )}
                </div>
              </div>

              <Separator />

              {/* Payment Details Section - Editable */}
              <div>
                <div className="flex items-center justify-between mb-3">
                  <Label className="text-muted-foreground">Payment Details</Label>
                  {isAdmin && <Button 
                    size="sm" 
                    onClick={savePaymentDetails} 
                    disabled={savingPayment}
                    className="gap-2"
                  >
                    <Save className="h-4 w-4" />
                    {savingPayment ? 'Saving...' : 'Save Changes'}
                  </Button>}
                </div>
                
                <div className="rounded-lg border border-border p-4 space-y-4">
                  {/* Editable Payment Fields */}
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                    <div className="space-y-2">
                      <Label className="text-xs text-muted-foreground">Payment Status</Label>
                      <Select 
                        disabled={isManager}
                        value={paymentForm.payment_status} 
                        onValueChange={(value) => setPaymentForm(prev => ({ ...prev, payment_status: value }))}
                      >
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {paymentStatusOptions.map(status => (
                            <SelectItem key={status} value={status}>{status}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    
                    <div className="space-y-2">
                      <Label className="text-xs text-muted-foreground">Payment Type</Label>
                      <Select 
                        disabled={isManager}
                        value={paymentForm.payment_type} 
                        onValueChange={(value) => setPaymentForm(prev => ({ ...prev, payment_type: value }))}
                      >
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {paymentTypeOptions.map(type => (
                            <SelectItem key={type} value={type}>{type}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    
                    <div className="space-y-2">
                      <Label className="text-xs text-muted-foreground">Payment Method</Label>
                      <Select 
                        disabled={isManager}
                        value={paymentForm.payment_method || 'none'} 
                        onValueChange={(value) => setPaymentForm(prev => ({ ...prev, payment_method: value === 'none' ? '' : value }))}
                      >
                        <SelectTrigger>
                          <SelectValue placeholder="Select method" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="none">None</SelectItem>
                          {paymentMethodOptions.map(method => (
                            <SelectItem key={method} value={method}>{method}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    
                    <div className="space-y-2">
                      <Label className="text-xs text-muted-foreground">Paid Amount</Label>
                      <Input 
                        type="number"
                        value={paymentForm.paid_amount}
                        onChange={(e) => setPaymentForm(prev => ({ ...prev, paid_amount: parseFloat(e.target.value) || 0 }))}
                        min={0}
                        disabled={isManager}
                      />
                    </div>
                  </div>

                  <Separator />

                  {/* Amount Breakdown */}
                  <div className="space-y-3">
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                      <div className="space-y-2">
                        <Label className="text-xs text-muted-foreground">Product Total</Label>
                        <Input 
                          type="number"
                          value={paymentForm.product_total}
                          onChange={(e) => setPaymentForm(prev => ({ ...prev, product_total: parseFloat(e.target.value) || 0 }))}
                          min={0}
                          disabled={isManager}
                        />
                      </div>
                      
                      <div className="space-y-2">
                        <Label className="text-xs text-muted-foreground">Delivery Fee</Label>
                        <Input 
                          type="number"
                          value={paymentForm.delivery_fee}
                          onChange={(e) => setPaymentForm(prev => ({ ...prev, delivery_fee: parseFloat(e.target.value) || 0 }))}
                          min={0}
                          disabled={isManager}
                        />
                      </div>
                      
                      <div className="space-y-2">
                        <Label className="text-xs text-muted-foreground">Delivery Discount</Label>
                        <Input 
                          type="number"
                          value={paymentForm.delivery_discount}
                          onChange={(e) => setPaymentForm(prev => ({ ...prev, delivery_discount: parseFloat(e.target.value) || 0 }))}
                          min={0}
                          max={paymentForm.delivery_fee}
                          disabled={isManager}
                        />
                      </div>
                    </div>

                    <Separator />

                    {/* Calculated Summary */}
                    <div className="rounded-lg bg-muted/50 p-4 space-y-2">
                      <div className="flex justify-between items-center text-sm">
                        <span className="text-muted-foreground">Product Total</span>
                        <span>৳{paymentForm.product_total.toFixed(2)}</span>
                      </div>
                      <div className="flex justify-between items-center text-sm">
                        <span className="text-muted-foreground">Delivery Fee</span>
                        <span>+ ৳{paymentForm.delivery_fee.toFixed(2)}</span>
                      </div>
                      {paymentForm.delivery_discount > 0 && (
                        <div className="flex justify-between items-center text-sm text-success">
                          <span>Delivery Discount (Free Delivery)</span>
                          <span>- ৳{paymentForm.delivery_discount.toFixed(2)}</span>
                        </div>
                      )}
                      <Separator />
                      <div className="flex justify-between items-center font-medium">
                        <span>Final Amount to Pay</span>
                        <span className="text-lg text-accent">৳{finalAmountToPay.toFixed(2)}</span>
                      </div>
                      <div className="flex justify-between items-center text-sm">
                        <span className="text-muted-foreground">Paid Amount</span>
                        <span className="text-success">৳{paymentForm.paid_amount.toFixed(2)}</span>
                      </div>
                      <div className="flex justify-between items-center font-medium">
                        <span className={cn(
                          remainingAmount > 0 && paymentForm.payment_status === 'Partial' && paymentForm.payment_type === 'COD'
                            ? "text-warning"
                            : ""
                        )}>
                          Remaining Amount
                        </span>
                        <span className={cn(
                          "text-lg",
                          remainingAmount > 0 && paymentForm.payment_status === 'Partial' && paymentForm.payment_type === 'COD'
                            ? "text-warning font-bold"
                            : remainingAmount > 0 ? "text-destructive" : "text-success"
                        )}>
                          ৳{remainingAmount.toFixed(2)}
                        </span>
                      </div>
                    </div>

                    {/* Status Indicators */}
                    {paymentForm.payment_status === 'Paid' && (
                      <div className="flex items-center gap-2 rounded-lg bg-success/10 p-3 text-success">
                        <CheckCircle2 className="h-5 w-5" />
                        <span className="text-sm font-medium">Order is fully paid. No payment is due.</span>
                      </div>
                    )}
                    
                    {paymentForm.payment_status === 'Partial' && paymentForm.payment_type === 'COD' && remainingAmount > 0 && (
                      <div className="flex items-center gap-2 rounded-lg bg-warning/10 p-3 text-warning">
                        <AlertCircle className="h-5 w-5" />
                        <span className="text-sm font-medium">
                          Collect ৳{remainingAmount.toFixed(2)} on delivery (COD)
                        </span>
                      </div>
                    )}
                    
                    {paymentForm.payment_status === 'Pending' && (
                      <div className="flex items-center gap-2 rounded-lg bg-muted p-3 text-muted-foreground">
                        <AlertCircle className="h-5 w-5" />
                        <span className="text-sm font-medium">Payment pending - Awaiting payment confirmation</span>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              <Separator />

              {/* Order Items */}
              <div>
                <Label className="text-muted-foreground mb-3 block">Order Items</Label>
                {orderItems.length === 0 ? (
                  <p className="text-muted-foreground text-sm">No items found</p>
                ) : (
                  <div className="space-y-2">
                    {orderItems.map((item) => {
                      const quantity = toFiniteNumber(item.qty) ?? 0;
                      const lineTotal = toFiniteNumber(item.total)
                        ?? (toFiniteNumber(item.unit_price) ?? 0) * quantity;
                      const metadata = item.metadata && typeof item.metadata === 'object' && !Array.isArray(item.metadata)
                        ? item.metadata
                        : null;
                      const color = typeof metadata?.color === 'string' ? metadata.color : null;
                      const size = typeof metadata?.size === 'string' ? metadata.size : null;

                      return (
                        <div key={item.id} className="flex items-center justify-between rounded-lg border border-border p-3">
                          <div>
                            <p className="font-medium">{item.name || 'Unknown Product'}</p>
                            <div className="flex gap-2 text-sm text-muted-foreground">
                              <span>Qty: {quantity}</span>
                              {color && <span>• Color: {color}</span>}
                              {size && <span>• Size: {size}</span>}
                            </div>
                          </div>
                          <p className="font-medium">৳{lineTotal.toFixed(2)}</p>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              <Separator />

              {/* Payment Proof Section */}
              <div>
                <Label className="text-muted-foreground mb-3 block">Payment Proof</Label>
                
                {paymentProof ? (
                  <div className="rounded-lg border border-border p-4 space-y-4">
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <Label className="text-xs text-muted-foreground">Payment Method</Label>
                        <Badge className={cn("mt-1 capitalize", getPaymentMethodColor(paymentProof.payment_method))}>
                          {paymentProof.payment_method}
                        </Badge>
                      </div>
                      <div>
                        <Label className="text-xs text-muted-foreground">Transaction Date</Label>
                        <p className="text-sm font-medium">{new Date(paymentProof.created_at).toLocaleString()}</p>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                      <div className="flex items-center gap-2">
                        <Receipt className="h-4 w-4 text-muted-foreground" />
                        <div>
                          <Label className="text-xs text-muted-foreground">Transaction ID</Label>
                          <p className="font-mono text-sm font-medium">{paymentProof.transaction_id}</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <Phone className="h-4 w-4 text-muted-foreground" />
                        <div>
                          <Label className="text-xs text-muted-foreground">Payer Mobile Number</Label>
                          <a 
                            href={`tel:${paymentProof.payer_mobile_number}`}
                            className="font-mono text-sm font-medium text-accent hover:underline"
                          >
                            {paymentProof.payer_mobile_number}
                          </a>
                        </div>
                      </div>
                    </div>

                    <div>
                      <Label className="text-xs text-muted-foreground flex items-center gap-1 mb-2">
                        <ImageIcon className="h-3 w-3" />
                        Payment Screenshot
                      </Label>
                      {paymentProof.screenshot_url ? (
                        <a 
                          href={paymentProof.screenshot_url} 
                          target="_blank" 
                          rel="noopener noreferrer"
                          className="block"
                        >
                          <img 
                            src={paymentProof.screenshot_url} 
                            alt="Payment screenshot" 
                            className="max-h-60 rounded-lg border border-border object-contain hover:opacity-90 transition-opacity cursor-pointer"
                          />
                        </a>
                      ) : (
                        <div className="rounded-lg border border-dashed border-border p-4 text-center text-muted-foreground">
                          <ImageIcon className="h-6 w-6 mx-auto mb-1 opacity-50" />
                          <p className="text-xs">No screenshot uploaded</p>
                        </div>
                      )}
                    </div>
                  </div>
                ) : (
                  <div className="rounded-lg border border-dashed border-border p-6 text-center text-muted-foreground">
                    <Receipt className="h-8 w-8 mx-auto mb-2 opacity-50" />
                    <p className="text-sm">No payment proof submitted</p>
                  </div>
                )}
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </AdminLayout>
  );
}