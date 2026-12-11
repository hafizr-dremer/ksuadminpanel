import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.7.1";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

interface DeleteImagesRequest {
  entityType: "product" | "category" | "subcategory" | "banner";
  entityId: string;
  imageIds?: string[]; // Optional: delete specific images only
}

const BUCKET_MAP: Record<string, string> = {
  product: "product-images",
  category: "category-images",
  subcategory: "subcategory-images",
  banner: "banner-images",
};

const TABLE_MAP: Record<string, string> = {
  product: "product_images",
  category: "category_images",
  subcategory: "subcategory_images",
  banner: "banner_images",
};

const ID_COLUMN_MAP: Record<string, string> = {
  product: "product_id",
  category: "category_id",
  subcategory: "subcategory_id",
  banner: "id", // Banner uses its own ID
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    const body: DeleteImagesRequest = await req.json();
    const { entityType, entityId, imageIds } = body;

    console.log(`Deleting ${entityType} images for entity ${entityId}`);

    const bucket = BUCKET_MAP[entityType];
    const table = TABLE_MAP[entityType];
    const idColumn = ID_COLUMN_MAP[entityType];

    // Get existing image records
    let query = supabase.from(table).select("id, image_url");
    
    if (imageIds && imageIds.length > 0) {
      query = query.in("id", imageIds);
    } else if (entityType === "banner") {
      query = query.eq("id", entityId);
    } else {
      query = query.eq(idColumn, entityId);
    }

    const { data: images, error: selectError } = await query;

    if (selectError) {
      throw new Error(`Failed to fetch images: ${selectError.message}`);
    }

    if (!images || images.length === 0) {
      return new Response(
        JSON.stringify({ success: true, message: "No images to delete" }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Extract file paths from URLs and delete from storage
    const filePaths: string[] = [];
    for (const img of images) {
      if (img.image_url) {
        // Extract path from public URL
        const url = new URL(img.image_url);
        const pathMatch = url.pathname.match(/\/storage\/v1\/object\/public\/[^\/]+\/(.+)/);
        if (pathMatch) {
          filePaths.push(pathMatch[1]);
        }
      }
    }

    if (filePaths.length > 0) {
      const { error: storageError } = await supabase.storage
        .from(bucket)
        .remove(filePaths);

      if (storageError) {
        console.error("Storage deletion error:", storageError);
      }
    }

    // Delete database records
    const imageIdsToDelete = images.map((img) => img.id);
    const { error: deleteError } = await supabase
      .from(table)
      .delete()
      .in("id", imageIdsToDelete);

    if (deleteError) {
      throw new Error(`Failed to delete image records: ${deleteError.message}`);
    }

    console.log(`Deleted ${images.length} image records and ${filePaths.length} files`);

    return new Response(
      JSON.stringify({
        success: true,
        deletedCount: images.length,
        message: `Deleted ${images.length} images`,
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error) {
    console.error("Error deleting images:", error);
    const errorMessage = error instanceof Error ? error.message : "Unknown error";
    return new Response(
      JSON.stringify({ success: false, error: errorMessage }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" }, status: 500 }
    );
  }
});
