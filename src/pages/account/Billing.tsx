import { useState, useEffect } from 'react';
import { AdminLayout } from '@/components/admin/AdminLayout';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { CreditCard, Download, CheckCircle, Clock, AlertCircle, Plus, Pencil, Trash2, Smartphone, Wallet } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';

interface PaymentGateway {
  id: string;
  name: string;
  type: string;
  account_type: string;
  account_number: string | null;
  account_name: string | null;
  is_active: boolean;
  display_order: number;
  additional_info: Record<string, unknown> | null;
}

const parseAdditionalInfo = (info: unknown): Record<string, unknown> => {
  if (typeof info === 'object' && info !== null && !Array.isArray(info)) {
    return info as Record<string, unknown>;
  }
  return {};
};

interface GatewayFormData {
  name: string;
  type: string;
  account_type: string;
  account_number: string;
  account_name: string;
  is_active: boolean;
  additional_info: Record<string, string>;
}

export default function Billing() {
  const { toast } = useToast();
  const [gateways, setGateways] = useState<PaymentGateway[]>([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingGateway, setEditingGateway] = useState<PaymentGateway | null>(null);
  const [formData, setFormData] = useState<GatewayFormData>({
    name: '',
    type: 'custom',
    account_type: 'personal',
    account_number: '',
    account_name: '',
    is_active: true,
    additional_info: {}
  });

  useEffect(() => {
    fetchGateways();
  }, []);

  const fetchGateways = async () => {
    try {
      const { data, error } = await supabase
        .from('payment_gateways')
        .select('*')
        .order('display_order');

      if (error) throw error;
      
      const mapped = (data || []).map(g => ({
        ...g,
        additional_info: parseAdditionalInfo(g.additional_info)
      }));
      setGateways(mapped);
    } catch (error) {
      console.error('Error fetching gateways:', error);
      toast({
        title: "Error",
        description: "Failed to load payment gateways",
        variant: "destructive"
      });
    } finally {
      setLoading(false);
    }
  };

  const openCreateDialog = () => {
    setEditingGateway(null);
    setFormData({
      name: '',
      type: 'custom',
      account_type: 'personal',
      account_number: '',
      account_name: '',
      is_active: true,
      additional_info: {}
    });
    setDialogOpen(true);
  };

  const openEditDialog = (gateway: PaymentGateway) => {
    setEditingGateway(gateway);
    setFormData({
      name: gateway.name,
      type: gateway.type,
      account_type: gateway.account_type || 'personal',
      account_number: gateway.account_number || '',
      account_name: gateway.account_name || '',
      is_active: gateway.is_active,
      additional_info: (gateway.additional_info as Record<string, string>) || {}
    });
    setDialogOpen(true);
  };

  const handleSubmit = async () => {
    try {
      const payload = {
        name: formData.name,
        type: formData.type,
        account_type: formData.account_type,
        account_number: formData.account_number || null,
        account_name: formData.account_name || null,
        is_active: formData.is_active,
        additional_info: formData.additional_info
      };

      if (editingGateway) {
        const { error } = await supabase
          .from('payment_gateways')
          .update(payload)
          .eq('id', editingGateway.id);

        if (error) throw error;
        toast({ title: "Success", description: "Payment gateway updated" });
      } else {
        const maxOrder = gateways.length > 0 
          ? Math.max(...gateways.map(g => g.display_order)) 
          : 0;
        
        const { error } = await supabase
          .from('payment_gateways')
          .insert({ ...payload, display_order: maxOrder + 1 });

        if (error) throw error;
        toast({ title: "Success", description: "Payment gateway added" });
      }

      setDialogOpen(false);
      fetchGateways();
    } catch (error) {
      console.error('Error saving gateway:', error);
      toast({
        title: "Error",
        description: "Failed to save payment gateway",
        variant: "destructive"
      });
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Are you sure you want to delete this payment gateway?')) return;
    
    try {
      const { error } = await supabase
        .from('payment_gateways')
        .delete()
        .eq('id', id);

      if (error) throw error;
      toast({ title: "Success", description: "Payment gateway deleted" });
      fetchGateways();
    } catch (error) {
      console.error('Error deleting gateway:', error);
      toast({
        title: "Error",
        description: "Failed to delete payment gateway",
        variant: "destructive"
      });
    }
  };

  const toggleActive = async (gateway: PaymentGateway) => {
    try {
      const { error } = await supabase
        .from('payment_gateways')
        .update({ is_active: !gateway.is_active })
        .eq('id', gateway.id);

      if (error) throw error;
      fetchGateways();
    } catch (error) {
      console.error('Error toggling gateway:', error);
      toast({
        title: "Error",
        description: "Failed to update gateway status",
        variant: "destructive"
      });
    }
  };

  const getGatewayIcon = (type: string) => {
    switch (type) {
      case 'bkash':
      case 'nagad':
        return <Smartphone className="h-5 w-5" />;
      case 'card':
        return <CreditCard className="h-5 w-5" />;
      default:
        return <Wallet className="h-5 w-5" />;
    }
  };

  const getGatewayColor = (type: string) => {
    switch (type) {
      case 'bkash':
        return 'bg-pink-500/10 text-pink-600';
      case 'nagad':
        return 'bg-orange-500/10 text-orange-600';
      case 'card':
        return 'bg-blue-500/10 text-blue-600';
      default:
        return 'bg-accent/10 text-accent';
    }
  };

  const renderGatewayFormFields = () => {
    const type = formData.type;
    
    return (
      <>
        <div className="grid gap-2">
          <Label>Account Type</Label>
          <Select 
            value={formData.account_type} 
            onValueChange={(value) => setFormData({ ...formData, account_type: value })}
          >
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="personal">Personal</SelectItem>
              <SelectItem value="merchant">Merchant</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {(type === 'bkash' || type === 'nagad') && (
          <>
            <div className="grid gap-2">
              <Label>{type === 'bkash' ? 'Bkash' : 'Nagad'} Number</Label>
              <Input
                value={formData.account_number}
                onChange={(e) => setFormData({ ...formData, account_number: e.target.value })}
                placeholder="01XXXXXXXXX"
              />
            </div>
            <div className="grid gap-2">
              <Label>Account Name</Label>
              <Input
                value={formData.account_name}
                onChange={(e) => setFormData({ ...formData, account_name: e.target.value })}
                placeholder="Account holder name"
              />
            </div>
          </>
        )}

        {type === 'card' && (
          <>
            <div className="grid gap-2">
              <Label>Merchant ID</Label>
              <Input
                value={formData.additional_info.merchant_id || ''}
                onChange={(e) => setFormData({ 
                  ...formData, 
                  additional_info: { ...formData.additional_info, merchant_id: e.target.value }
                })}
                placeholder="Your merchant ID"
              />
            </div>
            <div className="grid gap-2">
              <Label>API Key (Hidden)</Label>
              <Input
                type="password"
                value={formData.additional_info.api_key || ''}
                onChange={(e) => setFormData({ 
                  ...formData, 
                  additional_info: { ...formData.additional_info, api_key: e.target.value }
                })}
                placeholder="••••••••"
              />
            </div>
          </>
        )}

        {type === 'custom' && (
          <>
            <div className="grid gap-2">
              <Label>Account Number / ID</Label>
              <Input
                value={formData.account_number}
                onChange={(e) => setFormData({ ...formData, account_number: e.target.value })}
                placeholder="Account number or ID"
              />
            </div>
            <div className="grid gap-2">
              <Label>Account Name</Label>
              <Input
                value={formData.account_name}
                onChange={(e) => setFormData({ ...formData, account_name: e.target.value })}
                placeholder="Account holder name"
              />
            </div>
          </>
        )}

        <div className="flex items-center gap-2">
          <Switch
            checked={formData.is_active}
            onCheckedChange={(checked) => setFormData({ ...formData, is_active: checked })}
          />
          <Label>Active</Label>
        </div>
      </>
    );
  };

  return (
    <AdminLayout>
      <div className="mb-8">
        <h1 className="text-2xl font-semibold text-foreground">Payment Gateway Settings</h1>
        <p className="text-muted-foreground">Manage your payment methods and gateway configurations</p>
      </div>

      <div className="space-y-6">
        {/* Payment Gateways */}
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <div>
                <CardTitle>Payment Gateways</CardTitle>
                <CardDescription>Configure Bkash, Nagad, Card and other payment methods</CardDescription>
              </div>
              <Button onClick={openCreateDialog}>
                <Plus className="mr-2 h-4 w-4" />
                Add Gateway
              </Button>
            </div>
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="flex items-center justify-center py-8">
                <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
              </div>
            ) : gateways.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground">
                No payment gateways configured. Add your first gateway.
              </div>
            ) : (
              <div className="space-y-4">
                {gateways.map((gateway, index) => (
                  <div key={gateway.id}>
                    <div className="flex items-center justify-between py-4">
                      <div className="flex items-center gap-4">
                        <div className={`flex h-12 w-12 items-center justify-center rounded-lg ${getGatewayColor(gateway.type)}`}>
                          {getGatewayIcon(gateway.type)}
                        </div>
                        <div>
                          <div className="flex items-center gap-2">
                            <p className="font-medium text-foreground">{gateway.name}</p>
                            <Badge variant="outline" className="text-xs">
                              {gateway.account_type}
                            </Badge>
                            {!gateway.is_active && (
                              <Badge variant="secondary" className="text-xs">Inactive</Badge>
                            )}
                          </div>
                          <p className="text-sm text-muted-foreground">
                            {gateway.account_number || 'No account number set'}
                            {gateway.account_name && ` • ${gateway.account_name}`}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <Switch
                          checked={gateway.is_active}
                          onCheckedChange={() => toggleActive(gateway)}
                        />
                        <Button variant="ghost" size="icon" onClick={() => openEditDialog(gateway)}>
                          <Pencil className="h-4 w-4" />
                        </Button>
                        <Button variant="ghost" size="icon" onClick={() => handleDelete(gateway.id)}>
                          <Trash2 className="h-4 w-4 text-destructive" />
                        </Button>
                      </div>
                    </div>
                    {index < gateways.length - 1 && <Separator />}
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Gateway Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editingGateway ? 'Edit Payment Gateway' : 'Add Payment Gateway'}</DialogTitle>
            <DialogDescription>
              {editingGateway ? 'Update the payment gateway details' : 'Add a new payment gateway to accept payments'}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="grid gap-2">
              <Label>Gateway Name</Label>
              <Input
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                placeholder="e.g., Bkash, Nagad, Stripe"
              />
            </div>
            <div className="grid gap-2">
              <Label>Gateway Type</Label>
              <Select 
                value={formData.type} 
                onValueChange={(value) => setFormData({ ...formData, type: value, additional_info: {} })}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="bkash">Bkash</SelectItem>
                  <SelectItem value="nagad">Nagad</SelectItem>
                  <SelectItem value="card">Card</SelectItem>
                  <SelectItem value="custom">Custom / Other</SelectItem>
                </SelectContent>
              </Select>
            </div>
            {renderGatewayFormFields()}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)}>Cancel</Button>
            <Button onClick={handleSubmit}>{editingGateway ? 'Update' : 'Add'} Gateway</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </AdminLayout>
  );
}
