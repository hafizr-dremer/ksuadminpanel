import { useEffect, useState, useRef } from 'react';
import { AdminLayout } from '@/components/admin/AdminLayout';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { 
  Palette, 
  Save, 
  FileText, 
  Share2,
  Plus,
  Pencil,
  Trash2,
  Facebook,
  Instagram,
  Youtube,
  MessageCircle,
  Twitter,
  Linkedin,
  Globe,
  Music2,
  Send,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  ChevronDown,
  Upload,
  Loader2
} from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import type { Json } from '@/integrations/supabase/types';
import { FRONTEND_STORE_ID } from '@/lib/storeConstants';
import { useToast } from '@/hooks/use-toast';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';

interface SocialLink {
  id: string;
  platform: string;
  url: string | null;
  is_active: boolean;
  display_order: number;
}

const PLATFORM_OPTIONS = [
  { value: 'Facebook', icon: Facebook },
  { value: 'Instagram', icon: Instagram },
  { value: 'TikTok', icon: Music2 },
  { value: 'YouTube', icon: Youtube },
  { value: 'WhatsApp', icon: MessageCircle },
  { value: 'Twitter', icon: Twitter },
  { value: 'LinkedIn', icon: Linkedin },
  { value: 'Telegram', icon: Send },
  { value: 'Other', icon: Globe },
];

const getPlatformIcon = (platform: string) => {
  const found = PLATFORM_OPTIONS.find(p => p.value.toLowerCase() === platform.toLowerCase());
  return found ? found.icon : Globe;
};

const DEFAULT_STORE_IMAGE = '/khidmatul-ummah-shop-logo.png';

const STORE_CONTENT_SECTIONS = [
  {
    id: 'homepage',
    title: 'Homepage',
    target: 'site',
    fields: [
      { key: 'promo_bar_bn', label: 'Announcement bar', multiline: true },
      { key: 'hero_title', label: 'Hero title', multiline: true },
      { key: 'hero_highlight', label: 'Hero highlighted text' },
      { key: 'hero_subtitle_bn', label: 'Hero subtitle (Bangla)', multiline: true },
      { key: 'hero_badge', label: 'Hero badge' },
      { key: 'hero_card_title', label: 'Hero card title' },
      { key: 'hero_card_subtitle_bn', label: 'Hero card subtitle (Bangla)' },
      { key: 'hero_stats', label: 'Hero statistics (one per line: value | label)', multiline: true },
      { key: 'hero_cta_primary', label: 'Primary button' },
      { key: 'hero_cta_whatsapp', label: 'WhatsApp button' },
      { key: 'mission_quote_bn', label: 'Mission statement (Bangla)', multiline: true },
      { key: 'categories_heading', label: 'Categories heading' },
      { key: 'categories_subtitle_bn', label: 'Categories subtitle (Bangla)' },
      { key: 'trust_badges', label: 'Trust badges (one per line: title | subtitle)', multiline: true },
      { key: 'bestsellers_heading', label: 'Bestsellers heading' },
      { key: 'bestsellers_subtitle_bn', label: 'Bestsellers subtitle (Bangla)' },
      { key: 'todays_deal_label', label: "Today's deal label" },
      { key: 'todays_deal_heading', label: "Today's deal heading" },
      { key: 'todays_deal_subtitle_bn', label: "Today's deal subtitle (Bangla)" },
      { key: 'special_offers_label', label: 'Special offers label' },
      { key: 'special_offers_heading', label: 'Special offers heading' },
      { key: 'special_offers_subtitle_bn', label: 'Special offers subtitle (Bangla)' },
      { key: 'reviews_heading', label: 'Reviews heading' },
      { key: 'reviews_subtitle', label: 'Reviews subtitle', multiline: true },
      { key: 'cta_title', label: 'Bottom call-to-action heading', multiline: true },
      { key: 'cta_subtitle_bn', label: 'Bottom call-to-action subtitle (Bangla)', multiline: true },
      { key: 'cta_browse', label: 'Browse button' },
      { key: 'cta_place_order', label: 'Place-order button' },
      { key: 'footer_quote_bn', label: 'Footer statement (Bangla)', multiline: true },
      { key: 'footer_explore_heading', label: 'Footer explore heading' },
      { key: 'footer_contact_heading', label: 'Footer contact heading' },
    ],
  },
  {
    id: 'contact',
    title: 'Contact information',
    target: 'contact',
    fields: [
      { key: 'phone', label: 'Phone / WhatsApp number' },
      { key: 'email', label: 'Contact email' },
      { key: 'location', label: 'Business address', multiline: true },
      { key: 'order_hours', label: "Order hours (use 'always' for 24-hour service)" },
    ],
  },
  {
    id: 'about',
    title: 'About page',
    target: 'site',
    fields: [
      { key: 'about_quote_bn', label: 'About introduction (Bangla)', multiline: true },
      { key: 'about_mission_title', label: 'Mission heading' },
      { key: 'about_mission_body', label: 'Mission text', multiline: true },
      { key: 'about_vision_title', label: 'Vision heading' },
      { key: 'about_vision_body', label: 'Vision text', multiline: true },
      { key: 'about_trust_heading', label: 'Trust section heading' },
      { key: 'about_trust_items', label: 'Trust cards (one per line: title | description)', multiline: true },
    ],
  },
] as const;

