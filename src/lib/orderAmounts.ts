export function toFiniteNumber(value: unknown): number | null {
  if (typeof value !== 'number' && typeof value !== 'string') {
    return null;
  }

  if (typeof value === 'string' && !value.trim()) {
    return null;
  }

  const parsed = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

export function getOrderTotal(order: { amount?: unknown; total?: unknown }): number {
  return toFiniteNumber(order.total) ?? toFiniteNumber(order.amount) ?? 0;
}

export function getOrderSubtotal(order: {
  amount?: unknown;
  total?: unknown;
  subtotal?: unknown;
  shipping?: unknown;
}): number {
  const subtotal = toFiniteNumber(order.subtotal);
  if (subtotal !== null) {
    return subtotal;
  }

  const total = getOrderTotal(order);
  const shipping = toFiniteNumber(order.shipping);
  return shipping === null ? total : Math.max(0, total - shipping);
}
