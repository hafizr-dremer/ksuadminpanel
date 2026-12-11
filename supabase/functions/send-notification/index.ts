import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { SMTPClient } from "https://deno.land/x/denomailer@1.6.0/mod.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

interface NotificationRequest {
  message: string;
  type?: string;
  metadata?: Record<string, unknown>;
  send_email?: boolean;
  admin_email?: string;
}

serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    // Auth check - only admins can create notifications
    const supabase = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_ANON_KEY") ?? "",
      { global: { headers: { Authorization: req.headers.get("Authorization") ?? "" } } }
    );

    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Check admin role
    const { data: isAdmin } = await supabase.rpc("is_admin");
    if (!isAdmin) {
      return new Response(JSON.stringify({ error: "Forbidden" }), {
        status: 403,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const { message, type = "general", metadata = {}, send_email = false, admin_email }: NotificationRequest = await req.json();

    if (!message) {
      return new Response(JSON.stringify({ error: "Message is required" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Use service role to insert notification
    const supabaseAdmin = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? ""
    );

    const { data: notification, error: insertError } = await supabaseAdmin
      .from("notifications")
      .insert({
        user_id: user.id,
        message,
        type,
        metadata,
        is_read: false,
      })
      .select()
      .single();

    if (insertError) {
      console.error("Insert error:", insertError);
      throw new Error(`Failed to create notification: ${insertError.message}`);
    }

    console.log("Notification created:", notification.id);

    // Send email if requested
    if (send_email && admin_email) {
      try {
        const smtpUser = Deno.env.get("BREVO_SMTP_USER");
        const smtpPass = Deno.env.get("BREVO_SMTP_PASS");

        if (!smtpUser || !smtpPass) {
          console.error("BREVO SMTP credentials not configured");
        } else {
          const client = new SMTPClient({
            connection: {
              hostname: "smtp-relay.brevo.com",
              port: 587,
              auth: {
                username: smtpUser,
                password: smtpPass,
              },
            },
          });

          await client.send({
            from: `BioFresh Admin <${smtpUser}>`,
            to: admin_email,
            subject: "New Admin Notification",
            content: `<div style="font-family: sans-serif; padding: 20px;"><h2>New Notification</h2><p>${message}</p><p style="color: #888; font-size: 12px;">Type: ${type}</p></div>`,
            html: `<div style="font-family: sans-serif; padding: 20px;"><h2>New Notification</h2><p>${message}</p><p style="color: #888; font-size: 12px;">Type: ${type}</p></div>`,
          });

          await client.close();
          console.log("Email sent to:", admin_email);
        }
      } catch (emailError) {
        console.error("Email sending failed:", emailError);
        // Don't fail the whole request if email fails
      }
    }

    return new Response(JSON.stringify({ success: true, notification }), {
      status: 200,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (error) {
    console.error("Error in send-notification:", error);
    return new Response(JSON.stringify({ error: error.message }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