const asObject = (value: unknown): Record<string, Json | undefined> =>
  value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, Json | undefined>)
    : {};

const isTextListField = (key: string) =>
  key === 'hero_stats' || key === 'trust_badges' || key === 'about_trust_items';

const formatStoreContentValue = (key: string, value: unknown) => {
  if (!Array.isArray(value) || !isTextListField(key)) return typeof value === 'string' ? value : '';
  const firstKey = key === 'hero_stats' ? 'k' : 't';
  const secondKey = key === 'hero_stats' ? 'v' : 'b';
  return value
    .map((item) => {
      const row = asObject(item);
      return `${typeof row[firstKey] === 'string' ? row[firstKey] : ''} | ${typeof row[secondKey] === 'string' ? row[secondKey] : ''}`;
    })
    .join('\n');
};

const parseStoreContentValue = (key: string, value: string, existingValue: unknown): Json => {
  if (!isTextListField(key)) return value;
  const firstKey = key === 'hero_stats' ? 'k' : 't';
  const secondKey = key === 'hero_stats' ? 'v' : 'b';
  const existingRows = Array.isArray(existingValue) ? existingValue : [];
  return value
    .split('\n')
    .map((line, index): Json | null => {
      const [first, ...rest] = line.split('|');
      const firstValue = first?.trim() || '';
      const secondValue = rest.join('|').trim();
      if (!firstValue && !secondValue) return null;
      return {
        ...asObject(existingRows[index]),
        [firstKey]: firstValue,
        [secondKey]: secondValue,
      };
    })
    .filter((row): row is Json => row !== null);
};

