import type { Totals } from "@/types/kopitiam";
export function formatRp(n: number): string {
 return "Rp " + String(Math.round(n) || 0).replace(/\B(?=(\d{3})+(?!\d))/g, ".");
}
export function calculateTotals(subtotal: number): Totals {
 const pb1 = Math.round(subtotal * 0.10);
 const service = Math.round(subtotal * 0.05);
 return { subtotal, pb1, service, grandTotal: subtotal + pb1 + service };
}
