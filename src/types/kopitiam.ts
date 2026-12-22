export interface Taste { sweet: number; savory: number; spicy: number }
export interface MenuItem {
 id: string; name: string; cat: string; price: number; img: string;
 tag: string; crave: string[]; taste: Taste; desc: string
}
export interface HeroDish {
 id: string; label: string; lines: string[]; bg: string; tone: string; accent: string; note: string
}
export interface BookChapter {
 id: string; num: string; pill: string; rightTitle: string; kicker: string;
 leftTitle: string; leftText: string; image: string; alt: string; items: string[]
}
export interface DrinkCard { id: string; index: string; title: string; kicker: string }
export interface SeatingZone { id: string; name: string; sub: string; img: string; alt: string }
export interface Catalog {
 MENU_ITEMS: MenuItem[]; HERO_DISHES: HeroDish[]; BOOK_CHAPTERS: BookChapter[];
 DRINK_CARDS: DrinkCard[]; SEATING_ZONES: SeatingZone[]
}
export interface CartEntry { id: string; qty: number }
export interface BookingForm {
 name: string; phone: string; guests: number; date: string; time: string; zone: string;
 note?: string; items: CartEntry[]
}
export interface Totals { subtotal: number; pb1: number; service: number; grandTotal: number }
export interface ReservationResult { bookingCode: string; whatsappUrl: string; totals: Totals }
export interface ApiPayloads { reservation: BookingForm; result: ReservationResult }
