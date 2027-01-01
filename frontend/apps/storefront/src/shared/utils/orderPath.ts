const orderIdPattern = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;

export function orderPath(id?: string | null) {
  return id && orderIdPattern.test(id) ? `/account/orders/${id}` : null;
}
