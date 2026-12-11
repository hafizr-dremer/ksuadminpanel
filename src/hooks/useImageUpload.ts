import { useState, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";

export type EntityType = "product" | "category" | "subcategory" | "banner" | "payment_proof";
export type ImageRole = "gallery" | "thumbnail";

export interface ProcessedImage {
  type: string;
  url: string;
}

export interface UseImageUploadOptions {
  entityType: EntityType;
  onSuccess?: (images: ProcessedImage[]) => void;
  onError?: (error: string) => void;
}

export function useImageUpload({ entityType, onSuccess, onError }: UseImageUploadOptions) {
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);

  const fileToBase64 = (file: File): Promise<string> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.readAsDataURL(file);
      reader.onload = () => resolve(reader.result as string);
      reader.onerror = (error) => reject(error);
    });
  };

  const uploadImage = useCallback(
    async (
      file: File,
      entityId: string,
      options?: {
        imageRole?: ImageRole;
        sortOrder?: number;
        bannerPosition?: "home_top" | "campaign" | "footer";
      }
    ): Promise<{ success: boolean; images?: ProcessedImage[]; error?: string }> => {
      setUploading(true);
      setProgress(10);

      try {
        // Convert file to base64
        const base64Data = await fileToBase64(file);
        setProgress(30);

        console.log(`Uploading ${entityType} image for entity ${entityId}...`);

        // Call the edge function to process and upload the image
        const { data, error } = await supabase.functions.invoke("process-image", {
          body: {
            imageData: base64Data,
            entityType,
            entityId,
            imageRole: options?.imageRole || "gallery",
            bannerPosition: options?.bannerPosition,
            sortOrder: options?.sortOrder || 0,
          },
        });

        setProgress(90);

        if (error) {
          console.error("Edge function error:", error);
          const errorMessage = error.message || "Failed to process image";
          onError?.(errorMessage);
          return { success: false, error: errorMessage };
        }

        if (!data?.success) {
          const errorMessage = data?.error || "Failed to process image";
          console.error("Processing failed:", errorMessage);
          onError?.(errorMessage);
          return { success: false, error: errorMessage };
        }

        setProgress(100);
        console.log(`Successfully uploaded ${data.images?.length || 0} image versions`);
        
        onSuccess?.(data.images || []);
        return { success: true, images: data.images || [] };
      } catch (err) {
        console.error("Upload error:", err);
        const errorMessage = err instanceof Error ? err.message : "Unknown upload error";
        onError?.(errorMessage);
        return { success: false, error: errorMessage };
      } finally {
        setUploading(false);
        setProgress(0);
      }
    },
    [entityType, onSuccess, onError]
  );

  const uploadMultiple = useCallback(
    async (
      files: File[],
      entityId: string,
      options?: {
        imageRole?: ImageRole;
        startingSortOrder?: number;
      }
    ): Promise<{ success: boolean; allImages: ProcessedImage[]; errors: string[] }> => {
      const allImages: ProcessedImage[] = [];
      const errors: string[] = [];

      for (let i = 0; i < files.length; i++) {
        const result = await uploadImage(files[i], entityId, {
          imageRole: options?.imageRole,
          sortOrder: (options?.startingSortOrder || 0) + i,
        });

        if (result.success && result.images) {
          allImages.push(...result.images);
        } else if (result.error) {
          errors.push(result.error);
        }
      }

      return {
        success: errors.length === 0,
        allImages,
        errors,
      };
    },
    [uploadImage]
  );

  return {
    uploading,
    progress,
    uploadImage,
    uploadMultiple,
  };
}

// Helper function to get the best image URL for a given device type
export function getResponsiveImageUrl(
  images: Array<{ type?: string; image_type?: string; url?: string; image_url?: string }>,
  preferredType: "mobile" | "tablet" | "desktop" | "original" = "desktop"
): string {
  if (!images || images.length === 0) return "";

  const priorityOrder = [preferredType, "desktop", "tablet", "mobile", "original"];

  for (const type of priorityOrder) {
    const image = images.find(
      (img) => (img.type || img.image_type) === type
    );
    if (image) {
      return image.url || image.image_url || "";
    }
  }

  return images[0]?.url || images[0]?.image_url || "";
}
