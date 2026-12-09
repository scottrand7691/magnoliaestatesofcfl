export const STORE_EVENT = "magnolia-store-changed";

export function markStoreChanged() {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new Event(STORE_EVENT));
}
