import { supabase } from "@/integrations/supabase/client";

export type EntityType = "product" | "category" | "subcategory" | "banner" | "payment_proof";
export type ImageRole = "gallery" | "thumbnail";
export type ImageType = "mobile" | "tablet" | "desktop" | "original";
export type BannerPosition = "home_top" | "campaign" | "footer";
export type PaymentMethod = "bkash" | "nagad" | "card" | "other";

export interface ProcessedImage {
  type: string;
  url: string;
}

export interface ProductImage {
  id: string;
  product_id: string;
  image_role: ImageRole;
  image_type: ImageType;
  image_url: string;
  sort_order: number;
  created_at: string;
}

export interface CategoryImage {
  id: string;
  category_id: string;
  image_type: ImageType;
  image_url: string;
  created_at: string;
}

export interface SubcategoryImage {
  id: string;
  subcategory_id: string;
  image_type: ImageType;
  image_url: string;
  created_at: string;
}

export interface BannerImage {
  id: string;
  banner_position: BannerPosition;
  device_type: "mobile" | "desktop";
  image_url: string;
  sort_order: number;
  is_active: boolean;
  created_at: string;
}

export interface PaymentProof {
  id: string;
  order_id: string;
  payment_method: PaymentMethod;
  transaction_id: string;
  payer_mobile_number: string;
  screenshot_url: string | null;
  verification_status?: 'pending' | 'verified' | 'rejected';
  verification_notes?: string | null;
  verified_at?: string | null;
  created_at: string;
}

// Convert File to base64
export const fileToBase64 = (file: File): Promise<string> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = (error) => reject(error);
  });
};

// Process and upload image through edge function
export const processAndUploadImage = async (
  file: File,
  entityType: EntityType,
  entityId: string,
  options?: {
    imageRole?: ImageRole;
    bannerPosition?: BannerPosition;
    sortOrder?: number;
    paymentMethod?: PaymentMethod;
    transactionId?: string;
    payerMobileNumber?: string;
  }
): Promise<{ success: boolean; images?: ProcessedImage[]; error?: string }> => {
  try {
    const base64 = await fileToBase64(file);
    
    const response = await supabase.functions.invoke("process-image", {
      body: {
        imageData: base64,
        entityType,
        entityId,
        ...options,
      },
    });

    if (response.error) {
      throw new Error(response.error.message);
    }

    return response.data;
  } catch (error) {
    console.error("Image processing error:", error);
    return { success: false, error: (error as Error).message };
  }
};

// Delete images for an entity
export const deleteEntityImages = async (
  entityType: Exclude<EntityType, "payment_proof">,
  entityId: string,
  imageIds?: string[]
): Promise<{ success: boolean; deletedCount?: number; error?: string }> => {
  try {
    const response = await supabase.functions.invoke("delete-entity-images", {
      body: {
        entityType,
        entityId,
        imageIds,
      },
    });

    if (response.error) {
      throw new Error(response.error.message);
    }

    return response.data;
  } catch (error) {
    console.error("Image deletion error:", error);
    return { success: false, error: (error as Error).message };
  }
};

// Fetch product images
export const getProductImages = async (
  productId: string,
  imageType?: ImageType
): Promise<ProductImage[]> => {
  let query = supabase
    .from("product_images")
    .select("*")
    .eq("product_id", productId)
    .order("sort_order", { ascending: true });

  if (imageType) {
    query = query.eq("image_type", imageType);
  }

  const { data, error } = await query;
  
  if (error) {
    console.error("Error fetching product images:", error);
    return [];
  }
  
  return (data || []) as ProductImage[];
};

// Fetch category images
export const getCategoryImages = async (
  categoryId: string,
  imageType?: ImageType
): Promise<CategoryImage[]> => {
  let query = supabase
    .from("category_images")
    .select("*")
    .eq("category_id", categoryId);

  if (imageType) {
    query = query.eq("image_type", imageType);
  }

  const { data, error } = await query;
  
  if (error) {
    console.error("Error fetching category images:", error);
    return [];
  }
  
  return (data || []) as CategoryImage[];
};

// Fetch subcategory images
export const getSubcategoryImages = async (
  subcategoryId: string,
  imageType?: ImageType
): Promise<SubcategoryImage[]> => {
  let query = supabase
    .from("subcategory_images")
    .select("*")
    .eq("subcategory_id", subcategoryId);

  if (imageType) {
    query = query.eq("image_type", imageType);
  }

  const { data, error } = await query;
  
  if (error) {
    console.error("Error fetching subcategory images:", error);
    return [];
  }
  
  return (data || []) as SubcategoryImage[];
};

// Fetch banner images - Note: banner_images table not yet created
export const getBannerImages = async (
  position?: BannerPosition,
  activeOnly = true
): Promise<BannerImage[]> => {
  // Return empty array as banner_images table doesn't exist yet
  console.log("getBannerImages called - table not implemented yet", { position, activeOnly });
  return [];
};

// Fetch payment proof for an order
export const getPaymentProof = async (orderId: string): Promise<PaymentProof | null> => {
  const { data, error } = await supabase
    .from("payment_proofs")
    .select("*")
    .eq("order_id", orderId)
    .single();

  if (error) {
    if (error.code !== "PGRST116") { // Not found is okay
      console.error("Error fetching payment proof:", error);
    }
    return null;
  }

  return data as PaymentProof;
};

// Get responsive image URL based on device
export const getResponsiveImageUrl = (
  images: Array<{ image_type: string; image_url: string }>,
  preferredType: ImageType = "desktop"
): string => {
  const typeOrder: ImageType[] = [preferredType, "desktop", "tablet", "mobile", "original"];
  
  for (const type of typeOrder) {
    const img = images.find((i) => i.image_type === type);
    if (img) return img.image_url;
  }
  
  return images[0]?.image_url || "";
};

// Direct upload without processing (for URL-based images)
export const saveImageFromUrl = async (
  imageUrl: string,
  entityType: EntityType,
  entityId: string,
  options?: {
    imageRole?: ImageRole;
    imageType?: ImageType;
    bannerPosition?: BannerPosition;
    deviceType?: "mobile" | "desktop";
    sortOrder?: number;
  }
): Promise<{ success: boolean; error?: string }> => {
  try {
    const imageType = options?.imageType || "original";
    
    switch (entityType) {
      case "product":
        await supabase.from("product_images").insert({
          product_id: entityId,
          image_role: options?.imageRole || "gallery",
          image_type: imageType,
          image_url: imageUrl,
          sort_order: options?.sortOrder || 0,
        });
        break;
      case "category":
        await supabase.from("category_images").insert({
          category_id: entityId,
          image_type: imageType,
          image_url: imageUrl,
        });
        break;
      case "subcategory":
        await supabase.from("subcategory_images").insert({
          subcategory_id: entityId,
          image_type: imageType,
          image_url: imageUrl,
        });
        break;
      case "banner":
        // banner_images table not yet created - skip for now
        console.log("Banner image save skipped - table not implemented yet");
        break;
    }
    
    return { success: true };
  } catch (error) {
    console.error("Error saving image URL:", error);
    return { success: false, error: (error as Error).message };
  }
};
