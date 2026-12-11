import { useEffect, useState } from 'react';
import { AdminLayout } from '@/components/admin/AdminLayout';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Search, Plus, Edit, Trash2, MoreHorizontal, Layers, ChevronDown, ChevronRight } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { useToast } from '@/hooks/use-toast';
import { Switch } from '@/components/ui/switch';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';

interface Category {
  id: string;
  name: string;
}

interface Subcategory {
  id: string;
  name: string;
  slug: string;
  category_id: string;
  is_active: boolean;
  display_order: number;
  categories?: Category;
}

export default function Subcategories() {
  const [subcategories, setSubcategories] = useState<Subcategory[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingSubcategory, setEditingSubcategory] = useState<Subcategory | null>(null);
  const [expandedCategories, setExpandedCategories] = useState<Set<string>>(new Set());
  const { toast } = useToast();

  const [formData, setFormData] = useState({
    name: '',
    slug: '',
    category_id: '',
    is_active: true,
    display_order: 0
  });

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    const [subcategoriesRes, categoriesRes] = await Promise.all([
      supabase.from('subcategories').select('*, categories(id, name)').order('display_order', { ascending: true }),
      supabase.from('categories').select('id, name').order('name', { ascending: true })
    ]);

    if (subcategoriesRes.error) {
      toast({ title: 'Error', description: 'Failed to load subcategories', variant: 'destructive' });
    } else {
      setSubcategories(subcategoriesRes.data || []);
    }

    if (!categoriesRes.error) {
      setCategories(categoriesRes.data || []);
      // Expand all categories by default
      setExpandedCategories(new Set((categoriesRes.data || []).map(c => c.id)));
    }

    setLoading(false);
  };

  const generateSlug = (name: string) => {
    return name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!formData.category_id) {
      toast({ title: 'Error', description: 'Please select a category', variant: 'destructive' });
      return;
    }

    const subcategoryData = {
      name: formData.name,
      slug: formData.slug || generateSlug(formData.name),
      category_id: formData.category_id,
      is_active: formData.is_active,
      display_order: formData.display_order
    };

    if (editingSubcategory) {
      const { error } = await supabase
        .from('subcategories')
        .update(subcategoryData)
        .eq('id', editingSubcategory.id);

      if (error) {
        toast({ title: 'Error', description: 'Failed to update subcategory', variant: 'destructive' });
      } else {
        toast({ title: 'Success', description: 'Subcategory updated' });
        setIsDialogOpen(false);
        fetchData();
      }
    } else {
      const { error } = await supabase.from('subcategories').insert(subcategoryData);

      if (error) {
        toast({ title: 'Error', description: 'Failed to create subcategory', variant: 'destructive' });
      } else {
        toast({ title: 'Success', description: 'Subcategory created' });
        setIsDialogOpen(false);
        fetchData();
      }
    }
  };

  const deleteSubcategory = async (id: string) => {
    const { error } = await supabase.from('subcategories').delete().eq('id', id);
    if (error) {
      toast({ title: 'Error', description: 'Failed to delete subcategory', variant: 'destructive' });
    } else {
      toast({ title: 'Success', description: 'Subcategory deleted' });
      fetchData();
    }
  };

  const openEditDialog = (subcategory: Subcategory) => {
    setEditingSubcategory(subcategory);
    setFormData({
      name: subcategory.name,
      slug: subcategory.slug,
      category_id: subcategory.category_id,
      is_active: subcategory.is_active ?? true,
      display_order: subcategory.display_order ?? 0
    });
    setIsDialogOpen(true);
  };

  const openCreateDialog = () => {
    setEditingSubcategory(null);
    setFormData({
      name: '',
      slug: '',
      category_id: '',
      is_active: true,
      display_order: subcategories.length
    });
    setIsDialogOpen(true);
  };

  const toggleCategory = (categoryId: string) => {
    setExpandedCategories(prev => {
      const newSet = new Set(prev);
      if (newSet.has(categoryId)) {
        newSet.delete(categoryId);
      } else {
        newSet.add(categoryId);
      }
      return newSet;
    });
  };

  const filteredSubcategories = subcategories.filter(subcategory =>
    subcategory.name.toLowerCase().includes(searchQuery.toLowerCase())
  );

  // Group subcategories by category
  const groupedSubcategories = categories.reduce((acc, category) => {
    const subs = filteredSubcategories.filter(sub => sub.category_id === category.id);
    if (subs.length > 0 || !searchQuery) {
      acc[category.id] = {
        category,
        subcategories: subs
      };
    }
    return acc;
  }, {} as Record<string, { category: Category; subcategories: Subcategory[] }>);

  return (
    <AdminLayout>
      <div className="mb-8 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-foreground">Subcategories</h1>
          <p className="text-muted-foreground">Manage product subcategories</p>
        </div>
        <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
          <DialogTrigger asChild>
            <Button onClick={openCreateDialog} className="bg-accent text-accent-foreground hover:bg-accent/90">
              <Plus className="mr-2 h-4 w-4" /> Add Subcategory
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-lg">
            <DialogHeader>
              <DialogTitle>{editingSubcategory ? 'Edit Subcategory' : 'Add New Subcategory'}</DialogTitle>
            </DialogHeader>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-2">
                <Label>Parent Category</Label>
                <Select value={formData.category_id} onValueChange={(value) => setFormData({ ...formData, category_id: value })}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select a category" />
                  </SelectTrigger>
                  <SelectContent>
                    {categories.map((category) => (
                      <SelectItem key={category.id} value={category.id}>
                        {category.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label>Name</Label>
                  <Input 
                    value={formData.name} 
                    onChange={(e) => setFormData({ ...formData, name: e.target.value, slug: generateSlug(e.target.value) })} 
                    required 
                  />
                </div>
                <div className="space-y-2">
                  <Label>Slug</Label>
                  <Input 
                    value={formData.slug} 
                    onChange={(e) => setFormData({ ...formData, slug: e.target.value })} 
                    placeholder="auto-generated"
                  />
                </div>
              </div>
              <div className="space-y-2">
                <Label>Display Order</Label>
                <Input 
                  type="number" 
                  value={formData.display_order} 
                  onChange={(e) => setFormData({ ...formData, display_order: parseInt(e.target.value) || 0 })} 
                />
              </div>
              <div className="flex items-center gap-2">
                <Switch checked={formData.is_active} onCheckedChange={(checked) => setFormData({ ...formData, is_active: checked })} />
                <Label>Active</Label>
              </div>
              <Button type="submit" className="w-full bg-accent text-accent-foreground hover:bg-accent/90">
                {editingSubcategory ? 'Update Subcategory' : 'Create Subcategory'}
              </Button>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      <div className="mb-6">
        <div className="relative max-w-md">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Search subcategories..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-10"
          />
        </div>
      </div>

      {loading ? (
        <div className="space-y-4">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="h-32 animate-pulse rounded-xl bg-muted" />
          ))}
        </div>
      ) : Object.keys(groupedSubcategories).length === 0 ? (
        <div className="flex h-48 flex-col items-center justify-center text-muted-foreground">
          <Layers className="mb-2 h-12 w-12" />
          <p>No subcategories found</p>
        </div>
      ) : (
        <div className="space-y-4">
          {Object.values(groupedSubcategories).map(({ category, subcategories: subs }) => (
            <Collapsible
              key={category.id}
              open={expandedCategories.has(category.id)}
              onOpenChange={() => toggleCategory(category.id)}
            >
              <div className="rounded-xl border border-border bg-card overflow-hidden">
                <CollapsibleTrigger asChild>
                  <button className="w-full flex items-center justify-between p-4 hover:bg-muted/50 transition-colors">
                    <div className="flex items-center gap-3">
                      {expandedCategories.has(category.id) ? (
                        <ChevronDown className="h-5 w-5 text-muted-foreground" />
                      ) : (
                        <ChevronRight className="h-5 w-5 text-muted-foreground" />
                      )}
                      <h3 className="text-lg font-semibold text-card-foreground">{category.name}</h3>
                      <Badge variant="secondary" className="ml-2">
                        {subs.length} subcategories
                      </Badge>
                    </div>
                  </button>
                </CollapsibleTrigger>
                <CollapsibleContent>
                  {subs.length === 0 ? (
                    <div className="px-4 pb-4 text-sm text-muted-foreground">
                      No subcategories in this category
                    </div>
                  ) : (
                    <div className="grid gap-3 p-4 pt-0 sm:grid-cols-2 lg:grid-cols-3">
                      {subs.map((subcategory) => (
                        <div key={subcategory.id} className="group rounded-lg border border-border bg-background p-3 shadow-sm transition-shadow hover:shadow-md">
                          <div className="flex items-start justify-between">
                            <div className="flex-1 min-w-0">
                              <h4 className="truncate font-medium text-card-foreground">{subcategory.name}</h4>
                              <p className="text-sm text-muted-foreground truncate">{subcategory.slug}</p>
                              <div className="mt-2 flex items-center gap-2">
                                <Badge variant="outline" className={subcategory.is_active ? 'bg-success/10 text-success' : 'bg-muted text-muted-foreground'}>
                                  {subcategory.is_active ? 'Active' : 'Inactive'}
                                </Badge>
                                <Badge variant="outline" className="text-muted-foreground">
                                  Order: {subcategory.display_order}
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
                                <DropdownMenuItem onClick={() => openEditDialog(subcategory)}>
                                  <Edit className="mr-2 h-4 w-4" /> Edit
                                </DropdownMenuItem>
                                <DropdownMenuItem onClick={() => deleteSubcategory(subcategory.id)} className="text-destructive">
                                  <Trash2 className="mr-2 h-4 w-4" /> Delete
                                </DropdownMenuItem>
                              </DropdownMenuContent>
                            </DropdownMenu>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </CollapsibleContent>
              </div>
            </Collapsible>
          ))}
        </div>
      )}
    </AdminLayout>
  );
}