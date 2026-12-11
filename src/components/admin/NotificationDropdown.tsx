import { Bell, Check, CheckCheck, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useNotifications, type Notification } from "@/hooks/useNotifications";
import { cn } from "@/lib/utils";
import { formatDistanceToNow } from "date-fns";
import { getOrderDisplayId } from "@/lib/orderId";

function getOrderReference(notification: Notification): string | null {
  if (!notification.metadata || typeof notification.metadata !== "object" || Array.isArray(notification.metadata)) {
    return null;
  }

  const orderId = notification.metadata.order_id;
  const orderNumber = notification.metadata.order_number;
  const storedOrderNumber = typeof orderNumber === "string" || typeof orderNumber === "number"
    ? String(orderNumber)
    : null;
  const id = typeof orderId === "string" && orderId.length > 0
    ? orderId
    : storedOrderNumber;

  return id ? getOrderDisplayId({ id, order_number: storedOrderNumber }) : null;
}

function NotificationItem({
  notification,
  onMarkRead,
}: {
  notification: Notification;
  onMarkRead: (id: string) => void;
}) {
  const typeColors: Record<string, string> = {
    order: "bg-blue-500/10 text-blue-600",
    review: "bg-amber-500/10 text-amber-600",
    general: "bg-muted text-muted-foreground",
    alert: "bg-destructive/10 text-destructive",
  };

  return (
    <DropdownMenuItem
      className={cn(
        "flex flex-col items-start gap-1 p-3 cursor-pointer",
        !notification.is_read && "bg-accent/50"
      )}
      onClick={() => {
        if (!notification.is_read) onMarkRead(notification.id);
      }}
    >
      <div className="flex w-full items-center justify-between gap-2">
        <span
          className={cn(
            "rounded-full px-2 py-0.5 text-[10px] font-medium uppercase",
            typeColors[notification.type || "general"] || typeColors.general
          )}
        >
          {notification.type}
        </span>
        <span className="text-[10px] text-muted-foreground whitespace-nowrap">
          {formatDistanceToNow(new Date(notification.created_at), { addSuffix: true })}
        </span>
      </div>
      <p className="text-sm leading-snug line-clamp-2">{notification.message}</p>
      {notification.type === "order" && getOrderReference(notification) && (
        <p className="text-xs text-muted-foreground">
          Order #{getOrderReference(notification)}
        </p>
      )}
      {!notification.is_read && (
        <div className="flex w-full justify-end">
          <span className="text-[10px] text-primary flex items-center gap-1">
            <Check className="h-3 w-3" /> Mark read
          </span>
        </div>
      )}
    </DropdownMenuItem>
  );
}

export function NotificationDropdown() {
  const { notifications, unreadCount, isLoading, markAsRead, markAllAsRead } =
    useNotifications();

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" className="relative h-10 w-10">
          <Bell className="h-5 w-5 text-muted-foreground" />
          {unreadCount > 0 && (
            <Badge
              variant="destructive"
              className="absolute -right-1 -top-1 h-5 min-w-[20px] px-1.5 text-xs"
            >
              {unreadCount > 99 ? "99+" : unreadCount}
            </Badge>
          )}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-80 bg-popover">
        <DropdownMenuLabel className="flex items-center justify-between">
          <span>Notifications</span>
          {unreadCount > 0 && (
            <Button
              variant="ghost"
              size="sm"
              className="h-auto p-0 text-xs text-primary hover:text-primary/80"
              onClick={(e) => {
                e.preventDefault();
                markAllAsRead();
              }}
            >
              <CheckCheck className="mr-1 h-3 w-3" />
              Mark all read
            </Button>
          )}
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <ScrollArea className="max-h-80">
          {isLoading ? (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
            </div>
          ) : notifications.length === 0 ? (
            <div className="py-8 text-center text-sm text-muted-foreground">
              No notifications yet
            </div>
          ) : (
            notifications.map((n) => (
              <NotificationItem
                key={n.id}
                notification={n}
                onMarkRead={markAsRead}
              />
            ))
          )}
        </ScrollArea>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
