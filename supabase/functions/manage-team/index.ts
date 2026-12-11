import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient, type User } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

type TeamRole = "admin" | "manager" | "staff";
type AppRole = "admin" | "manager" | "staff";

interface TeamRequest {
  action?: string;
  email?: string;
  role?: TeamRole;
}

const respond = (body: Record<string, unknown>, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });

function isTeamRole(role: unknown): role is TeamRole {
  return role === "admin" || role === "manager" || role === "staff";
}

function toAppRole(role: TeamRole): AppRole {
  return role;
}

function isValidEmail(email: string) {
  return email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

async function findAuthUserByEmail(adminClient: ReturnType<typeof createClient>, email: string) {
  const pageSize = 1000;
  for (let page = 1; page <= 100; page += 1) {
    const { data, error } = await adminClient.auth.admin.listUsers({ page, perPage: pageSize });
    if (error) throw error;

    const existing = data.users.find((user: User) => user.email?.toLowerCase() === email);
    if (existing) return existing;
    if (data.users.length < pageSize) return null;
  }
  throw new Error("Too many accounts to search. Contact your Supabase administrator.");
}

serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }
  if (req.method !== "POST") {
    return respond({ error: "Method not allowed" }, 405);
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    const authorization = req.headers.get("Authorization");
    if (!supabaseUrl || !anonKey || !serviceRoleKey) {
      throw new Error("Team service is not configured.");
    }
    if (!authorization) return respond({ error: "Unauthorized" }, 401);

    const callerClient = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: authorization } },
    });
    const { data: { user }, error: authError } = await callerClient.auth.getUser();
    if (authError || !user) return respond({ error: "Unauthorized" }, 401);

    const { data: isAdmin, error: roleCheckError } = await callerClient.rpc("is_admin");
    if (roleCheckError) {
      console.error("Team role check failed:", roleCheckError);
      return respond({ error: "Unable to verify administrator access." }, 500);
    }
    if (!isAdmin) return respond({ error: "Only administrators can manage team members." }, 403);

    const adminClient = createClient(supabaseUrl, serviceRoleKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });
    const requestBody = await req.json() as TeamRequest;

    if (requestBody.action === "list") {
      const { data: roles, error: listError } = await adminClient
        .from("user_roles")
        .select("user_id, role, created_at")
        .order("created_at", { ascending: true });

      if (listError) throw listError;
      const teamRoles = (roles ?? []).filter((role) => isTeamRole(role.role));
      const userIds = teamRoles.map(({ user_id }) => user_id);
      if (userIds.length === 0) return respond({ members: [] });

      const { data: profiles, error: profilesError } = await adminClient
        .from("profiles")
        .select("user_id, name, display_name, email")
        .in("user_id", userIds);
      if (profilesError) throw profilesError;
      const profileByUserId = new Map((profiles ?? []).map((profile) => [profile.user_id, profile]));

      const members = await Promise.all(teamRoles.map(async (role) => {
        const profile = profileByUserId.get(role.user_id);
        const { data: userData, error: userError } = await adminClient.auth.admin.getUserById(role.user_id);
        if (userError) throw userError;
        const authUser = userData.user;
        return {
          user_id: role.user_id,
          email: profile?.email || authUser.email || "",
          name: profile?.name || profile?.display_name || null,
          role: role.role,
          created_at: role.created_at,
        };
      }));
      return respond({ members });
    }

    if (!isTeamRole(requestBody.role)) {
      return respond({ error: "Choose either Admin or Manager." }, 400);
    }
    const appRole = toAppRole(requestBody.role);

    if (requestBody.action === "invite" || requestBody.action === "assign-existing") {
      const email = requestBody.email?.trim().toLowerCase() ?? "";
      if (!isValidEmail(email)) return respond({ error: "Enter a valid email address." }, 400);

      let targetUser: User | null = null;
      if (requestBody.action === "invite") {
        const origin = req.headers.get("origin");
        const redirectTo = origin ? `${new URL(origin).origin}/` : undefined;
        const { data, error } = await adminClient.auth.admin.inviteUserByEmail(email, { redirectTo });
        if (error) return respond({ error: error.message }, 400);
        targetUser = data.user;
      } else {
        targetUser = await findAuthUserByEmail(adminClient, email);
        if (!targetUser) {
          return respond({ error: "No registered account was found for that email. Send an invitation instead." }, 404);
        }
        const { data: existingRoles, error: existingRolesError } = await adminClient
          .from("user_roles")
          .select("role")
          .eq("user_id", targetUser.id);
        if (existingRolesError) throw existingRolesError;
        if (existingRoles?.some(({ role }) => isTeamRole(role))) {
          return respond({ error: "That account is already a team member." }, 409);
        }
      }

      const { error: insertRoleError } = await adminClient
        .from("user_roles")
        .insert({ user_id: targetUser.id, role: appRole });

      if (insertRoleError) {
        if (requestBody.action === "invite") {
          const { error: cleanupError } = await adminClient.auth.admin.deleteUser(targetUser.id);
          if (cleanupError) console.error("Could not remove user after failed invitation role assignment:", cleanupError);
        }
        throw insertRoleError;
      }

      return respond({
        member: {
          user_id: targetUser.id,
          email: targetUser.email || email,
          name: targetUser.user_metadata?.name || null,
          role: requestBody.role,
          created_at: new Date().toISOString(),
        },
      });
    }

    return respond({ error: "Unknown team action." }, 400);
  } catch (error) {
    console.error("Team management request failed:", error);
    return respond({ error: error instanceof Error ? error.message : "Unexpected team service error." }, 500);
  }
});
