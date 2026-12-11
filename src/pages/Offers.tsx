import { useCallback, useEffect, useState } from 'react';
import { AdminLayout } from '@/components/admin/AdminLayout';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { supabase } from '@/integrations/supabase/client';
import type { Json } from '@/integrations/supabase/types';
import { FRONTEND_STORE_ID } from '@/lib/storeConstants';
import { cn } from '@/lib/utils';
import { useToast } from '@/hooks/use-toast';
import { Clock3, Eye, EyeOff, Loader2, Package, Search, Tag } from 'lucide-react';

type OfferKey = 'special' | 'today';

interface OfferProduct {
  id: string;
  name: string | null;
  price: number | null;
  images: Json | null;
  attributes: Json;
  metadata: Json;
}

interface OfferSectionState {
  enabled: boolean;
  productIds: string[];
}

type OfferSectionsState = Record<OfferKey, OfferSectionState>;

const sectionDetails: { key: OfferKey; title: string; description: string; icon: typeof Tag }[] = [
  {
    key: 'special',
    title: 'Special Offers',
    description: 'Choose products to feature in the website Special Offers section.',
    icon: Tag,
  },
  {
    key: 'today',
    title: "Today's Deals",
    description: 'Choose products to feature in the website Today’s Deals section.',
    icon: Clock3,
  },
];

function asObject(value: unknown): Record<string, Json> {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? value as Record<string, Json>
    : {};
}

function readProductIds(value: Json | undefined): string[] {
  return Array.isArray(value)
    ? value.filter((item): item is string => typeof item === 'string')
    : [];
}

function hasProductFlag(product: OfferProduct, flag: string): boolean {
  return asObject(product.attributes)[flag] === true || asObject(product.metadata)[flag] === true;
}

function getProductImageUrl(images: Json | null): string | null {
  if (!Array.isArray(images) || images.length === 0) return null;

  const firstImage = images[0];
  if (typeof firstImage === 'string') return firstImage;
  if (firstImage && typeof firstImage === 'object' && !Array.isArray(firstImage)) {
    const url = firstImage.url ?? firstImage.image_url;
    return typeof url === 'string' ? url : null;
  }

  return null;
}

