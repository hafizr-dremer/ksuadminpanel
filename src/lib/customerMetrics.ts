import { getOrderCustomerDetails } from "@/lib/orderCustomer";
import type { Json } from "@/integrations/supabase/types";

interface CustomerOrder {
  id: string;
  user_id: string | null;
  customer_name: string | null;
  customer_email: string | null;
  customer_mobile: string | null;
  created_at: string | null;
  metadata: Json | null;
}

interface CustomerProfile {
  id: string;
  user_id: string | null;
  created_at: string;
}

export function getCustomerMetrics(
  orders: CustomerOrder[],
  profiles: CustomerProfile[],
  monthStart: Date,
) {
  const firstSeenByCustomer = new Map<string, number>();

  const addCustomer = (key: string, createdAt: string | null) => {
    const firstSeen = createdAt ? Date.parse(createdAt) : Number.NaN;
    const currentFirstSeen = firstSeenByCustomer.get(key);

    if (currentFirstSeen === undefined || (Number.isFinite(firstSeen) && firstSeen < currentFirstSeen)) {
      firstSeenByCustomer.set(key, firstSeen);
    }
  };

  profiles.forEach((profile) => {
    addCustomer(
      profile.user_id ? `user:${profile.user_id}` : `profile:${profile.id}`,
      profile.created_at,
    );
  });

  orders.forEach((order) => {
    const details = getOrderCustomerDetails(order);
    const email = details.email?.trim().toLowerCase();
    const phone = details.phone?.trim();
    const key = order.user_id
      ? `user:${order.user_id}`
      : email
        ? `email:${email}`
        : phone
          ? `phone:${phone}`
          : `order:${order.id}`;

    addCustomer(key, order.created_at);
  });

  const monthStartTime = monthStart.getTime();
  const previousCustomers = [...firstSeenByCustomer.values()]
    .filter((firstSeen) => Number.isFinite(firstSeen) && firstSeen < monthStartTime)
    .length;

  return {
    totalCustomers: firstSeenByCustomer.size,
    previousCustomers,
  };
}
