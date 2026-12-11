type OrderIdSource = {
  id: string;
  order_number?: string | null;
};

export const getOrderDisplayId = (order: OrderIdSource) => {
  const storedOrderNumber = order.order_number?.trim().toUpperCase();
  if (storedOrderNumber?.startsWith("KUS-")) {
    return `KUS-${storedOrderNumber.slice(4, 14)}`;
  }

  const compactId = order.id.replace(/-/g, "");
  if (/^[0-9a-f]{32}$/i.test(compactId)) {
    return `KUS-${compactId.slice(0, 10).toUpperCase()}`;
  }

  return storedOrderNumber || order.id;
};
