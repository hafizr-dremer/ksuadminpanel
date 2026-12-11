import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider } from "@/contexts/AuthContext";
import { ProtectedRoute } from "@/components/ProtectedRoute";
import Index from "./pages/Index";
import Auth from "./pages/Auth";
import Orders from "./pages/Orders";
import Products from "./pages/Products";
import Categories from "./pages/Categories";
import Subcategories from "./pages/Subcategories";
import Customers from "./pages/Customers";
import Analytics from "./pages/Analytics";
import ProductViewsAnalytics from "./pages/ProductViewsAnalytics";
import Reviews from "./pages/Reviews";
import NotificationSettings from "./pages/NotificationSettings";
import TrackingSettings from "./pages/TrackingSettings";
import Appearance from "./pages/Appearance";
import Team from "./pages/Team";
import Offers from "./pages/Offers";
import Profile from "./pages/account/Profile";
import AccountSettings from "./pages/account/AccountSettings";
import Billing from "./pages/account/Billing";
import NotFound from "./pages/NotFound";

const queryClient = new QueryClient();

const App = () => (
  <QueryClientProvider client={queryClient}>
    <AuthProvider>
      <TooltipProvider>
        <Toaster />
        <Sonner />
        <BrowserRouter>
          <Routes>
            <Route path="/" element={<ProtectedRoute requireStaff><Index /></ProtectedRoute>} />
            <Route path="/auth" element={<Auth />} />
            <Route path="/orders" element={<ProtectedRoute requireTeamMember><Orders /></ProtectedRoute>} />
            <Route path="/products" element={<ProtectedRoute requireProductAccess><Products /></ProtectedRoute>} />
            <Route path="/categories" element={<ProtectedRoute requireAdmin><Categories /></ProtectedRoute>} />
            <Route path="/subcategories" element={<ProtectedRoute requireAdmin><Subcategories /></ProtectedRoute>} />
            <Route path="/customers" element={<ProtectedRoute requireStaff><Customers /></ProtectedRoute>} />
            <Route path="/analytics" element={<ProtectedRoute requireAdmin><Analytics /></ProtectedRoute>} />
            <Route path="/product-views" element={<ProtectedRoute requireAdmin><ProductViewsAnalytics /></ProtectedRoute>} />
            <Route path="/reviews" element={<ProtectedRoute requireAdmin><Reviews /></ProtectedRoute>} />
            <Route path="/settings" element={<Navigate to="/appearance" replace />} />
            <Route path="/notification-settings" element={<ProtectedRoute requireAdmin><NotificationSettings /></ProtectedRoute>} />
            <Route path="/tracking-settings" element={<ProtectedRoute requireAdmin><TrackingSettings /></ProtectedRoute>} />
            <Route path="/appearance" element={<ProtectedRoute requireAdmin><Appearance /></ProtectedRoute>} />
            <Route path="/team" element={<ProtectedRoute requireAdmin><Team /></ProtectedRoute>} />
            <Route path="/offers" element={<ProtectedRoute requireAdmin><Offers /></ProtectedRoute>} />
            <Route path="/delivery-offers" element={<Navigate to="/offers" replace />} />
            <Route path="/account/profile" element={<ProtectedRoute requireStaff><Profile /></ProtectedRoute>} />
            <Route path="/account/settings" element={<ProtectedRoute requireStaff><AccountSettings /></ProtectedRoute>} />
            <Route path="/account/billing" element={<ProtectedRoute requireAdmin><Billing /></ProtectedRoute>} />
            <Route path="*" element={<NotFound />} />
          </Routes>
        </BrowserRouter>
      </TooltipProvider>
    </AuthProvider>
  </QueryClientProvider>
);

export default App;