export default function Offers() {
  const [products, setProducts] = useState<OfferProduct[]>([]);
  const [sections, setSections] = useState<OfferSectionsState>({
    special: { enabled: true, productIds: [] },
    today: { enabled: true, productIds: [] },
  });
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const { toast } = useToast();

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [productsResult, settingsResult] = await Promise.all([
        supabase
          .from('products')
          .select('id, name, price, images, status, attributes, metadata')
          .eq('status', 'active')
          .order('name', { ascending: true }),
        supabase
          .from('store_settings')
          .select('branding')
          .eq('store_id', FRONTEND_STORE_ID)
          .maybeSingle(),
      ]);

      const availableProducts = productsResult.data ?? [];
      if (productsResult.error) {
        toast({ title: 'Unable to load products', description: productsResult.error.message, variant: 'destructive' });
      } else {
        setProducts(availableProducts);
      }

      if (settingsResult.error || !settingsResult.data) {
        toast({
          title: 'Unable to load offer settings',
          description: settingsResult.error?.message || 'Store settings were not found.',
          variant: 'destructive',
        });
      } else {
        const branding = asObject(settingsResult.data.branding);
        const site = asObject(branding.site);
        const specialProductIds = Array.isArray(site.special_offer_product_ids)
          ? readProductIds(site.special_offer_product_ids)
          : availableProducts.filter(product =>
            hasProductFlag(product, 'featured') || hasProductFlag(product, 'specialOffer')
          ).map(product => product.id);
        const todayProductIds = Array.isArray(site.todays_deal_product_ids)
          ? readProductIds(site.todays_deal_product_ids)
          : availableProducts.filter(product =>
            hasProductFlag(product, 'trending') || hasProductFlag(product, 'todaysDeal')
          ).map(product => product.id);
        setSections({
          special: {
            enabled: site.special_offers_enabled !== false,
            productIds: specialProductIds,
          },
          today: {
            enabled: site.todays_deals_enabled !== false,
            productIds: todayProductIds,
          },
        });
      }
    } catch (error) {
      toast({
        title: 'Unable to load offers',
        description: error instanceof Error ? error.message : 'Unexpected offer settings error.',
        variant: 'destructive',
      });
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const updateSection = (key: OfferKey, updates: Partial<OfferSectionState>) => {
    setSections(current => ({ ...current, [key]: { ...current[key], ...updates } }));
  };

  const toggleProduct = (key: OfferKey, productId: string) => {
    setSections(current => {
      const currentIds = current[key].productIds;
      return {
        ...current,
        [key]: {
          ...current[key],
          productIds: currentIds.includes(productId)
            ? currentIds.filter(id => id !== productId)
            : [...currentIds, productId],
        },
      };
    });
  };

  const saveOfferSetup = async () => {
    setSaving(true);
    try {
      const { data, error: readError } = await supabase
        .from('store_settings')
        .select('branding')
        .eq('store_id', FRONTEND_STORE_ID)
        .maybeSingle();

      if (readError || !data) {
        toast({
          title: 'Unable to save offers',
          description: readError?.message || 'Store settings were not found.',
          variant: 'destructive',
        });
        return;
      }

      const branding = asObject(data.branding);
      const site = asObject(branding.site);
      const updatedBranding = {
        ...branding,
        site: {
          ...site,
          special_offers_enabled: sections.special.enabled,
          special_offer_product_ids: sections.special.productIds,
          todays_deals_enabled: sections.today.enabled,
          todays_deal_product_ids: sections.today.productIds,
        },
      };
      const { error } = await supabase
        .from('store_settings')
        .update({ branding: updatedBranding })
        .eq('store_id', FRONTEND_STORE_ID);

      if (error) {
        toast({ title: 'Unable to save offers', description: error.message, variant: 'destructive' });
      } else {
        toast({ title: 'Offer setup saved', description: 'Website offer sections have been updated.' });
      }
    } catch (error) {
      toast({
        title: 'Unable to save offers',
        description: error instanceof Error ? error.message : 'Unexpected offer settings error.',
        variant: 'destructive',
      });
    } finally {
      setSaving(false);
    }
  };

  const filteredProducts = products.filter(product =>
    product.name?.toLowerCase().includes(search.toLowerCase())
  );
  const selectedProductCount = sections.special.productIds.length + sections.today.productIds.length;

  return (
    <AdminLayout>
      <div className="mx-auto max-w-[1440px] space-y-6 pb-8">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">Offer Setup</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Choose which products appear in Special Offers and Today’s Deals.
            </p>
          </div>
          <Button onClick={() => void saveOfferSetup()} disabled={loading || saving} className="h-10 w-fit">
            {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            {saving ? 'Saving setup...' : 'Save offer setup'}
          </Button>
        </div>

        <section aria-label="Offer setup summary" className="grid gap-4 sm:grid-cols-3">
          <div className="flex items-center gap-4 rounded-xl border border-border bg-card p-4 shadow-sm">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-sky-500/10 text-sky-600">
              <Package className="h-5 w-5" />
            </div>
            <div>
              <p className="text-2xl font-semibold tracking-tight">{products.length}</p>
              <p className="text-sm text-muted-foreground">Active products</p>
            </div>
          </div>
          <div className="flex items-center gap-4 rounded-xl border border-border bg-card p-4 shadow-sm">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-amber-500/10 text-amber-600">
              <Tag className="h-5 w-5" />
            </div>
            <div>
              <p className="text-2xl font-semibold tracking-tight">{sections.special.productIds.length}</p>
              <p className="text-sm text-muted-foreground">Special offer picks</p>
            </div>
          </div>
          <div className="flex items-center gap-4 rounded-xl border border-border bg-card p-4 shadow-sm">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-violet-500/10 text-violet-600">
              <Clock3 className="h-5 w-5" />
            </div>
            <div>
              <p className="text-2xl font-semibold tracking-tight">{sections.today.productIds.length}</p>
              <p className="text-sm text-muted-foreground">Today’s deal picks</p>
            </div>
          </div>
        </section>

        <section className="space-y-4">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h2 className="text-xl font-semibold tracking-tight">Choose products</h2>
              <p className="mt-1 text-sm text-muted-foreground">
                {selectedProductCount} product placements selected across both sections.
              </p>
            </div>
            <div className="relative w-full sm:max-w-sm">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={search}
                onChange={event => setSearch(event.target.value)}
                placeholder="Search active products..."
                className="h-11 bg-card pl-9 shadow-sm"
                aria-label="Search active products"
              />
            </div>
          </div>

          <div className="grid gap-5 lg:grid-cols-2">
            {sectionDetails.map(({ key, title, description, icon: Icon }) => {
              const section = sections[key];
              return (
                <Card key={key} className="overflow-hidden border-border/80 shadow-sm">
                  <CardHeader className="space-y-4 border-b border-border/70 bg-muted/20 px-5 py-5">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex min-w-0 items-start gap-3">
                        <div className={cn(
                          'flex h-11 w-11 shrink-0 items-center justify-center rounded-xl',
                          key === 'special' ? 'bg-amber-500/10 text-amber-600' : 'bg-violet-500/10 text-violet-600'
                        )}>
                          <Icon className="h-5 w-5" />
                        </div>
                        <div className="min-w-0">
                          <CardTitle className="text-lg">{title}</CardTitle>
                          <CardDescription className="mt-1 leading-5">{description}</CardDescription>
                        </div>
                      </div>
                      <Badge variant={section.productIds.length > 0 ? 'default' : 'secondary'} className="shrink-0">
                        {section.productIds.length} selected
                      </Badge>
                    </div>

                    <div className="flex items-center justify-between gap-3 rounded-lg border border-border/80 bg-background px-3.5 py-3">
                      <div className="flex min-w-0 items-center gap-2.5">
                        {section.enabled ? (
                          <Eye className="h-4 w-4 shrink-0 text-emerald-600" />
                        ) : (
                          <EyeOff className="h-4 w-4 shrink-0 text-muted-foreground" />
                        )}
                        <div className="min-w-0">
                          <Label htmlFor={`${key}-enabled`} className="cursor-pointer text-sm font-medium">
                            Show on storefront
                          </Label>
                          <p className="text-xs text-muted-foreground">
                            {section.enabled ? 'Customers can see this section' : 'This section is hidden'}
                          </p>
                        </div>
                      </div>
                      <Switch
                        id={`${key}-enabled`}
                        checked={section.enabled}
                        onCheckedChange={enabled => updateSection(key, { enabled })}
                      />
                    </div>
                  </CardHeader>

                  <CardContent className="p-0">
                    <div className="max-h-[26rem] divide-y divide-border/70 overflow-y-auto">
                      {loading ? (
                        <div className="space-y-0 divide-y divide-border/70">
                          {Array.from({ length: 5 }, (_, index) => (
                            <div key={index} className="flex items-center gap-3 px-4 py-3.5">
                              <div className="h-4 w-4 animate-pulse rounded bg-muted" />
                              <div className="h-12 w-12 animate-pulse rounded-lg bg-muted" />
                              <div className="flex-1 space-y-2">
                                <div className="h-3.5 w-2/3 animate-pulse rounded bg-muted" />
                                <div className="h-3 w-1/3 animate-pulse rounded bg-muted/70" />
                              </div>
                              <div className="h-4 w-12 animate-pulse rounded bg-muted" />
                            </div>
                          ))}
                        </div>
                      ) : filteredProducts.length === 0 ? (
                        <div className="flex min-h-56 flex-col items-center justify-center px-6 py-10 text-center">
                          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-muted text-muted-foreground">
                            <Search className="h-5 w-5" />
                          </div>
                          <p className="mt-3 text-sm font-medium">
                            {search ? 'No products match your search' : 'No active products yet'}
                          </p>
                          <p className="mt-1 max-w-xs text-sm text-muted-foreground">
                            {search ? 'Try another product name.' : 'Active products will appear here when they are available.'}
                          </p>
                          {search && (
                            <Button variant="link" size="sm" onClick={() => setSearch('')} className="mt-1">
                              Clear search
                            </Button>
                          )}
                        </div>
                      ) : filteredProducts.map(product => {
                        const checked = section.productIds.includes(product.id);
                        const imageUrl = getProductImageUrl(product.images);
                        return (
                          <label
                            key={product.id}
                            className={cn(
                              'group flex cursor-pointer items-center gap-3 px-4 py-3 transition-colors',
                              checked ? 'bg-accent/5' : 'hover:bg-muted/40'
                            )}
                          >
                            <Checkbox
                              checked={checked}
                              onCheckedChange={() => toggleProduct(key, product.id)}
                              aria-label={`Add ${product.name || 'product'} to ${title}`}
                            />
                            {imageUrl ? (
                              <img src={imageUrl} alt="" className="h-12 w-12 shrink-0 rounded-lg border border-border/60 object-cover" />
                            ) : (
                              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground">
                                <Package className="h-5 w-5" />
                              </div>
                            )}
                            <span className="min-w-0 flex-1 truncate text-sm font-medium">
                              {product.name || 'Unnamed product'}
                            </span>
                            <span className="shrink-0 rounded-md bg-muted/70 px-2 py-1 text-sm font-semibold tabular-nums text-foreground">
                              ৳{product.price ?? 0}
                            </span>
                          </label>
                        );
                      })}
                    </div>
                    <div className="flex items-center justify-between border-t border-border/70 bg-muted/20 px-4 py-2.5 text-xs text-muted-foreground">
                      <span>{loading ? 'Loading products...' : `Showing ${filteredProducts.length} of ${products.length} products`}</span>
                      <span>{section.productIds.length} selected</span>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </section>
      </div>
    </AdminLayout>
  );
}
