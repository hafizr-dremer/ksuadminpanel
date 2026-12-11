import { useEffect, useState, useRef } from 'react';
import { AdminLayout } from '@/components/admin/AdminLayout';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from '@/components/ui/command';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Search, Plus, Edit, Trash2, MoreHorizontal, Check, ChevronsUpDown, Upload, X, Star, Link, AlertTriangle, Images } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { useToast } from '@/hooks/use-toast';
import { Switch } from '@/components/ui/switch';
import { cn } from '@/lib/utils';
import type { Json } from '@/integrations/supabase/types';

interface GalleryImage {
  id?: string;
  url: string;
  isNew?: boolean;
}

interface Category {
  id: string;
  name: string;
}

interface Subcategory {
  id: string;
  name: string;
  category_id: string;
}

interface Product {
  id: string;
  name: string | null;
  brand: string | null;
  unit: string | null;
  attributes: Json | null;
  description: string | null;
  main_price: number | null;
  discount_price: number | null;
  stock: number | null;
  category: string | null;
  category_id: string | null;
  subcategory_id: string | null;
  image_url: string | null;
  is_active: boolean | null;
  is_bestseller: boolean | null;
  color_options: string | null;
  size_options: string | null;
}

const UNIT_OPTIONS = [
  '100 g',
  '250 g',
  '500 g',
  '750 g',
  '1 kg',
  '2 kg',
  '5 kg',
  '10 kg',
  '100 ml',
  '250 ml',
  '500 ml',
  '1 litre',
  '2 litre',
  '5 litre',
  '1 piece',
  '1 packet',
  '1 bottle',
  '1 jar',
  '1 box',
];

function asJsonObject(value: Json | null | undefined): Record<string, Json> {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? value as Record<string, Json>
    : {};
}

function readProductAttribute(value: Json | null | undefined, key: string): string | null {
  const attribute = asJsonObject(value)[key];
  return typeof attribute === 'string' ? attribute : null;
}

function parseOptions(optionsStr: string | null): string[] {
  if (!optionsStr || optionsStr === "'{}'" || optionsStr === '{}') return [];
  try {
    const parsed = JSON.parse(optionsStr);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return optionsStr.split(',').map(s => s.trim()).filter(Boolean);
  }
}

