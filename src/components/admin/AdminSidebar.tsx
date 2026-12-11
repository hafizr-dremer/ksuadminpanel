import { useState, useEffect } from "react";
import { 
  LayoutDashboard, 
  Package, 
  ShoppingCart, 
  Users, 
  BarChart3, 
  Star,
  LogOut,
  User,
  CreditCard,
  UserCog,
  ChevronDown,
  FolderOpen,
  Layers,
  Box,
  Palette,
  Eye,
  Activity,
  Tag,
  Bell,
  UserPlus
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useAuth } from "@/contexts/AuthContext";
import { useNavigate, useLocation } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";

interface NavItem {
  icon: React.ElementType;
  label: string;
  href: string;
  badge?: number;
}

interface NavGroup {
  icon: React.ElementType;
  label: string;
  items: NavItem[];
}

const mainNavItemsBase: Omit<NavItem, 'badge'>[] = [
  { icon: LayoutDashboard, label: "Dashboard", href: "/" },
  { icon: ShoppingCart, label: "Orders", href: "/orders" },
  { icon: Users, label: "Customers", href: "/customers" },
  { icon: BarChart3, label: "Analytics", href: "/analytics" },
  { icon: Eye, label: "Product Views", href: "/product-views" },
];

const productsGroup: NavGroup = {
  icon: Package,
  label: "Products",
  items: [
    { icon: Box, label: "All Products", href: "/products" },
    { icon: FolderOpen, label: "Categories", href: "/categories" },
    { icon: Layers, label: "Subcategories", href: "/subcategories" },
  ]
};

const secondaryNavItems: NavItem[] = [
  { icon: Star, label: "Reviews", href: "/reviews" },
  { icon: Tag, label: "Offers", href: "/offers" },
];

const accountNavItems: NavItem[] = [
  { icon: User, label: "My Profile", href: "/account/profile" },
  { icon: UserCog, label: "Account Settings", href: "/account/settings" },
  { icon: CreditCard, label: "Payment", href: "/account/billing" },
];

const settingsNavItems: NavItem[] = [
  { icon: Palette, label: "Appearance", href: "/appearance" },
  { icon: Bell, label: "Notification Settings", href: "/notification-settings" },
  { icon: Activity, label: "Tracking", href: "/tracking-settings" },
  { icon: UserPlus, label: "Team", href: "/team" },
];

interface AdminSidebarProps {
  currentPath?: string;
  isOpen?: boolean;
  isMobileOpen?: boolean;
  onClose?: () => void;
}

