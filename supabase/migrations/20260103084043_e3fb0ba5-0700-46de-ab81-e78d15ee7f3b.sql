-- Create product_images table
CREATE TABLE public.product_images (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  image_role TEXT NOT NULL DEFAULT 'gallery' CHECK (image_role IN ('gallery', 'thumbnail')),
  image_type TEXT NOT NULL DEFAULT 'original' CHECK (image_type IN ('mobile', 'tablet', 'desktop', 'original')),
  image_url TEXT NOT NULL,
  sort_order INTEGER DEFAULT 0,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Create category_images table
CREATE TABLE public.category_images (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  category_id UUID NOT NULL REFERENCES public.categories(id) ON DELETE CASCADE,
  image_type TEXT NOT NULL DEFAULT 'original' CHECK (image_type IN ('mobile', 'desktop', 'original')),
  image_url TEXT NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Create subcategory_images table
CREATE TABLE public.subcategory_images (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  subcategory_id UUID NOT NULL REFERENCES public.subcategories(id) ON DELETE CASCADE,
  image_type TEXT NOT NULL DEFAULT 'original' CHECK (image_type IN ('mobile', 'desktop', 'original')),
  image_url TEXT NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Create banner_images table
CREATE TABLE public.banner_images (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  banner_position TEXT NOT NULL CHECK (banner_position IN ('home_top', 'campaign', 'footer')),
  device_type TEXT NOT NULL CHECK (device_type IN ('mobile', 'desktop')),
  image_url TEXT NOT NULL,
  sort_order INTEGER DEFAULT 0,
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Create payment_proofs table
CREATE TABLE public.payment_proofs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  payment_method TEXT NOT NULL CHECK (payment_method IN ('bkash', 'nagad', 'card', 'other')),
  transaction_id TEXT NOT NULL,
  payer_mobile_number TEXT NOT NULL,
  screenshot_url TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS on all tables
ALTER TABLE public.product_images ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.category_images ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subcategory_images ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.banner_images ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payment_proofs ENABLE ROW LEVEL SECURITY;

-- Product images policies
CREATE POLICY "Public can view product images" ON public.product_images FOR SELECT USING (true);
CREATE POLICY "Admins can manage product images" ON public.product_images FOR ALL USING (is_admin()) WITH CHECK (is_admin());

-- Category images policies
CREATE POLICY "Public can view category images" ON public.category_images FOR SELECT USING (true);
CREATE POLICY "Admins can manage category images" ON public.category_images FOR ALL USING (is_admin()) WITH CHECK (is_admin());

-- Subcategory images policies
CREATE POLICY "Public can view subcategory images" ON public.subcategory_images FOR SELECT USING (true);
CREATE POLICY "Admins can manage subcategory images" ON public.subcategory_images FOR ALL USING (is_admin()) WITH CHECK (is_admin());

-- Banner images policies
CREATE POLICY "Public can view active banner images" ON public.banner_images FOR SELECT USING (is_active = true);
CREATE POLICY "Admins can manage banner images" ON public.banner_images FOR ALL USING (is_admin()) WITH CHECK (is_admin());

-- Payment proofs policies
CREATE POLICY "Users can view their own payment proofs" ON public.payment_proofs FOR SELECT USING (
  EXISTS (SELECT 1 FROM public.orders WHERE orders.id = payment_proofs.order_id AND orders.user_id = auth.uid())
);
CREATE POLICY "Users can insert payment proofs for their orders" ON public.payment_proofs FOR INSERT WITH CHECK (
  EXISTS (SELECT 1 FROM public.orders WHERE orders.id = payment_proofs.order_id AND orders.user_id = auth.uid())
);
CREATE POLICY "Admins can manage all payment proofs" ON public.payment_proofs FOR ALL USING (is_admin()) WITH CHECK (is_admin());

-- Create indexes for performance
CREATE INDEX idx_product_images_product_id ON public.product_images(product_id);
CREATE INDEX idx_product_images_role_type ON public.product_images(image_role, image_type);
CREATE INDEX idx_category_images_category_id ON public.category_images(category_id);
CREATE INDEX idx_subcategory_images_subcategory_id ON public.subcategory_images(subcategory_id);
CREATE INDEX idx_banner_images_position_active ON public.banner_images(banner_position, is_active);
CREATE INDEX idx_payment_proofs_order_id ON public.payment_proofs(order_id);

-- Create storage buckets for organized image storage
INSERT INTO storage.buckets (id, name, public) VALUES ('category-images', 'category-images', true) ON CONFLICT (id) DO NOTHING;
INSERT INTO storage.buckets (id, name, public) VALUES ('subcategory-images', 'subcategory-images', true) ON CONFLICT (id) DO NOTHING;
INSERT INTO storage.buckets (id, name, public) VALUES ('banner-images', 'banner-images', true) ON CONFLICT (id) DO NOTHING;
INSERT INTO storage.buckets (id, name, public) VALUES ('payment-proofs', 'payment-proofs', false) ON CONFLICT (id) DO NOTHING;

-- Storage policies for category-images
CREATE POLICY "Public can view category images" ON storage.objects FOR SELECT USING (bucket_id = 'category-images');
CREATE POLICY "Admins can upload category images" ON storage.objects FOR INSERT WITH CHECK (bucket_id = 'category-images' AND is_admin());
CREATE POLICY "Admins can update category images" ON storage.objects FOR UPDATE USING (bucket_id = 'category-images' AND is_admin());
CREATE POLICY "Admins can delete category images" ON storage.objects FOR DELETE USING (bucket_id = 'category-images' AND is_admin());

-- Storage policies for subcategory-images
CREATE POLICY "Public can view subcategory images" ON storage.objects FOR SELECT USING (bucket_id = 'subcategory-images');
CREATE POLICY "Admins can upload subcategory images" ON storage.objects FOR INSERT WITH CHECK (bucket_id = 'subcategory-images' AND is_admin());
CREATE POLICY "Admins can update subcategory images" ON storage.objects FOR UPDATE USING (bucket_id = 'subcategory-images' AND is_admin());
CREATE POLICY "Admins can delete subcategory images" ON storage.objects FOR DELETE USING (bucket_id = 'subcategory-images' AND is_admin());

-- Storage policies for banner-images
CREATE POLICY "Public can view banner images" ON storage.objects FOR SELECT USING (bucket_id = 'banner-images');
CREATE POLICY "Admins can upload banner images" ON storage.objects FOR INSERT WITH CHECK (bucket_id = 'banner-images' AND is_admin());
CREATE POLICY "Admins can update banner images" ON storage.objects FOR UPDATE USING (bucket_id = 'banner-images' AND is_admin());
CREATE POLICY "Admins can delete banner images" ON storage.objects FOR DELETE USING (bucket_id = 'banner-images' AND is_admin());

-- Storage policies for payment-proofs (private bucket)
CREATE POLICY "Users can view their payment proofs" ON storage.objects FOR SELECT USING (
  bucket_id = 'payment-proofs' AND (
    is_admin() OR 
    auth.uid()::text = (storage.foldername(name))[1]
  )
);
CREATE POLICY "Users can upload payment proofs" ON storage.objects FOR INSERT WITH CHECK (
  bucket_id = 'payment-proofs' AND auth.uid()::text = (storage.foldername(name))[1]
);
CREATE POLICY "Admins can manage payment proofs" ON storage.objects FOR ALL USING (bucket_id = 'payment-proofs' AND is_admin());