export function bookingCode(): string {
 return "ROK-" + String(Math.floor(1000 + Math.random() * 9000));
}
export function whatsappUrl(message: string): string {
 const number = process.env.NEXT_PUBLIC_WA_NUMBER || "6281234567890";
 return "https://wa.me/" + number + "?text=" + encodeURIComponent(message);
}
