import { useEffect, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';

interface VisitorInfo {
  visitorId: string;
  currentPage: string;
  productId?: string;
  productName?: string;
  enteredAt: string;
  lastActiveAt: string;
  userAgent: string;
  isAuthenticated: boolean;
}

// Generate or retrieve visitor ID
const getVisitorId = (): string => {
  let visitorId = localStorage.getItem('visitor_id');
  if (!visitorId) {
    visitorId = crypto.randomUUID();
    localStorage.setItem('visitor_id', visitorId);
  }
  return visitorId;
};

export function useVisitorPresence() {
  const visitorId = getVisitorId();

  const trackPresence = useCallback(async (productId?: string, productName?: string) => {
    const channel = supabase.channel('website_visitors', {
      config: {
        presence: {
          key: visitorId,
        },
      },
    });

    const { data: { user } } = await supabase.auth.getUser();

    const visitorInfo: VisitorInfo = {
      visitorId,
      currentPage: window.location.pathname,
      productId,
      productName,
      enteredAt: new Date().toISOString(),
      lastActiveAt: new Date().toISOString(),
      userAgent: navigator.userAgent.substring(0, 100),
      isAuthenticated: !!user,
    };

    channel.subscribe(async (status) => {
      if (status === 'SUBSCRIBED') {
        await channel.track(visitorInfo);
      }
    });

    // Update last active time every 15 seconds
    const interval = setInterval(async () => {
      await channel.track({
        ...visitorInfo,
        lastActiveAt: new Date().toISOString(),
      });
    }, 15000);

    return () => {
      clearInterval(interval);
      channel.unsubscribe();
    };
  }, [visitorId]);

  const updateCurrentPage = useCallback(async (page: string, productId?: string, productName?: string) => {
    const channel = supabase.channel('website_visitors', {
      config: {
        presence: {
          key: visitorId,
        },
      },
    });

    const { data: { user } } = await supabase.auth.getUser();

    const visitorInfo: VisitorInfo = {
      visitorId,
      currentPage: page,
      productId,
      productName,
      enteredAt: new Date().toISOString(),
      lastActiveAt: new Date().toISOString(),
      userAgent: navigator.userAgent.substring(0, 100),
      isAuthenticated: !!user,
    };

    await channel.track(visitorInfo);
  }, [visitorId]);

  return {
    visitorId,
    trackPresence,
    updateCurrentPage,
  };
}
