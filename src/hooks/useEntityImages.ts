import { useState, useCallback } from "react";
import { useToast } from "@/hooks/use-toast";
import {
  processAndUploadImage,
  deleteEntityImages,
  getProductImages,
  getCategoryImages,
  getSubcategoryImages,
  getBannerImages,
  saveImageFromUrl,
  type EntityType,
  type ImageRole,
  type ImageType,
  type BannerPosition,
  type ProductImage,
  type CategoryImage,
  type SubcategoryImage,
  type BannerImage,
} from "@/services/imageService";

interface UseEntityImagesOptions {
  entityType: EntityType;
  entityId?: string;
  onUploadComplete?: () => void;
}

export function useEntityImages({ entityType, entityId, onUploadComplete }: UseEntityImagesOptions) {
  const [uploading, setUploading] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [images, setImages] = useState<
    ProductImage[] | CategoryImage[] | SubcategoryImage[] | BannerImage[]
  >([]);
  const [loading, setLoading] = useState(false);
  const { toast } = useToast();

  const fetchImages = useCallback(async () => {
    if (!entityId && entityType !== "banner") return;

    setLoading(true);
    try {
      let fetchedImages;
      switch (entityType) {
        case "product":
          fetchedImages = await getProductImages(entityId!);
          break;
        case "category":
          fetchedImages = await getCategoryImages(entityId!);
          break;
        case "subcategory":
          fetchedImages = await getSubcategoryImages(entityId!);
          break;
        case "banner":
          fetchedImages = await getBannerImages();
          break;
        default:
          fetchedImages = [];
      }
      setImages(fetchedImages);
    } catch (error) {
      console.error("Error fetching images:", error);
      toast({
        title: "Error",
        description: "Failed to load images",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  }, [entityType, entityId, toast]);

  const uploadImage = useCallback(
    async (
      file: File,
      options?: {
        imageRole?: ImageRole;
        bannerPosition?: BannerPosition;
        sortOrder?: number;
      }
    ) => {
      if (!entityId && entityType !== "payment_proof") {
        toast({
          title: "Error",
          description: "Entity ID is required",
          variant: "destructive",
        });
        return false;
      }

      setUploading(true);
      try {
        const result = await processAndUploadImage(
          file,
          entityType,
          entityId!,
          options
        );

        if (!result.success) {
          throw new Error(result.error);
        }

        toast({
          title: "Success",
          description: "Image uploaded and processed",
        });

        onUploadComplete?.();
        await fetchImages();
        return true;
      } catch (error) {
        console.error("Upload error:", error);
        toast({
          title: "Error",
          description: "Failed to upload image",
          variant: "destructive",
        });
        return false;
      } finally {
        setUploading(false);
      }
    },
    [entityType, entityId, toast, onUploadComplete, fetchImages]
  );

  const uploadFromUrl = useCallback(
    async (
      imageUrl: string,
      options?: {
        imageRole?: ImageRole;
        imageType?: ImageType;
        bannerPosition?: BannerPosition;
        deviceType?: "mobile" | "desktop";
        sortOrder?: number;
      }
    ) => {
      if (!entityId && entityType !== "banner") {
        toast({
          title: "Error",
          description: "Entity ID is required",
          variant: "destructive",
        });
        return false;
      }

      setUploading(true);
      try {
        const result = await saveImageFromUrl(imageUrl, entityType, entityId!, options);

        if (!result.success) {
          throw new Error(result.error);
        }

        toast({
          title: "Success",
          description: "Image URL saved",
        });

        onUploadComplete?.();
        await fetchImages();
        return true;
      } catch (error) {
        console.error("Save URL error:", error);
        toast({
          title: "Error",
          description: "Failed to save image URL",
          variant: "destructive",
        });
        return false;
      } finally {
        setUploading(false);
      }
    },
    [entityType, entityId, toast, onUploadComplete, fetchImages]
  );

  const deleteImages = useCallback(
    async (imageIds?: string[]) => {
      if (!entityId && entityType !== "banner") {
        toast({
          title: "Error",
          description: "Entity ID is required",
          variant: "destructive",
        });
        return false;
      }

      if (entityType === "payment_proof") {
        toast({
          title: "Error",
          description: "Cannot delete payment proofs",
          variant: "destructive",
        });
        return false;
      }

      setDeleting(true);
      try {
        const result = await deleteEntityImages(
          entityType as Exclude<EntityType, "payment_proof">,
          entityId!,
          imageIds
        );

        if (!result.success) {
          throw new Error(result.error);
        }

        toast({
          title: "Success",
          description: `Deleted ${result.deletedCount} images`,
        });

        await fetchImages();
        return true;
      } catch (error) {
        console.error("Delete error:", error);
        toast({
          title: "Error",
          description: "Failed to delete images",
          variant: "destructive",
        });
        return false;
      } finally {
        setDeleting(false);
      }
    },
    [entityType, entityId, toast, fetchImages]
  );

  return {
    images,
    loading,
    uploading,
    deleting,
    fetchImages,
    uploadImage,
    uploadFromUrl,
    deleteImages,
  };
}