export default function Products() {
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [subcategories, setSubcategories] = useState<Subcategory[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [categoryOpen, setCategoryOpen] = useState(false);
  const [subcategoryOpen, setSubcategoryOpen] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [galleryImages, setGalleryImages] = useState<GalleryImage[]>([]);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { toast } = useToast();

  const [formData, setFormData] = useState({
    name: '',
    brand: '',
    unit: '',
    custom_unit: '',
    description: '',
    price: '',
    discount_price: '',
    stock: '',
    category_id: '',
    subcategory_id: '',
    image_url: '',
    is_active: true,
    is_bestseller: false,
  });
  const [imageUrlInput, setImageUrlInput] = useState('');

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    const [productsRes, categoriesRes, subcategoriesRes] = await Promise.all([
      supabase.from('products').select('*').order('created_at', { ascending: false }),
      supabase.from('categories').select('id, name').order('name', { ascending: true }),
      supabase.from('subcategories').select('id, name, category_id').order('name', { ascending: true })
    ]);

    if (productsRes.error) {
      toast({ title: 'Error', description: 'Failed to load products', variant: 'destructive' });
    } else {
      setProducts((productsRes.data || []).map(product => ({
        ...product,
        brand: readProductAttribute(product.attributes, 'brand'),
        unit: readProductAttribute(product.attributes, 'unit') || parseOptions(product.size_options)[0] || null,
      })));
    }
    
    if (!categoriesRes.error) setCategories(categoriesRes.data || []);
    if (!subcategoriesRes.error) setSubcategories(subcategoriesRes.data || []);
    
    setLoading(false);
  };

  const fileToBase64 = (file: File): Promise<string> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.readAsDataURL(file);
      reader.onload = () => resolve(reader.result as string);
      reader.onerror = error => reject(error);
    });
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    setUploading(true);
    
    try {
      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        if (!file.type.startsWith('image/')) continue;

        const entityId = editingProduct?.id || `temp_${Date.now()}`;
        const imageData = await fileToBase64(file);
        
        const { data, error } = await supabase.functions.invoke('process-image', {
          body: {
            imageData,
            entityType: 'product',
            entityId,
            imageRole: 'gallery',
            sortOrder: galleryImages.length + i
          }
        });

        if (error) throw error;
        
        if (data?.images?.[0]?.url) {
          const originalUrl = data.images.find((img: any) => img.type === 'original')?.url || data.images[0].url;
          setGalleryImages(prev => [...prev, { url: originalUrl, isNew: true }]);
        }
      }
      toast({ title: 'Success', description: `${files.length} image(s) processed` });
    } catch (error: any) {
      console.error('Image upload error:', error);
      toast({ title: 'Error', description: error.message || 'Failed to process image', variant: 'destructive' });
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const removeGalleryImage = (index: number) => {
    setGalleryImages(prev => prev.filter((_, i) => i !== index));
  };

  const handleImageUrlSubmit = () => {
    if (imageUrlInput.trim()) {
      setGalleryImages(prev => [...prev, { url: imageUrlInput.trim(), isNew: true }]);
      setImageUrlInput('');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (formData.unit === 'custom' && !formData.custom_unit.trim()) {
      toast({ title: 'Unit is required', description: 'Enter the custom product unit.', variant: 'destructive' });
      return;
    }

    const selectedCategory = categories.find(c => c.id === formData.category_id);
    const unit = formData.unit === 'custom' ? formData.custom_unit.trim() : formData.unit;
    const attributes = {
      ...asJsonObject(editingProduct?.attributes),
      brand: formData.brand.trim() || null,
      unit: unit || null,
    };

    const mainImageUrl = galleryImages.length > 0 ? galleryImages[0].url : '';

    const productData = {
      name: formData.name,
      attributes,
      description: formData.description,
      price: parseFloat(formData.price) || 0,
      discount_price: formData.discount_price ? parseFloat(formData.discount_price) : null,
      stock: parseFloat(formData.stock) || 0,
      category: selectedCategory?.name || '',
      category_id: formData.category_id || null,
      subcategory_id: formData.subcategory_id || null,
      image_url: mainImageUrl,
      is_active: formData.is_active,
      is_bestseller: formData.is_bestseller,
      size_options: JSON.stringify(unit ? [unit] : [])
    };

    if (editingProduct) {
      const { error } = await supabase
        .from('products')
        .update(productData)
        .eq('id', editingProduct.id);

      if (error) {
        toast({ title: 'Error', description: 'Failed to update product', variant: 'destructive' });
        return;
      }

      // Save gallery images to product_images table
      await supabase.from('product_images').delete().eq('product_id', editingProduct.id);
      if (galleryImages.length > 0) {
        const imageInserts = galleryImages.map((img, idx) => ({
          product_id: editingProduct.id,
          image_url: img.url,
          image_type: 'original',
          image_role: idx === 0 ? 'thumbnail' : 'gallery',
          sort_order: idx
        }));
        await supabase.from('product_images').insert(imageInserts);
      }

      toast({ title: 'Success', description: 'Product updated' });
      setIsDialogOpen(false);
      fetchData();
    } else {
      const { data: newProduct, error } = await supabase.from('products').insert(productData).select().single();

      if (error) {
        toast({ title: 'Error', description: 'Failed to create product', variant: 'destructive' });
        return;
      }

      // Save gallery images
      if (galleryImages.length > 0 && newProduct) {
        const imageInserts = galleryImages.map((img, idx) => ({
          product_id: newProduct.id,
          image_url: img.url,
          image_type: 'original',
          image_role: idx === 0 ? 'thumbnail' : 'gallery',
          sort_order: idx
        }));
        await supabase.from('product_images').insert(imageInserts);
      }

      toast({ title: 'Success', description: 'Product created' });
      setIsDialogOpen(false);
      fetchData();
    }
  };

  const getStockStatus = (stock: number) => {
    if (stock <= 0) return { label: 'Out of Stock', variant: 'destructive' as const };
    if (stock <= 10) return { label: 'Low Stock', variant: 'secondary' as const };
    return { label: 'In Stock', variant: 'default' as const };
  };

  const deleteProduct = async (id: string) => {
    const { error } = await supabase.from('products').delete().eq('id', id);
    if (error) {
      toast({ title: 'Error', description: 'Failed to delete product', variant: 'destructive' });
    } else {
      toast({ title: 'Success', description: 'Product deleted' });
      fetchData();
    }
  };

  const openEditDialog = async (product: Product) => {
    setEditingProduct(product);
    const savedUnit = product.unit?.trim() || parseOptions(product.size_options)[0] || '';
    const isKnownUnit = UNIT_OPTIONS.includes(savedUnit);
    setFormData({
      name: product.name || '',
      brand: product.brand || '',
      unit: isKnownUnit ? savedUnit : savedUnit ? 'custom' : '',
      custom_unit: isKnownUnit ? '' : savedUnit,
      description: product.description || '',
      price: (product.main_price ?? 0).toString(),
      discount_price: product.discount_price?.toString() || '',
      stock: (product.stock ?? 0).toString(),
      category_id: product.category_id || '',
      subcategory_id: product.subcategory_id || '',
      image_url: product.image_url || '',
      is_active: product.is_active ?? true,
      is_bestseller: product.is_bestseller ?? false,
    });

    // Fetch existing gallery images
    const { data: images } = await supabase
      .from('product_images')
      .select('id, image_url')
      .eq('product_id', product.id)
      .order('sort_order', { ascending: true });

    if (images && images.length > 0) {
      setGalleryImages(images.map(img => ({ id: img.id, url: img.image_url })));
    } else if (product.image_url) {
      setGalleryImages([{ url: product.image_url }]);
    } else {
      setGalleryImages([]);
    }

    setImageUrlInput('');
    setIsDialogOpen(true);
  };

  const openCreateDialog = () => {
    setEditingProduct(null);
    setFormData({
      name: '',
      brand: '',
      unit: '',
      custom_unit: '',
      description: '',
      price: '',
      discount_price: '',
      stock: '',
      category_id: '',
      subcategory_id: '',
      image_url: '',
      is_active: true,
      is_bestseller: false,
    });
    setGalleryImages([]);
    setImageUrlInput('');
    setIsDialogOpen(true);
  };

  const filteredProducts = products.filter(product =>
    product.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    product.category.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const filteredSubcategories = subcategories.filter(
    sub => sub.category_id === formData.category_id
  );

  const getCategoryName = (categoryId: string | null) => {
    if (!categoryId) return 'No category';
    return categories.find(c => c.id === categoryId)?.name || 'Unknown';
  };

  const getSubcategoryName = (subcategoryId: string | null) => {
    if (!subcategoryId) return null;
    return subcategories.find(s => s.id === subcategoryId)?.name;
  };

  return (
    <AdminLayout>
      <div className="mb-8 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-foreground">Products</h1>
          <p className="text-muted-foreground">Manage your product catalog</p>
        </div>
        <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
          <DialogTrigger asChild>
            <Button onClick={openCreateDialog} className="bg-accent text-accent-foreground hover:bg-accent/90">
              <Plus className="mr-2 h-4 w-4" /> Add Product
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>{editingProduct ? 'Edit Product' : 'Add New Product'}</DialogTitle>
            </DialogHeader>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-2">
                <Label>Name</Label>
                <Input value={formData.name} onChange={(e) => setFormData({ ...formData, name: e.target.value })} required />
              </div>

              <div className="space-y-2">
                <Label>Brand</Label>
                <Input
                  value={formData.brand}
                  onChange={(e) => setFormData({ ...formData, brand: e.target.value })}
                  placeholder="e.g., Pran, Radhuni, or a local brand"
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label>Category</Label>
                  <Popover open={categoryOpen} onOpenChange={setCategoryOpen}>
                    <PopoverTrigger asChild>
                      <Button
                        variant="outline"
                        role="combobox"
                        aria-expanded={categoryOpen}
                        className="w-full justify-between"
                      >
                        {formData.category_id
                          ? categories.find(c => c.id === formData.category_id)?.name
                          : "Select category..."}
                        <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent className="w-full p-0" align="start">
                      <Command>
                        <CommandInput placeholder="Search category..." />
                        <CommandList>
                          <CommandEmpty>No category found.</CommandEmpty>
                          <CommandGroup>
                            {categories.map((category) => (
                              <CommandItem
                                key={category.id}
                                value={category.name}
                                onSelect={() => {
                                  setFormData({ ...formData, category_id: category.id, subcategory_id: '' });
                                  setCategoryOpen(false);
                                }}
                              >
                                <Check
                                  className={cn(
                                    "mr-2 h-4 w-4",
                                    formData.category_id === category.id ? "opacity-100" : "opacity-0"
                                  )}
                                />
                                {category.name}
                              </CommandItem>
                            ))}
                          </CommandGroup>
                        </CommandList>
                      </Command>
                    </PopoverContent>
                  </Popover>
                </div>

                <div className="space-y-2">
                  <Label>Subcategory</Label>
                  <Popover open={subcategoryOpen} onOpenChange={setSubcategoryOpen}>
                    <PopoverTrigger asChild>
                      <Button
                        variant="outline"
                        role="combobox"
                        aria-expanded={subcategoryOpen}
                        className="w-full justify-between"
                        disabled={!formData.category_id}
                      >
                        {formData.subcategory_id
                          ? subcategories.find(s => s.id === formData.subcategory_id)?.name
                          : "Select subcategory..."}
                        <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent className="w-full p-0" align="start">
                      <Command>
                        <CommandInput placeholder="Search subcategory..." />
                        <CommandList>
                          <CommandEmpty>No subcategory found.</CommandEmpty>
                          <CommandGroup>
                            {filteredSubcategories.map((subcategory) => (
                              <CommandItem
                                key={subcategory.id}
                                value={subcategory.name}
                                onSelect={() => {
                                  setFormData({ ...formData, subcategory_id: subcategory.id });
                                  setSubcategoryOpen(false);
                                }}
                              >
                                <Check
                                  className={cn(
                                    "mr-2 h-4 w-4",
                                    formData.subcategory_id === subcategory.id ? "opacity-100" : "opacity-0"
                                  )}
                                />
                                {subcategory.name}
                              </CommandItem>
                            ))}
                          </CommandGroup>
                        </CommandList>
                      </Command>
                    </PopoverContent>
                  </Popover>
                </div>
              </div>

              <div className="space-y-2">
                <Label>Description</Label>
                <Textarea value={formData.description} onChange={(e) => setFormData({ ...formData, description: e.target.value })} />
              </div>

              <div className="grid gap-4 sm:grid-cols-3">
                <div className="space-y-2">
                  <Label>Price</Label>
                  <Input type="number" step="0.01" value={formData.price} onChange={(e) => setFormData({ ...formData, price: e.target.value })} required />
                </div>
                <div className="space-y-2">
                  <Label>Discount Price</Label>
                  <Input type="number" step="0.01" value={formData.discount_price} onChange={(e) => setFormData({ ...formData, discount_price: e.target.value })} />
                </div>
                <div className="space-y-2">
                  <Label>Stock</Label>
                  <Input type="number" value={formData.stock} onChange={(e) => setFormData({ ...formData, stock: e.target.value })} />
                </div>
              </div>

              <div className="space-y-2">
                <Label className="flex items-center gap-2">
                  <Images className="h-4 w-4" />
                  Product Gallery ({galleryImages.length} images)
                </Label>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  multiple
                  onChange={handleImageUpload}
                  className="hidden"
                />
                
                {galleryImages.length > 0 && (
                  <div className="grid grid-cols-3 gap-2">
                    {galleryImages.map((img, index) => (
                      <div 
                        key={img.id || index} 
                        draggable
                        onDragStart={(e) => {
                          e.dataTransfer.setData('text/plain', index.toString());
                          e.currentTarget.classList.add('opacity-50');
                        }}
                        onDragEnd={(e) => {
                          e.currentTarget.classList.remove('opacity-50');
                        }}
                        onDragOver={(e) => {
                          e.preventDefault();
                          e.currentTarget.classList.add('ring-2', 'ring-accent');
                        }}
                        onDragLeave={(e) => {
                          e.currentTarget.classList.remove('ring-2', 'ring-accent');
                        }}
                        onDrop={(e) => {
                          e.preventDefault();
                          e.currentTarget.classList.remove('ring-2', 'ring-accent');
                          const fromIndex = parseInt(e.dataTransfer.getData('text/plain'));
                          const toIndex = index;
                          if (fromIndex !== toIndex) {
                            setGalleryImages(prev => {
                              const newImages = [...prev];
                              const [moved] = newImages.splice(fromIndex, 1);
                              newImages.splice(toIndex, 0, moved);
                              return newImages;
                            });
                          }
                        }}
                        className="relative aspect-square rounded-lg overflow-hidden border border-border group cursor-grab active:cursor-grabbing"
                      >
                        <img src={img.url} alt={`Gallery ${index + 1}`} className="w-full h-full object-cover pointer-events-none" />
                        {index === 0 && (
                          <Badge className="absolute bottom-1 left-1 text-xs bg-primary/80">Main</Badge>
                        )}
                        <Button
                          type="button"
                          variant="destructive"
                          size="icon"
                          className="absolute top-1 right-1 h-6 w-6 opacity-0 group-hover:opacity-100 transition-opacity"
                          onClick={() => removeGalleryImage(index)}
                        >
                          <X className="h-3 w-3" />
                        </Button>
                      </div>
                    ))}
                  </div>
                )}

                <Button
                  type="button"
                  variant="outline"
                  className="w-full h-20 flex flex-col gap-1"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={uploading}
                >
                  <Upload className="h-6 w-6 text-muted-foreground" />
                  <span className="text-sm text-muted-foreground">
                    {uploading ? 'Uploading...' : 'Add images (multiple allowed)'}
                  </span>
                </Button>
              </div>

              <div className="space-y-2">
                <Label>Or paste image URL</Label>
                <div className="flex gap-2">
                  <Input
                    placeholder="https://example.com/image.jpg"
                    value={imageUrlInput}
                    onChange={(e) => setImageUrlInput(e.target.value)}
                  />
                  <Button
                    type="button"
                    variant="outline"
                    onClick={handleImageUrlSubmit}
                    disabled={!imageUrlInput.trim()}
                  >
                    <Plus className="h-4 w-4" />
                  </Button>
                </div>
              </div>

              <div className="space-y-2">
                <Label>Unit</Label>
                <select
                  className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                  value={formData.unit}
                  onChange={(e) => setFormData({ ...formData, unit: e.target.value, custom_unit: '' })}
                >
                  <option value="">Select unit...</option>
                  {UNIT_OPTIONS.map((unit) => <option key={unit} value={unit}>{unit}</option>)}
                  <option value="custom">Custom</option>
                </select>
                {formData.unit === 'custom' && (
                  <Input
                    value={formData.custom_unit}
                    onChange={(e) => setFormData({ ...formData, custom_unit: e.target.value })}
                    placeholder="Enter a custom unit, e.g., 750 g or 3 litre"
                    required
                  />
                )}
              </div>

              <div className="flex items-center gap-6">
                <div className="flex items-center gap-2">
                  <Switch checked={formData.is_active} onCheckedChange={(checked) => setFormData({ ...formData, is_active: checked })} />
                  <Label>Active</Label>
                </div>
                <div className="flex items-center gap-2">
                  <Switch checked={formData.is_bestseller} onCheckedChange={(checked) => setFormData({ ...formData, is_bestseller: checked })} />
                  <Label>Bestseller</Label>
                </div>
              </div>

              <Button type="submit" className="w-full bg-accent text-accent-foreground hover:bg-accent/90">
                {editingProduct ? 'Update Product' : 'Create Product'}
              </Button>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      <div className="mb-6">
        <div className="relative max-w-md">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Search products..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-10"
          />
        </div>
      </div>

      <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {loading ? (
          Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="h-64 animate-pulse rounded-xl bg-muted" />
          ))
        ) : filteredProducts.length === 0 ? (
          <div className="col-span-full flex h-64 flex-col items-center justify-center text-muted-foreground">
            <p>No products found</p>
          </div>
        ) : (
          filteredProducts.map((product) => {
            const stockStatus = getStockStatus(product.stock);
            return (
              <div key={product.id} className="group rounded-xl border border-border bg-card p-4 shadow-sm transition-shadow hover:shadow-md">
                <div className="mb-4 aspect-square overflow-hidden rounded-lg bg-muted relative">
                  {product.image_url ? (
                    <img src={product.image_url} alt={product.name} className="h-full w-full object-cover" />
                  ) : (
                    <div className="flex h-full items-center justify-center text-4xl">📦</div>
                  )}
                  {product.is_bestseller && (
                    <Badge className="absolute top-2 left-2 bg-yellow-500 text-yellow-950">
                      <Star className="h-3 w-3 mr-1 fill-current" /> Bestseller
                    </Badge>
                  )}
                  {product.stock <= 0 && (
                    <Badge className="absolute top-2 right-2 bg-destructive text-destructive-foreground">
                      <AlertTriangle className="h-3 w-3 mr-1" /> Out of Stock
                    </Badge>
                  )}
                </div>
                <div className="flex items-start justify-between">
                  <div className="flex-1 min-w-0">
                    <h3 className="truncate font-medium text-card-foreground">{product.name}</h3>
                    {product.brand && <p className="text-xs text-muted-foreground">{product.brand}</p>}
                    <p className="text-sm text-muted-foreground">{getCategoryName(product.category_id)}</p>
                    {getSubcategoryName(product.subcategory_id) && (
                      <p className="text-xs text-muted-foreground">{getSubcategoryName(product.subcategory_id)}</p>
                    )}
                    <div className="mt-2 flex items-center gap-2">
                      <span className="font-semibold text-card-foreground">৳{(product.main_price ?? 0).toFixed(2)}</span>
                      {product.discount_price && (
                        <span className="text-sm text-muted-foreground line-through">৳{product.discount_price.toFixed(2)}</span>
                      )}
                    </div>
                    <div className="mt-2 flex flex-wrap items-center gap-2">
                      {product.unit && <Badge variant="outline">{product.unit}</Badge>}
                      <Badge variant="outline" className={product.is_active ? 'bg-success/10 text-success' : 'bg-muted text-muted-foreground'}>
                        {product.is_active ? 'Active' : 'Inactive'}
                      </Badge>
                      <Badge variant={stockStatus.variant} className={cn(
                        stockStatus.variant === 'destructive' && 'bg-destructive/10 text-destructive',
                        stockStatus.variant === 'secondary' && 'bg-warning/10 text-warning'
                      )}>
                        {stockStatus.label}
                      </Badge>
                    </div>
                  </div>
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="ghost" size="icon" className="h-8 w-8">
                        <MoreHorizontal className="h-4 w-4" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem onClick={() => openEditDialog(product)}>
                        <Edit className="mr-2 h-4 w-4" /> Edit
                      </DropdownMenuItem>
                      <DropdownMenuItem onClick={() => deleteProduct(product.id)} className="text-destructive">
                        <Trash2 className="mr-2 h-4 w-4" /> Delete
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>
              </div>
            );
          })
        )}
      </div>
    </AdminLayout>
  );
}