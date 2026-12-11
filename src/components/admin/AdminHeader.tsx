import { useState, useEffect } from "react";
import { Search, ChevronDown, Menu, PanelLeftClose, PanelLeft } from "lucide-react";
import { NotificationDropdown } from "@/components/admin/NotificationDropdown";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { supabase } from "@/integrations/supabase/client";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";

interface AdminHeaderProps {
  sidebarOpen: boolean;
  onToggleSidebar: () => void;
  onToggleMobileSidebar: () => void;
}

export function AdminHeader({ sidebarOpen, onToggleSidebar, onToggleMobileSidebar }: AdminHeaderProps) {
  const [profileName, setProfileName] = useState<string | null>(null);
  const navigate = useNavigate();
  const { user, signOut, isAdmin, isManager, isStaff } = useAuth();

  useEffect(() => {
    const fetchProfile = async () => {
      if (!user) return;
      const { data } = await supabase
        .from('profiles')
        .select('name, display_name')
        .eq('user_id', user.id)
        .single();
      
      setProfileName(data?.name || data?.display_name || user.email || null);
    };
    fetchProfile();
  }, [user]);

  const getInitials = (name: string | null) => {
    if (!name) return 'U';
    const parts = name.split(' ').filter(Boolean);
    if (parts.length >= 2) {
      return (parts[0][0] + parts[1][0]).toUpperCase();
    }
    return name.substring(0, 2).toUpperCase();
  };

  const handleLogout = async () => {
    await signOut();
    navigate('/auth');
  };

  return (
    <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-border bg-card px-4 md:px-6">
      {/* Left Side - Menu Toggle + Search */}
      <div className="flex items-center gap-3 flex-1">
        {/* Mobile menu button */}
        <Button 
          variant="ghost" 
          size="icon"
          className="lg:hidden h-9 w-9"
          onClick={onToggleMobileSidebar}
        >
          <Menu className="h-5 w-5" />
        </Button>
        
        {/* Desktop sidebar toggle */}
        <Button 
          variant="ghost" 
          size="icon"
          className="hidden lg:flex h-9 w-9"
          onClick={onToggleSidebar}
        >
          {sidebarOpen ? (
            <PanelLeftClose className="h-5 w-5" />
          ) : (
            <PanelLeft className="h-5 w-5" />
          )}
        </Button>
        
        {/* Search */}
        <div className="relative w-full max-w-md">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            type="search"
            placeholder={isManager ? "Search orders and customers..." : isStaff ? "Search orders and products..." : "Search orders, products, customers..."}
            className="h-10 w-full bg-background pl-10 text-sm focus-visible:ring-accent"
          />
        </div>
      </div>

      {/* Right Side */}
      <div className="flex items-center gap-2">
        {/* Notifications */}
        {isAdmin && <NotificationDropdown />}

        {/* User Menu */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" className="flex items-center gap-2 px-2">
              <div className="flex h-8 w-8 items-center justify-center rounded-full bg-accent text-accent-foreground">
                <span className="text-sm font-medium">{getInitials(profileName)}</span>
              </div>
              <div className="hidden text-left md:block">
                <p className="text-sm font-medium truncate max-w-[120px]">{profileName || 'User'}</p>
                <p className="text-xs text-muted-foreground">{isAdmin ? 'Admin' : isManager ? 'Manager' : 'Staff'}</p>
              </div>
              <ChevronDown className="h-4 w-4 text-muted-foreground" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-56 bg-popover">
            <DropdownMenuLabel>My Account</DropdownMenuLabel>
            <DropdownMenuSeparator />
            {!isStaff && <DropdownMenuItem onClick={() => navigate('/account/profile')}>Profile</DropdownMenuItem>}
            {!isStaff && <DropdownMenuItem onClick={() => navigate('/account/settings')}>Settings</DropdownMenuItem>}
            {isAdmin && <DropdownMenuItem onClick={() => navigate('/account/billing')}>Billing</DropdownMenuItem>}
            <DropdownMenuSeparator />
            <DropdownMenuItem className="text-destructive" onClick={handleLogout}>
              Log out
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
}
