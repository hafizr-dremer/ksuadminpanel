import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import type { Json } from "@/integrations/supabase/types";

export interface Notification {
  id: string;
  user_id: string;
  message: string;
  is_read: boolean;
  type: string | null;
  metadata: Json | null;
  created_at: string;
  duplicateIds?: string[];
}

function asJsonObject(value: Json | null): Record<string, Json | undefined> | null {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return null;
  }

  return value;
}

function deduplicateNotifications(rows: Notification[]): Notification[] {
  const grouped = new Map<string, Notification>();

  rows.forEach((notification) => {
    const metadata = asJsonObject(notification.metadata);
    const eventId = notification.type === 'order'
      ? metadata?.order_id
      : notification.type === 'review'
        ? metadata?.review_id
        : null;
    const key = typeof eventId === 'string' || typeof eventId === 'number'
      ? `${notification.user_id}:${notification.type}:${eventId}`
      : notification.id;

    const existing = grouped.get(key);
    if (!existing) {
      grouped.set(key, { ...notification, duplicateIds: [] });
      return;
    }

    const duplicateIds = [...(existing.duplicateIds || []), notification.id];
    if (existing.is_read && !notification.is_read) {
      grouped.set(key, {
        ...notification,
        is_read: false,
        duplicateIds: [...duplicateIds, existing.id],
      });
    } else {
      grouped.set(key, {
        ...existing,
        is_read: existing.is_read && notification.is_read,
        duplicateIds,
      });
    }
  });

  return Array.from(grouped.values());
}

export function useNotifications() {
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const { user } = useAuth();

  const fetchNotifications = useCallback(async () => {
    if (!user) return;
    const { data, error } = await supabase
      .from("notifications")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(50);

    if (!error && data) {
      const uniqueNotifications = deduplicateNotifications(data);
      setNotifications(uniqueNotifications);
      setUnreadCount(uniqueNotifications.filter((n) => !n.is_read).length);
    }
    setIsLoading(false);
  }, [user]);

  useEffect(() => {
    fetchNotifications();

    const channel = supabase
      .channel("notifications-realtime")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "notifications" },
        () => {
          fetchNotifications();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [fetchNotifications]);

  const markAsRead = useCallback(async (notificationId: string) => {
    const notification = notifications.find((item) => item.id === notificationId);
    const notificationIds = notification
      ? [notification.id, ...(notification.duplicateIds || [])]
      : [notificationId];

    await supabase
      .from("notifications")
      .update({ is_read: true })
      .in("id", notificationIds);
    
    setNotifications((prev) =>
      prev.map((n) =>
        n.id === notificationId || n.duplicateIds?.includes(notificationId)
          ? { ...n, is_read: true }
          : n
      )
    );
    setUnreadCount((prev) => Math.max(0, prev - (notification?.is_read ? 0 : 1)));
  }, [notifications]);

  const markAllAsRead = useCallback(async () => {
    await supabase
      .from("notifications")
      .update({ is_read: true })
      .eq("is_read", false);
    
    setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
    setUnreadCount(0);
  }, []);

  const sendNotification = useCallback(
    async (message: string, options?: { type?: string; metadata?: Record<string, unknown>; send_email?: boolean; admin_email?: string }) => {
      const { data, error } = await supabase.functions.invoke("send-notification", {
        body: { message, ...options },
      });
      if (error) throw error;
      return data;
    },
    []
  );

  return {
    notifications,
    unreadCount,
    isLoading,
    markAsRead,
    markAllAsRead,
    sendNotification,
    refetch: fetchNotifications,
  };
}
