import { FormEvent, useCallback, useEffect, useState } from 'react';
import { AdminLayout } from '@/components/admin/AdminLayout';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Loader2, Mail, UserPlus, Users } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';

type TeamRole = 'admin' | 'manager' | 'staff';
type TeamAction = 'invite' | 'assign-existing';

interface TeamMember {
  user_id: string;
  email: string;
  name: string | null;
  role: TeamRole;
  created_at: string;
}

interface TeamResponse {
  members?: TeamMember[];
  member?: TeamMember;
  error?: string;
}

function isTeamRole(role: string): role is TeamRole {
  return role === 'admin' || role === 'manager' || role === 'staff';
}

export default function Team() {
  const [members, setMembers] = useState<TeamMember[]>([]);
  const [inviteEmail, setInviteEmail] = useState('');
  const [existingEmail, setExistingEmail] = useState('');
  const [inviteRole, setInviteRole] = useState<TeamRole>('manager');
  const [existingRole, setExistingRole] = useState<TeamRole>('manager');
  const [loading, setLoading] = useState(true);
  const [savingAction, setSavingAction] = useState<TeamAction | null>(null);
  const { toast } = useToast();

  const fetchMembers = useCallback(async () => {
    try {
      const { data: roleRows, error: rolesError } = await supabase
        .from('user_roles')
        .select('user_id, role, created_at')
        .order('created_at', { ascending: true });

      if (rolesError) {
        throw rolesError;
      }

      const teamRoles = (roleRows ?? []).filter((row) => isTeamRole(row.role));
      const userIds = [...new Set(teamRoles.map((row) => row.user_id))];
      const { data: profiles, error: profilesError } = userIds.length
        ? await supabase
          .from('profiles')
          .select('user_id, email, name, display_name')
          .in('user_id', userIds)
        : { data: [], error: null };

      if (profilesError) {
        toast({
          title: 'Team loaded with limited details',
          description: profilesError.message,
          variant: 'destructive',
        });
      }

      const profileByUserId = new Map((profiles ?? []).map((profile) => [profile.user_id, profile]));
      setMembers(teamRoles.map((row) => {
        const profile = profileByUserId.get(row.user_id);
        return {
          user_id: row.user_id,
          email: profile?.email || 'Email unavailable',
          name: profile?.name || profile?.display_name || null,
          role: row.role,
          created_at: row.created_at,
        };
      }));
    } catch (error) {
      toast({
        title: 'Unable to load team',
        description: error instanceof Error ? error.message : 'Unexpected team loading error.',
        variant: 'destructive',
      });
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    void fetchMembers();
  }, [fetchMembers]);

  const addTeamMember = async (event: FormEvent<HTMLFormElement>, action: TeamAction) => {
    event.preventDefault();
    const email = (action === 'invite' ? inviteEmail : existingEmail).trim().toLowerCase();
    if (!email) return;

    setSavingAction(action);
    const role = action === 'invite' ? inviteRole : existingRole;
    try {
      const { data, error } = await supabase.functions.invoke<TeamResponse>('manage-team', {
        body: { action, email, role },
      });

      if (error || data?.error || !data?.member) {
        toast({
          title: action === 'invite' ? 'Invitation failed' : 'Could not add team member',
          description: data?.error || error?.message || 'The team service did not return a member.',
          variant: 'destructive',
        });
      } else {
        toast({
          title: action === 'invite' ? 'Invitation sent' : 'Team member added',
          description: `${data.member.email} was added as ${data.member.role}.`,
        });
        if (action === 'invite') setInviteEmail('');
        else setExistingEmail('');
        await fetchMembers();
      }
    } catch (error) {
      toast({
        title: action === 'invite' ? 'Invitation failed' : 'Could not add team member',
        description: error instanceof Error ? error.message : 'Unexpected team service error.',
        variant: 'destructive',
      });
    } finally {
      setSavingAction(null);
    }
  };

  const roleSelect = (role: TeamRole, onChange: (value: TeamRole) => void, id: string) => (
    <Select
      value={role}
      onValueChange={(value) => {
        if (value === 'admin' || value === 'manager') onChange(value);
      }}
    >
      <SelectTrigger id={id}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value="manager">Manager</SelectItem>
        <SelectItem value="staff">Staff</SelectItem>
        <SelectItem value="admin">Admin</SelectItem>
      </SelectContent>
    </Select>
  );

  return (
    <AdminLayout>
      <div className="mb-8">
        <h1 className="text-2xl font-semibold text-foreground">Team Management</h1>
        <p className="text-muted-foreground">Invite teammates or add an existing account as a Manager or Admin.</p>
      </div>

      <div className="mb-6 grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-info/10">
                <Mail className="h-5 w-5 text-info" />
              </div>
              <div>
                <CardTitle>Invite by email</CardTitle>
                <CardDescription>Send a secure sign-in invitation to a new teammate.</CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <form className="space-y-4" onSubmit={(event) => void addTeamMember(event, 'invite')}>
              <div className="space-y-2">
                <Label htmlFor="invite-email">Email address</Label>
                <Input
                  id="invite-email"
                  type="email"
                  required
                  value={inviteEmail}
                  onChange={(event) => setInviteEmail(event.target.value)}
                  placeholder="name@example.com"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="invite-role">Role</Label>
                {roleSelect(inviteRole, setInviteRole, 'invite-role')}
              </div>
              <Button type="submit" disabled={savingAction !== null}>
                {savingAction === 'invite' ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Mail className="mr-2 h-4 w-4" />}
                Send invitation
              </Button>
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-accent/10">
                <UserPlus className="h-5 w-5 text-accent" />
              </div>
              <div>
                <CardTitle>Add existing account</CardTitle>
                <CardDescription>Assign a role to an account already registered in this store.</CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <form className="space-y-4" onSubmit={(event) => void addTeamMember(event, 'assign-existing')}>
              <div className="space-y-2">
                <Label htmlFor="existing-email">Registered email address</Label>
                <Input
                  id="existing-email"
                  type="email"
                  required
                  value={existingEmail}
                  onChange={(event) => setExistingEmail(event.target.value)}
                  placeholder="name@example.com"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="existing-role">Role</Label>
                {roleSelect(existingRole, setExistingRole, 'existing-role')}
              </div>
              <Button type="submit" variant="outline" disabled={savingAction !== null}>
                {savingAction === 'assign-existing' ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <UserPlus className="mr-2 h-4 w-4" />}
                Add account
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <div className="flex items-center gap-3">
            <Users className="h-5 w-5 text-muted-foreground" />
            <div>
              <CardTitle>Team members</CardTitle>
              <CardDescription>Staff can manage products and orders. Only Admins can manage team access.</CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="flex h-24 items-center justify-center">
              <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
            </div>
          ) : members.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted-foreground">No team members found.</p>
          ) : (
            <div className="divide-y divide-border">
              {members.map((member) => (
                <div key={member.user_id} className="flex flex-col gap-2 py-4 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <p className="font-medium text-foreground">{member.name || member.email}</p>
                    <p className="text-sm text-muted-foreground">{member.email}</p>
                  </div>
                  <div className="flex items-center gap-3">
                    <Badge variant={member.role === 'admin' ? 'default' : 'secondary'}>
                      {member.role === 'admin' ? 'Admin' : member.role === 'manager' ? 'Manager' : 'Staff'}
                    </Badge>
                    <span className="text-xs text-muted-foreground">
                      Added {new Date(member.created_at).toLocaleDateString()}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </AdminLayout>
  );
}
