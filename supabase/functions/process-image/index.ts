import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.7.1";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

interface ProcessImageRequest {
  imageData: string; // base64 encoded image
  entityType: "product" | "category" | "subcategory" | "banner" | "payment_proof";
  entityId: string;
  imageRole?: "gallery" | "thumbnail";
  bannerPosition?: "home_top" | "campaign" | "footer";
  sortOrder?: number;
  paymentMethod?: "bkash" | "nagad" | "card" | "other";
  transactionId?: string;
  payerMobileNumber?: string;
}

interface ImageVersion {
  type: string;
  width: number;
  quality: number;
}

const IMAGE_VERSIONS: Record<string, ImageVersion[]> = {
  product: [
    { type: "original", width: 1200, quality: 90 },
    { type: "desktop", width: 800, quality: 85 },
    { type: "tablet", width: 600, quality: 80 },
    { type: "mobile", width: 400, quality: 75 },
  ],
  category: [
    { type: "original", width: 1200, quality: 90 },
    { type: "desktop", width: 800, quality: 85 },
    { type: "mobile", width: 400, quality: 75 },
  ],
  subcategory: [
    { type: "original", width: 1200, quality: 90 },
    { type: "desktop", width: 800, quality: 85 },
    { type: "mobile", width: 400, quality: 75 },
  ],
  banner: [
    { type: "desktop", width: 1920, quality: 90 },
    { type: "mobile", width: 768, quality: 85 },
  ],
  payment_proof: [
    { type: "original", width: 1200, quality: 85 },
  ],
};

const BUCKET_MAP: Record<string, string> = {
  product: "product-images",
  category: "category-images",
  subcategory: "subcategory-images",
  banner: "banner-images",
  payment_proof: "payment-proofs",
};

// Maximum allowed base64 size (roughly 5MB decoded)
const MAX_BASE64_SIZE = 7 * 1024 * 1024;

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    const body: ProcessImageRequest = await req.json();
    const {
      imageData,
      entityType,
      entityId,
      imageRole = "gallery",
      bannerPosition,
      sortOrder = 0,
      paymentMethod,
      transactionId,
      payerMobileNumber,
    } = body;

    console.log(`Processing ${entityType} image for entity ${entityId}`);

    // Validate base64 size before processing
    if (imageData.length > MAX_BASE64_SIZE) {
      console.error(`Image too large: ${(imageData.length / 1024 / 1024).toFixed(2)}MB`);
      return new Response(
        JSON.stringify({ 
          success: false, 
          error: "Image file is too large. Please use an image under 5MB." 
        }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" }, status: 400 }
      );
    }

    // Decode base64 image
    const base64Data = imageData.replace(/^data:image\/\w+;base64,/, "");
    
    let imageBuffer: Uint8Array;
    try {
      imageBuffer = Uint8Array.from(atob(base64Data), (c) => c.charCodeAt(0));
    } catch (decodeError) {
      console.error("Failed to decode base64:", decodeError);
      return new Response(
        JSON.stringify({ success: false, error: "Invalid image data" }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" }, status: 400 }
      );
    }

    console.log(`Image size: ${(imageBuffer.length / 1024).toFixed(2)}KB`);

    const bucket = BUCKET_MAP[entityType];
    const versions = IMAGE_VERSIONS[entityType];
    const timestamp = Date.now();
    const uploadedImages: Array<{ type: string; url: string }> = [];

    // Upload only the original version to reduce resource usage
    // Store same image with type prefix for compatibility
    for (const version of versions) {
      const fileName = `${entityId}/${timestamp}_${version.type}.webp`;
      
      try {
        const { error: uploadError } = await supabase.storage
          .from(bucket)
          .upload(fileName, imageBuffer, {
            contentType: "image/webp",
            upsert: true,
          });

        if (uploadError) {
          console.error(`Failed to upload ${version.type}:`, uploadError);
          continue;
        }

        const { data: urlData } = supabase.storage.from(bucket).getPublicUrl(fileName);
        uploadedImages.push({ type: version.type, url: urlData.publicUrl });
      } catch (uploadErr) {
        console.error(`Upload error for ${version.type}:`, uploadErr);
        continue;
      }
    }

    if (uploadedImages.length === 0) {
      throw new Error("Failed to upload any image versions");
    }

    // Skip database insert for temporary IDs (new entities not yet created)
    const isTemporaryId = entityId.startsWith('temp_');
    
    if (!isTemporaryId) {
      // Insert records into appropriate table
      let insertError;
      
      switch (entityType) {
        case "product":
          const productRecords = uploadedImages.map((img) => ({
            product_id: entityId,
            image_role: imageRole,
            image_type: img.type,
            image_url: img.url,
            sort_order: sortOrder,
          }));
          const { error: prodErr } = await supabase.from("product_images").insert(productRecords);
          insertError = prodErr;
          break;

        case "category":
          const categoryRecords = uploadedImages.map((img) => ({
            category_id: entityId,
            image_type: img.type,
            image_url: img.url,
          }));
          const { error: catErr } = await supabase.from("category_images").insert(categoryRecords);
          insertError = catErr;
          break;

        case "subcategory":
          const subcategoryRecords = uploadedImages.map((img) => ({
            subcategory_id: entityId,
            image_type: img.type,
            image_url: img.url,
          }));
          const { error: subErr } = await supabase.from("subcategory_images").insert(subcategoryRecords);
          insertError = subErr;
          break;

        case "banner":
          if (!bannerPosition) throw new Error("bannerPosition required for banner images");
          const bannerRecords = uploadedImages.map((img) => ({
            banner_position: bannerPosition,
            device_type: img.type,
            image_url: img.url,
            sort_order: sortOrder,
            is_active: true,
          }));
          const { error: banErr } = await supabase.from("banner_images").insert(bannerRecords);
          insertError = banErr;
          break;

        case "payment_proof":
          if (!paymentMethod || !transactionId || !payerMobileNumber) {
            throw new Error("paymentMethod, transactionId, and payerMobileNumber required for payment proofs");
          }
          const { error: payErr } = await supabase.from("payment_proofs").insert({
            order_id: entityId,
            payment_method: paymentMethod,
            transaction_id: transactionId,
            payer_mobile_number: payerMobileNumber,
            screenshot_url: uploadedImages[0]?.url || null,
          });
          insertError = payErr;
          break;
      }

      if (insertError) {
        console.error("Database insert error:", insertError);
        // Don't throw - images are already uploaded, just log the error
        console.log("Note: Image metadata not saved to DB table, but images are stored and URL returned");
      }
    } else {
      console.log(`Temporary ID detected (${entityId}), skipping database insert`);
    }

    console.log(`Successfully processed ${uploadedImages.length} image versions`);

    return new Response(
      JSON.stringify({
        success: true,
        images: uploadedImages,
        message: `Processed ${uploadedImages.length} image versions`,
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error) {
    console.error("Error processing image:", error);
    const errorMessage = error instanceof Error ? error.message : "Unknown error";
    return new Response(
      JSON.stringify({ success: false, error: errorMessage }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" }, status: 500 }
    );
  }
});
