import type { Json } from '@/integrations/supabase/types';

type JsonObject = { [key: string]: Json | undefined };

export interface OrderCustomerDetails {
  name: string | null;
  email: string | null;
  phone: string | null;
  address: string | null;
  city: string | null;
  district: string | null;
  note: string | null;
}

interface OrderCustomerSource {
  customer_name?: string | null;
  customer_email?: string | null;
  customer_mobile?: string | null;
  'Full Address'?: string | null;
  City?: string | null;
  District?: string | null;
  metadata?: Json | null;
}

const asJsonObject = (value: Json | undefined): JsonObject | null => {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return null;
  }

  return value;
};

const firstString = (...values: unknown[]): string | null => {
  for (const value of values) {
    if (typeof value === 'string' && value.trim()) {
      return value.trim();
    }
  }

  return null;
};

export function getOrderCustomerDetails(order: OrderCustomerSource): OrderCustomerDetails {
  const metadata = asJsonObject(order.metadata ?? undefined);
  const customer = asJsonObject(metadata?.customer);

  return {
    name: firstString(order.customer_name, customer?.name),
    email: firstString(order.customer_email, customer?.email),
    phone: firstString(order.customer_mobile, customer?.phone),
    address: firstString(order['Full Address'], customer?.address),
    city: firstString(order.City, customer?.city),
    district: firstString(order.District, customer?.district),
    note: firstString(customer?.note),
  };
}