export default function Appearance() {
  const [socialLinks, setSocialLinks] = useState<SocialLink[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [storeContent, setStoreContent] = useState<Record<string, string>>({});
  const [savingStoreContent, setSavingStoreContent] = useState(false);
  const [activeStoreContentSection, setActiveStoreContentSection] = useState('homepage');
  const [storefrontImages, setStorefrontImages] = useState({
    banner: DEFAULT_STORE_IMAGE,
    logo: DEFAULT_STORE_IMAGE,
  });
  const [uploadingImage, setUploadingImage] = useState<'banner' | 'logo' | null>(null);
  const { toast } = useToast();

  const bannerImageInputRef = useRef<HTMLInputElement>(null);
  const logoImageInputRef = useRef<HTMLInputElement>(null);

  // Social link dialog state
  const [socialDialogOpen, setSocialDialogOpen] = useState(false);
  const [editingSocialLink, setEditingSocialLink] = useState<SocialLink | null>(null);
  const [socialForm, setSocialForm] = useState({ platform: '', url: '' });

  useEffect(() => {
    fetchAll();
  }, []);

  const fetchAll = async () => {
    await Promise.all([
      fetchSocialLinks(),
      fetchStorefrontContent(),
    ]);
    setLoading(false);
  };

  const fetchStorefrontContent = async () => {
    const [{ data, error }, { data: siteSettings, error: settingsError }] = await Promise.all([
      supabase
        .from('store_settings')
        .select('branding')
        .eq('store_id', FRONTEND_STORE_ID)
        .maybeSingle(),
      supabase
        .from('site_settings')
        .select('key, value'),
    ]);

    if (error) {
      toast({ title: 'Error', description: 'Failed to load storefront content', variant: 'destructive' });
      return;
    }
    if (settingsError) {
      toast({ title: 'Error', description: 'Failed to load contact settings', variant: 'destructive' });
    }

    const branding = asObject(data?.branding);
    const values: Record<string, string> = {};
    for (const section of STORE_CONTENT_SECTIONS) {
      const source = asObject(branding[section.target]);
      for (const field of section.fields) {
        values[field.key] = formatStoreContentValue(field.key, source[field.key]);
      }
    }
    const savedSettings = new Map((siteSettings ?? []).map(({ key, value }) => {
      const wrappedValue = asObject(value).value;
      const settingValue = typeof wrappedValue === 'string'
        ? wrappedValue
        : typeof value === 'string'
          ? value
          : null;
      return [key, settingValue] as const;
    }));
    for (const [settingKey, fieldKey] of [
      ['contact_phone', 'phone'],
      ['contact_email', 'email'],
      ['address', 'location'],
    ]) {
      const settingValue = savedSettings.get(settingKey);
      if (settingValue !== undefined && settingValue !== null) {
        values[fieldKey] = settingValue;
      }
    }
    setStoreContent(values);
    const site = asObject(branding.site);
    const banners = branding.banners;
    const bannerImage = Array.isArray(banners)
      ? banners
        .map((banner) => asObject(banner).image)
        .find((image): image is string => typeof image === 'string' && image.trim().length > 0)
      : undefined;
    const legacyBanner = typeof branding.banner_image === 'string' ? branding.banner_image : '';
    const placeholderImage = typeof site.placeholder_image === 'string' ? site.placeholder_image : '';
    const logoImage = typeof site.logo_url === 'string' ? site.logo_url : '';

    setStorefrontImages({
      banner: bannerImage || legacyBanner || placeholderImage || DEFAULT_STORE_IMAGE,
      logo: logoImage || DEFAULT_STORE_IMAGE,
    });
  };

  const saveStorefrontContent = async () => {
    setSavingStoreContent(true);
    const { data, error: readError } = await supabase
      .from('store_settings')
      .select('branding')
      .eq('store_id', FRONTEND_STORE_ID)
      .maybeSingle();

    if (readError || !data) {
      toast({
        title: 'Error',
        description: readError?.message || 'Store settings are missing. Apply the storefront content migration first.',
        variant: 'destructive',
      });
      setSavingStoreContent(false);
      return;
    }

    const branding = asObject(data.branding);
    const mergedBranding: Record<string, Json | undefined> = { ...branding };
    for (const section of STORE_CONTENT_SECTIONS) {
      const existing = asObject(branding[section.target]);
      const updates = Object.fromEntries(section.fields.map((field) => [
        field.key,
        parseStoreContentValue(
          field.key,
          storeContent[field.key] ?? '',
          existing[field.key],
        ),
      ])) as Record<string, Json>;
      mergedBranding[section.target] = { ...existing, ...updates };
    }

    const [storefrontResult, settingsResult] = await Promise.all([
      supabase
        .from('store_settings')
        .update({ branding: mergedBranding })
        .eq('store_id', FRONTEND_STORE_ID),
      supabase
        .from('site_settings')
        .upsert([
          { key: 'contact_phone', value: { value: storeContent.phone ?? '' } },
          { key: 'contact_email', value: { value: storeContent.email ?? '' } },
          { key: 'address', value: { value: storeContent.location ?? '' } },
        ], { onConflict: 'key' }),
    ]);

    if (storefrontResult.error || settingsResult.error) {
      const errors = [storefrontResult.error, settingsResult.error]
        .filter((saveError): saveError is NonNullable<typeof saveError> => saveError !== null)
        .map((saveError) => saveError.message);
      toast({
        title: storefrontResult.error && settingsResult.error ? 'Save failed' : 'Partially saved',
        description: errors.join('; '),
        variant: 'destructive',
      });
    } else {
      toast({ title: 'Success', description: 'Store content saved' });
    }
    setSavingStoreContent(false);
  };

  const uploadStorefrontImage = async (kind: 'banner' | 'logo', file: File) => {
    if (!file.type.startsWith('image/')) {
      toast({ title: 'Invalid file', description: 'Choose an image file', variant: 'destructive' });
      return;
    }

    setUploadingImage(kind);
    try {
      const { data, error: readError } = await supabase
        .from('store_settings')
        .select('branding')
        .eq('store_id', FRONTEND_STORE_ID)
        .maybeSingle();

      if (readError || !data) {
        toast({
          title: 'Error',
          description: readError?.message || 'Store settings could not be found',
          variant: 'destructive',
        });
        return;
      }

      const extension = file.name.split('.').pop()?.replace(/[^a-z0-9]/gi, '').toLowerCase() || 'img';
      const path = `${FRONTEND_STORE_ID}/${kind}-${Date.now()}.${extension}`;
      const { error: uploadError } = await supabase.storage
        .from('banner-images')
        .upload(path, file, { cacheControl: '3600', contentType: file.type, upsert: false });

      if (uploadError) {
        toast({ title: 'Upload failed', description: uploadError.message, variant: 'destructive' });
        return;
      }

      const publicUrl = supabase.storage.from('banner-images').getPublicUrl(path).data.publicUrl;
      const branding = asObject(data.branding);
      const updatedBranding: Record<string, Json | undefined> = { ...branding };

      if (kind === 'logo') {
        updatedBranding.site = {
          ...asObject(branding.site),
          logo_url: publicUrl,
        };
      } else {
        const existingBanners = branding.banners;
        const updatedBanners = Array.isArray(existingBanners)
          ? existingBanners.map((banner) => ({ ...asObject(banner) }))
          : [];
        const currentBannerIndex = updatedBanners.findIndex(
          (banner) => typeof banner.image === 'string' && banner.image.trim().length > 0,
        );

        if (currentBannerIndex === -1) {
          updatedBanners.unshift({ image: publicUrl });
        } else {
          updatedBanners[currentBannerIndex] = {
            ...updatedBanners[currentBannerIndex],
            image: publicUrl,
          };
        }

        updatedBranding.banners = updatedBanners;
        updatedBranding.banner_image = publicUrl;
      }

      const { error: updateError } = await supabase
        .from('store_settings')
        .update({ branding: updatedBranding })
        .eq('store_id', FRONTEND_STORE_ID);

      if (updateError) {
        toast({ title: 'Save failed', description: updateError.message, variant: 'destructive' });
        return;
      }

      setStorefrontImages((current) => ({ ...current, [kind]: publicUrl }));
      toast({
        title: 'Success',
        description: kind === 'banner' ? 'Homepage banner updated' : 'Store logo updated',
      });
    } catch (error) {
      toast({
        title: 'Upload failed',
        description: error instanceof Error ? error.message : 'Unexpected image upload error',
        variant: 'destructive',
      });
    } finally {
      setUploadingImage(null);
    }
  };

  const fetchSocialLinks = async () => {
    const { data, error } = await supabase
      .from('social_links')
      .select('*')
      .order('display_order');

    if (!error && data) {
      setSocialLinks(data);
    }
  };

  // Social link handlers
  const openSocialDialog = (link?: SocialLink) => {
    if (link) {
      setEditingSocialLink(link);
      setSocialForm({ platform: link.platform, url: link.url || '' });
    } else {
      setEditingSocialLink(null);
      setSocialForm({ platform: '', url: '' });
    }
    setSocialDialogOpen(true);
  };

  const saveSocialLink = async () => {
    if (!socialForm.platform.trim()) {
      toast({ title: 'Error', description: 'Platform is required', variant: 'destructive' });
      return;
    }

    setSaving(true);

    if (editingSocialLink) {
      const { error } = await supabase
        .from('social_links')
        .update({ 
          platform: socialForm.platform, 
          url: socialForm.url || null 
        })
        .eq('id', editingSocialLink.id);

      if (error) {
        toast({ title: 'Error', description: 'Failed to update social link', variant: 'destructive' });
      } else {
        toast({ title: 'Success', description: 'Social link updated' });
        fetchSocialLinks();
      }
    } else {
      const maxOrder = Math.max(...socialLinks.map(l => l.display_order), 0);
      const { error } = await supabase
        .from('social_links')
        .insert({ 
          platform: socialForm.platform, 
          url: socialForm.url || null,
          display_order: maxOrder + 1
        });

      if (error) {
        toast({ title: 'Error', description: 'Failed to add social link', variant: 'destructive' });
      } else {
        toast({ title: 'Success', description: 'Social link added' });
        fetchSocialLinks();
      }
    }

    setSaving(false);
    setSocialDialogOpen(false);
  };

  const deleteSocialLink = async (id: string) => {
    const { error } = await supabase.from('social_links').delete().eq('id', id);
    
    if (error) {
      toast({ title: 'Error', description: 'Failed to delete social link', variant: 'destructive' });
    } else {
      toast({ title: 'Deleted', description: 'Social link removed' });
      fetchSocialLinks();
    }
  };

  const toggleSocialLinkActive = async (id: string, isActive: boolean) => {
    const { error } = await supabase
      .from('social_links')
      .update({ is_active: isActive })
      .eq('id', id);

    if (!error) {
      fetchSocialLinks();
    }
  };

  const moveSocialLink = async (id: string, direction: 'up' | 'down') => {
    const currentIndex = socialLinks.findIndex(l => l.id === id);
    if (currentIndex === -1) return;

    const newIndex = direction === 'up' ? currentIndex - 1 : currentIndex + 1;
    if (newIndex < 0 || newIndex >= socialLinks.length) return;

    const updatedLinks = [...socialLinks];
    const temp = updatedLinks[currentIndex];
    updatedLinks[currentIndex] = updatedLinks[newIndex];
    updatedLinks[newIndex] = temp;

    for (let i = 0; i < updatedLinks.length; i++) {
      await supabase
        .from('social_links')
        .update({ display_order: i })
        .eq('id', updatedLinks[i].id);
    }

    fetchSocialLinks();
  };

  const slideStoreContent = (direction: -1 | 1) => {
    const currentIndex = STORE_CONTENT_SECTIONS.findIndex(
      (section) => section.id === activeStoreContentSection,
    );
    const nextIndex = (currentIndex + direction + STORE_CONTENT_SECTIONS.length) % STORE_CONTENT_SECTIONS.length;
    setActiveStoreContentSection(STORE_CONTENT_SECTIONS[nextIndex].id);
  };

  if (loading) {
    return (
      <AdminLayout>
        <div className="flex h-64 items-center justify-center">
          <div className="h-8 w-8 animate-spin rounded-full border-4 border-accent border-t-transparent" />
        </div>
      </AdminLayout>
    );
  }

  return (
    <AdminLayout>
      <div className="mb-8 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-foreground">Appearance</h1>
          <p className="text-muted-foreground">Customize your store's look and content</p>
        </div>
      </div>

      <Tabs defaultValue="theme" className="space-y-6">
        <TabsList>
          <TabsTrigger value="theme" className="flex items-center gap-2">
            <Palette className="h-4 w-4" /> Theme
          </TabsTrigger>
          <TabsTrigger value="store-content" className="flex items-center gap-2">
            <FileText className="h-4 w-4" /> Store Content
          </TabsTrigger>
          <TabsTrigger value="social" className="flex items-center gap-2">
            <Share2 className="h-4 w-4" /> Social Links
          </TabsTrigger>
        </TabsList>

        <TabsContent value="theme">
          <div className="grid gap-6 lg:grid-cols-2">
            <section className="rounded-xl border border-border bg-card p-6 shadow-sm">
              <div className="mb-5">
                <h3 className="text-lg font-semibold text-card-foreground">Homepage Banner</h3>
                <p className="text-sm text-muted-foreground">This image is displayed in the homepage hero.</p>
              </div>
              <div className="overflow-hidden rounded-xl border border-border bg-muted aspect-[4/3]">
                <img
                  src={storefrontImages.banner}
                  alt="Current homepage banner"
                  className="h-full w-full object-cover"
                  onError={(event) => {
                    if (event.currentTarget.getAttribute('src') !== DEFAULT_STORE_IMAGE) {
                      event.currentTarget.src = DEFAULT_STORE_IMAGE;
                    }
                  }}
                />
              </div>
              <input
                ref={bannerImageInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  if (file) void uploadStorefrontImage('banner', file);
                  event.target.value = '';
                }}
              />
              <div className="mt-4 flex items-center justify-between gap-4">
                <p className="text-xs text-muted-foreground">Selecting an image uploads and applies it to the storefront.</p>
                <Button
                  variant="outline"
                  onClick={() => bannerImageInputRef.current?.click()}
                  disabled={uploadingImage !== null || savingStoreContent}
                >
                  {uploadingImage === 'banner' ? (
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  ) : (
                    <Upload className="mr-2 h-4 w-4" />
                  )}
                  {uploadingImage === 'banner' ? 'Uploading...' : 'Change Banner'}
                </Button>
              </div>
            </section>

            <section className="rounded-xl border border-border bg-card p-6 shadow-sm">
              <div className="mb-5">
                <h3 className="text-lg font-semibold text-card-foreground">Store Logo</h3>
                <p className="text-sm text-muted-foreground">Displayed in the storefront header and footer.</p>
              </div>
              <div className="flex h-72 items-center justify-center overflow-hidden rounded-xl border border-border bg-muted p-6">
                <img
                  src={storefrontImages.logo}
                  alt="Current store logo"
                  className="max-h-full max-w-full object-contain"
                  onError={(event) => {
                    if (event.currentTarget.getAttribute('src') !== DEFAULT_STORE_IMAGE) {
                      event.currentTarget.src = DEFAULT_STORE_IMAGE;
                    }
                  }}
                />
              </div>
              <input
                ref={logoImageInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  if (file) void uploadStorefrontImage('logo', file);
                  event.target.value = '';
                }}
              />
              <div className="mt-4 flex items-center justify-between gap-4">
                <p className="text-xs text-muted-foreground">Selecting an image uploads and applies it to the storefront.</p>
                <Button
                  variant="outline"
                  onClick={() => logoImageInputRef.current?.click()}
                  disabled={uploadingImage !== null || savingStoreContent}
                >
                  {uploadingImage === 'logo' ? (
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  ) : (
                    <Upload className="mr-2 h-4 w-4" />
                  )}
                  {uploadingImage === 'logo' ? 'Uploading...' : 'Change Logo'}
                </Button>
              </div>
            </section>
          </div>
        </TabsContent>

        <TabsContent value="store-content">
          <Tabs
            value={activeStoreContentSection}
            onValueChange={(value) => {
              if (STORE_CONTENT_SECTIONS.some((section) => section.id === value)) {
                setActiveStoreContentSection(value);
              }
            }}
            className="space-y-6"
          >
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="icon"
                aria-label="Previous store content tab"
                onClick={() => slideStoreContent(-1)}
              >
                <ChevronLeft className="h-4 w-4" />
              </Button>
              <TabsList className="grid flex-1 grid-cols-3">
                {STORE_CONTENT_SECTIONS.map((section) => (
                  <TabsTrigger key={section.id} value={section.id} className="px-2 text-xs sm:text-sm">
                    {section.title}
                  </TabsTrigger>
                ))}
              </TabsList>
              <Button
                type="button"
                variant="outline"
                size="icon"
                aria-label="Next store content tab"
                onClick={() => slideStoreContent(1)}
              >
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
            {STORE_CONTENT_SECTIONS.map((section) => (
              <TabsContent key={section.id} value={section.id} className="space-y-6">
                <section className="rounded-xl border border-border bg-card p-6 shadow-sm">
                  <h3 className="mb-5 text-lg font-semibold text-card-foreground">{section.title}</h3>
                  <div className="grid gap-5 md:grid-cols-2">
                    {section.fields.map((field) => (
                      <div key={field.key} className={`space-y-2 ${field.multiline ? 'md:col-span-2' : ''}`}>
                        <Label htmlFor={`store-content-${field.key}`}>{field.label}</Label>
                        {field.multiline ? (
                          <Textarea
                            id={`store-content-${field.key}`}
                            value={storeContent[field.key] || ''}
                            onChange={(event) => setStoreContent((current) => ({
                              ...current,
                              [field.key]: event.target.value,
                            }))}
                            rows={3}
                          />
                        ) : (
                          <Input
                            id={`store-content-${field.key}`}
                            value={storeContent[field.key] || ''}
                            onChange={(event) => setStoreContent((current) => ({
                              ...current,
                              [field.key]: event.target.value,
                            }))}
                          />
                        )}
                      </div>
                    ))}
                  </div>
                </section>
                <div className="flex justify-end">
                  <Button onClick={saveStorefrontContent} disabled={savingStoreContent || uploadingImage !== null}>
                    {savingStoreContent ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
                    Save Store Content
                  </Button>
                </div>
              </TabsContent>
            ))}
          </Tabs>
        </TabsContent>

        <TabsContent value="social">
          <div className="rounded-xl border border-border bg-card p-6 shadow-sm">
            <div className="flex items-center justify-between mb-6">
              <h3 className="text-lg font-semibold text-card-foreground">Social Media Links</h3>
              <Button onClick={() => openSocialDialog()} size="sm">
                <Plus className="mr-2 h-4 w-4" />
                Add Link
              </Button>
            </div>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-16">Order</TableHead>
                  <TableHead>Platform</TableHead>
                  <TableHead>URL</TableHead>
                  <TableHead>Active</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {socialLinks.map((link, index) => {
                  const PlatformIcon = getPlatformIcon(link.platform);
                  return (
                    <TableRow key={link.id}>
                      <TableCell>
                        <div className="flex items-center gap-1">
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-6 w-6"
                            onClick={() => moveSocialLink(link.id, 'up')}
                            disabled={index === 0}
                          >
                            <ChevronUp className="h-4 w-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-6 w-6"
                            onClick={() => moveSocialLink(link.id, 'down')}
                            disabled={index === socialLinks.length - 1}
                          >
                            <ChevronDown className="h-4 w-4" />
                          </Button>
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <PlatformIcon className="h-5 w-5 text-muted-foreground" />
                          <span className="font-medium">{link.platform}</span>
                        </div>
                      </TableCell>
                      <TableCell className="text-muted-foreground max-w-[200px] truncate">
                        {link.url || '-'}
                      </TableCell>
                      <TableCell>
                        <Switch
                          checked={link.is_active}
                          onCheckedChange={(checked) => toggleSocialLinkActive(link.id, checked)}
                        />
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex items-center justify-end gap-2">
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => openSocialDialog(link)}
                          >
                            <Pencil className="h-4 w-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => deleteSocialLink(link.id)}
                            className="text-destructive hover:text-destructive"
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
        </TabsContent>
      </Tabs>

      {/* Social Link Dialog */}
      <Dialog open={socialDialogOpen} onOpenChange={setSocialDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editingSocialLink ? 'Edit Social Link' : 'Add Social Link'}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label>Platform</Label>
              <Select
                value={socialForm.platform}
                onValueChange={(value) => setSocialForm({ ...socialForm, platform: value })}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select platform" />
                </SelectTrigger>
                <SelectContent>
                  {PLATFORM_OPTIONS.map((option) => {
                    const Icon = option.icon;
                    return (
                      <SelectItem key={option.value} value={option.value}>
                        <div className="flex items-center gap-2">
                          <Icon className="h-4 w-4" />
                          <span>{option.value}</span>
                        </div>
                      </SelectItem>
                    );
                  })}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>URL</Label>
              <Input
                value={socialForm.url}
                onChange={(e) => setSocialForm({ ...socialForm, url: e.target.value })}
                placeholder="https://..."
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setSocialDialogOpen(false)}>
              Cancel
            </Button>
            <Button onClick={saveSocialLink} disabled={saving}>
              {saving ? 'Saving...' : 'Save'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </AdminLayout>
  );
}