export function AdminSidebar({ currentPath = "/", isOpen = true, isMobileOpen = false, onClose }: AdminSidebarProps) {
  const { signOut, user, isAdmin, isManager, isStaff } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [isProductsOpen, setIsProductsOpen] = useState(
    productsGroup.items.some(item => currentPath === item.href)
  );
  const [pendingOrdersCount, setPendingOrdersCount] = useState(0);
  const [lastSeenOrdersCount, setLastSeenOrdersCount] = useState<number | null>(null);

  // Fetch pending orders and track if there are new ones since last view
  useEffect(() => {
    const fetchPendingOrders = async () => {
      const { count, error } = await supabase
        .from('orders')
        .select('id', { count: 'exact', head: true })
        .eq('status', 'pending');
      
      if (!error && count !== null) {
        setPendingOrdersCount(count);
      }
    };

    fetchPendingOrders();

    // Subscribe to real-time updates
    const channel = supabase
      .channel('sidebar-orders-updates')
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'orders' },
        () => {
          fetchPendingOrders();
        }
      )
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'orders' },
        () => {
          fetchPendingOrders();
        }
      )
      .on(
        'postgres_changes',
        { event: 'DELETE', schema: 'public', table: 'orders' },
        () => {
          fetchPendingOrders();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  // Mark as viewed when navigating to orders page
  useEffect(() => {
    if (location.pathname === '/orders' || currentPath === '/orders') {
      setLastSeenOrdersCount(pendingOrdersCount);
    }
  }, [location.pathname, currentPath, pendingOrdersCount]);

  // Show badge only if there are more orders than when last seen
  const showOrdersBadge = lastSeenOrdersCount === null 
    ? pendingOrdersCount > 0 
    : pendingOrdersCount > lastSeenOrdersCount;

  // Build nav items with dynamic badge
  const mainNavItems: NavItem[] = mainNavItemsBase
    .filter(item =>
      isAdmin
      || (isManager && ['/', '/orders', '/customers'].includes(item.href))
      || (isStaff && item.href === '/orders')
    )
    .map(item => ({
    ...item,
    badge: item.href === '/orders' && showOrdersBadge
      ? pendingOrdersCount 
      : undefined
    }));

  const handleSignOut = async () => {
    await signOut();
    navigate('/auth');
  };

  const isProductsActive = productsGroup.items.some(item => currentPath === item.href);
  const visibleProductItems = isAdmin
    ? productsGroup.items
    : productsGroup.items.filter(item => item.href === '/products');

  return (
    <aside className={cn(
      "fixed left-0 top-0 z-40 h-screen w-64 bg-sidebar transition-transform duration-300",
      // Desktop: controlled by isOpen prop
      isOpen ? "lg:translate-x-0" : "lg:-translate-x-full",
      // Mobile: controlled by isMobileOpen prop
      isMobileOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0",
      // When desktop sidebar is closed, hide it completely
      !isOpen && "lg:-translate-x-full"
    )}>
      <div className="flex h-full flex-col">
        {/* Logo */}
        <div className="flex h-16 items-center gap-3 border-b border-sidebar-border px-6">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-sidebar-primary">
            <Package className="h-5 w-5 text-sidebar-primary-foreground" />
          </div>
          <span className="text-lg font-semibold text-sidebar-foreground">ShopAdmin</span>
        </div>

        {/* Main Navigation */}
        <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
          <div className="space-y-1">
            {mainNavItems.map((item) => (
              <NavLink 
                key={item.href} 
                item={item} 
                isActive={currentPath === item.href} 
              />
            ))}
            
            {/* Products Collapsible Group */}
            {(isAdmin || isStaff) && <div>
              <button
                onClick={() => setIsProductsOpen(!isProductsOpen)}
                className={cn(
                  "group flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-all duration-200",
                  isProductsActive
                    ? "bg-sidebar-accent text-sidebar-primary"
                    : "text-sidebar-foreground/70 hover:bg-sidebar-accent hover:text-sidebar-foreground"
                )}
              >
                <productsGroup.icon className={cn(
                  "h-5 w-5 transition-colors",
                  isProductsActive ? "text-sidebar-primary" : "text-sidebar-muted group-hover:text-sidebar-foreground"
                )} />
                <span className="flex-1 text-left">{productsGroup.label}</span>
                <ChevronDown className={cn(
                  "h-4 w-4 transition-transform duration-200",
                  isProductsOpen && "rotate-180"
                )} />
              </button>
              {isProductsOpen && (
                <div className="ml-4 mt-1 space-y-1 border-l border-sidebar-border pl-3">
                  {visibleProductItems.map((item) => (
                    <NavLink 
                      key={item.href} 
                      item={item} 
                      isActive={currentPath === item.href} 
                    />
                  ))}
                </div>
              )}
            </div>}
          </div>

          {isAdmin && <div className="py-4">
            <div className="mb-2 px-3 text-xs font-medium uppercase tracking-wider text-sidebar-muted">
              Management
            </div>
            <div className="space-y-1">
              {secondaryNavItems.map((item) => (
                <NavLink 
                  key={item.href} 
                  item={item} 
                  isActive={currentPath === item.href} 
                />
              ))}
            </div>
          </div>}

          {(isAdmin || isManager) && (
            <div className="py-4">
              <div className="mb-2 px-3 text-xs font-medium uppercase tracking-wider text-sidebar-muted">
                Account
              </div>
            <div className="space-y-1">
              {accountNavItems
                .filter(item => isAdmin || item.href !== '/account/billing')
                .map((item) => (
                <NavLink 
                  key={item.href} 
                  item={item} 
                  isActive={currentPath === item.href} 
                />
                ))}
            </div>
            </div>
          )}

          {isAdmin && (
            <div className="py-4">
              <div className="mb-2 px-3 text-xs font-medium uppercase tracking-wider text-sidebar-muted">
                Settings
              </div>
              <div className="space-y-1">
                {settingsNavItems.map((item) => (
                  <NavLink
                    key={item.href}
                    item={item}
                    isActive={currentPath === item.href}
                  />
                ))}
              </div>
            </div>
          )}
        </nav>

        {/* Account actions */}
        <div className="border-t border-sidebar-border px-3 py-4">
          <div className="space-y-1">
            <button
              onClick={handleSignOut}
              className="group flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-sidebar-foreground/70 transition-all duration-200 hover:bg-sidebar-accent hover:text-sidebar-foreground"
            >
              <LogOut className="h-5 w-5 text-sidebar-muted group-hover:text-sidebar-foreground" />
              <span className="flex-1 text-left">Sign out</span>
            </button>
          </div>
          {user && (
            <div className="mt-4 rounded-lg bg-sidebar-accent p-3">
              <p className="truncate text-sm font-medium text-sidebar-foreground">{user.email}</p>
              <p className="text-xs text-sidebar-muted">{isAdmin ? 'Administrator' : isManager ? 'Manager' : 'Staff'}</p>
            </div>
          )}
        </div>
      </div>
    </aside>
  );
}

function NavLink({ item, isActive }: { item: NavItem; isActive: boolean }) {
  const Icon = item.icon;
  
  return (
    <a
      href={item.href}
      className={cn(
        "group flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-all duration-200",
        isActive
          ? "bg-sidebar-accent text-sidebar-primary"
          : "text-sidebar-foreground/70 hover:bg-sidebar-accent hover:text-sidebar-foreground"
      )}
    >
      <Icon className={cn(
        "h-5 w-5 transition-colors",
        isActive ? "text-sidebar-primary" : "text-sidebar-muted group-hover:text-sidebar-foreground"
      )} />
      <span className="flex-1">{item.label}</span>
      {item.badge && (
        <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-sidebar-primary px-1.5 text-xs font-medium text-sidebar-primary-foreground">
          {item.badge}
        </span>
      )}
    </a>
  );
}
