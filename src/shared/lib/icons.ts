import type { Component } from 'vue';
import {
  Baby, Banknote, Book, Briefcase, Bus, Car, Coffee, CreditCard, Droplets, Dumbbell, Film, Fuel, Gamepad2, Gift, GraduationCap,
  HeartPulse, House, Landmark, Laptop, PartyPopper, PawPrint, PiggyBank, Plane, Receipt, ShieldCheck, Shirt, ShoppingCart,
  Smartphone, Sparkles, Tag, Tv, Users, UtensilsCrossed, Wifi, Wrench, Zap
} from '@lucide/vue';

export const ICON_FALLBACK = 'etiqueta';

export const ICONS: Record<string, { name: string; component: Component }> = {
  casa: { name: 'Casa', component: House },
  comida: { name: 'Comida', component: UtensilsCrossed },
  compra: { name: 'Compra', component: ShoppingCart },
  cafe: { name: 'Café', component: Coffee },
  coche: { name: 'Coche', component: Car },
  gasolina: { name: 'Gasolina', component: Fuel },
  transporte: { name: 'Transporte', component: Bus },
  viaje: { name: 'Viaje', component: Plane },
  ocio: { name: 'Ocio', component: PartyPopper },
  juegos: { name: 'Juegos', component: Gamepad2 },
  cine: { name: 'Cine', component: Film },
  tele: { name: 'Televisión', component: Tv },
  salud: { name: 'Salud', component: HeartPulse },
  gimnasio: { name: 'Gimnasio', component: Dumbbell },
  ropa: { name: 'Ropa', component: Shirt },
  regalo: { name: 'Regalo', component: Gift },
  mascota: { name: 'Mascota', component: PawPrint },
  bebe: { name: 'Bebé', component: Baby },
  familia: { name: 'Familia', component: Users },
  estudios: { name: 'Estudios', component: GraduationCap },
  libros: { name: 'Libros', component: Book },
  trabajo: { name: 'Trabajo', component: Briefcase },
  tecnologia: { name: 'Tecnología', component: Laptop },
  movil: { name: 'Móvil', component: Smartphone },
  internet: { name: 'Internet', component: Wifi },
  luz: { name: 'Luz', component: Zap },
  agua: { name: 'Agua', component: Droplets },
  reparaciones: { name: 'Reparaciones', component: Wrench },
  seguro: { name: 'Seguro', component: ShieldCheck },
  banco: { name: 'Banco', component: Landmark },
  tarjeta: { name: 'Tarjeta', component: CreditCard },
  dinero: { name: 'Dinero', component: Banknote },
  hucha: { name: 'Hucha', component: PiggyBank },
  recibo: { name: 'Recibo', component: Receipt },
  especial: { name: 'Especial', component: Sparkles },
  [ICON_FALLBACK]: { name: 'Etiqueta', component: Tag }
};

export const ICON_LIST = Object.entries(ICONS).map(([id, { name }]) => ({ id, name }));

export const iconComponent = (id?: string): Component => (id && ICONS[id] ? ICONS[id].component : ICONS[ICON_FALLBACK].component);

const DEFAULT_BY_NAME: Record<string, string> = {
  vivienda: 'casa',
  comida: 'comida',
  transporte: 'transporte',
  ocio: 'ocio',
  salud: 'salud',
  suscripciones: 'tele',
  nómina: 'trabajo',
  'otros ingresos': 'dinero',
  deudas: 'banco',
  ahorro: 'hucha',
  traspasos: 'tarjeta',
  préstamos: 'banco',
  'espacios compartidos': 'familia'
};

// Las categorías anteriores a los iconos usan uno según su nombre.
export const iconIdFor = (category?: { name: string; icon?: string }): string =>
  category?.icon && ICONS[category.icon] ? category.icon : DEFAULT_BY_NAME[category?.name.toLowerCase() ?? ''] ?? ICON_FALLBACK;
