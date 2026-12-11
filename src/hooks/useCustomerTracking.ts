import { useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';

// Generate or retrieve session ID
const getSessionId = (): string => {
  let sessionId = sessionStorage.getItem('customer_session_id');
  if (!sessionId) {
    sessionId = crypto.randomUUID();
    sessionStorage.setItem('customer_session_id', sessionId);
  }
  return sessionId;
};

interface TrackActionOptions {
  actionType: string;
  pageUrl?: string;
  productId?: string;
  metadata?: Record<string, unknown>;
}

export function useCustomerTracking() {
  const trackAction = useCallback(async (options: TrackActionOptions) => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      
      // Use type assertion since customer_actions table was just created
      await (supabase.from('customer_actions') as any).insert({
        session_id: getSessionId(),
        user_id: user?.id || null,
        action_type: options.actionType,
        page_url: options.pageUrl || window.location.pathname,
        product_id: options.productId || null,
        metadata: options.metadata || {},
      });
    } catch (error) {
      // Silently fail - don't interrupt user experience
      console.error('Failed to track action:', error);
    }
  }, []);

  const trackPageView = useCallback((pageUrl?: string) => {
    trackAction({ actionType: 'page_view', pageUrl });
  }, [trackAction]);

  const trackProductClick = useCallback((productId: string) => {
    trackAction({ actionType: 'product_click', productId });
  }, [trackAction]);

  const trackAddToCart = useCallback((productId: string, quantity: number = 1) => {
    trackAction({ 
      actionType: 'add_to_cart', 
      productId, 
      metadata: { quantity } 
    });
  }, [trackAction]);

  const trackSearch = useCallback((searchTerm: string) => {
    trackAction({ 
      actionType: 'search', 
      metadata: { searchTerm } 
    });
  }, [trackAction]);

  const trackCheckoutStart = useCallback(() => {
    trackAction({ actionType: 'checkout_start' });
  }, [trackAction]);

  return {
    trackAction,
    trackPageView,
    trackProductClick,
    trackAddToCart,
    trackSearch,
    trackCheckoutStart,
  };
}
