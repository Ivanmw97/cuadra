import { open, svg, type CardSkin } from './cardSkins';

export type ArtSet = 'card' | 'loan' | 'goal' | 'space';

const chevrons = svg(`${open} width='20' height='12' fill='none'><path d='M0 11 10 1 20 11' stroke='#fff' stroke-opacity='.1'/></svg>`);
const mountains = svg(
  `${open} viewBox='0 0 400 120' preserveAspectRatio='none'><path d='M0 120V70L70 20 130 75 200 10 280 80 340 35 400 85V120Z' fill='#0369A1' fill-opacity='.55'/><path d='M0 120V95L60 60 120 100 190 55 260 105 330 70 400 100V120Z' fill='#0C4A6E'/></svg>`
);
const waves = svg(
  `${open} viewBox='0 0 400 120' preserveAspectRatio='none'><path d='M0 60C50 30 100 90 150 60S250 30 300 60 360 80 400 55V120H0Z' fill='#fff' fill-opacity='.14'/><path d='M0 90C60 65 110 115 170 90S270 65 330 90 380 100 400 85V120H0Z' fill='#fff' fill-opacity='.14'/></svg>`
);
const confetti = svg(
  `${open} width='70' height='70'><circle cx='10' cy='12' r='4' fill='#F97316'/><circle cx='46' cy='20' r='3' fill='#0EA5E9'/><rect x='28' y='44' width='8' height='8' rx='2' fill='#EC4899'/><circle cx='60' cy='56' r='4' fill='#22C55E'/><rect x='6' y='52' width='6' height='6' rx='1' fill='#A855F7' transform='rotate(25 9 55)'/></svg>`
);
const dunes = svg(
  `${open} viewBox='0 0 400 120' preserveAspectRatio='none'><path d='M0 120V80C80 40 140 100 220 70S350 40 400 75V120Z' fill='#EA580C' fill-opacity='.35'/><path d='M0 120V100C90 75 150 115 240 95S360 80 400 100V120Z' fill='#C2410C' fill-opacity='.5'/></svg>`
);
const mosaic = svg(`${open} width='44' height='44'><rect x='3' y='3' width='17' height='17' rx='4' fill='#fff' fill-opacity='.1'/><rect x='24' y='24' width='17' height='17' rx='4' fill='#fff' fill-opacity='.1'/><rect x='24' y='3' width='17' height='17' rx='4' fill='#fff' fill-opacity='.04'/></svg>`);
const stars = svg(
  `${open} width='160' height='110'><circle cx='14' cy='20' r='1.2' fill='#fff'/><circle cx='70' cy='12' r='1' fill='#fff' fill-opacity='.7'/><circle cx='118' cy='34' r='1.6' fill='#fff'/><circle cx='40' cy='70' r='1' fill='#fff' fill-opacity='.6'/><circle cx='96' cy='88' r='1.3' fill='#fff' fill-opacity='.9'/><circle cx='146' cy='80' r='1' fill='#fff' fill-opacity='.7'/></svg>`
);

// Banners alargados para préstamos y otras deudas.
export const LOAN_BANNERS: CardSkin[] = [
  { id: 'planos', name: 'Planos', text: '#EFF6FF', shine: false, background: 'linear-gradient(rgba(125,170,255,.18) 1px, transparent 1px) 0 0 / 24px 24px, linear-gradient(90deg, rgba(125,170,255,.18) 1px, transparent 1px) 0 0 / 24px 24px, linear-gradient(120deg, #0B1B3A, #16356B)' },
  { id: 'asfalto', name: 'Asfalto', text: '#F9FAFB', shine: false, background: 'linear-gradient(115deg, #111827 0 72%, #FACC15 72% 76%, #111827 76% 82%, #FACC15 82% 84%, #111827 84%)' },
  { id: 'horizonte', name: 'Horizonte', text: '#FFFFFF', shine: false, background: 'linear-gradient(180deg, #312E81 0%, #9D174D 55%, #F97316 100%)' },
  { id: 'cobalto', name: 'Cobalto', text: '#FFFFFF', shine: false, background: 'radial-gradient(circle at 100% 0, rgba(255,255,255,.18) 0 22%, transparent 22.5%), radial-gradient(circle at 100% 0, rgba(255,255,255,.1) 0 38%, transparent 38.5%), linear-gradient(135deg, #1D4ED8, #1E3A8A)' },
  { id: 'arena', name: 'Arena', text: '#3B2A12', shine: false, background: 'radial-gradient(rgba(120,90,40,.25) 1.2px, transparent 1.4px) 0 0 / 14px 14px, linear-gradient(135deg, #F5E9D0, #E7D3A8)' },
  { id: 'grafito', name: 'Grafito', text: '#E5E7EB', shine: false, background: 'repeating-linear-gradient(135deg, rgba(255,255,255,.05) 0 2px, transparent 2px 10px), linear-gradient(135deg, #262B33, #14171C)' },
  { id: 'coral', name: 'Coral', text: '#FFFFFF', shine: false, background: 'radial-gradient(60% 120% at 100% 100%, rgba(255,255,255,.28), transparent 60%), linear-gradient(120deg, #F43F5E, #C026D3)' },
  { id: 'bosque', name: 'Bosque', text: '#F0FDF4', shine: false, background: `${chevrons} 0 0 / 20px 12px, #14532D` }
];

// Portadas de metas de ahorro: paisajes y colores luminosos.
export const GOAL_COVERS: CardSkin[] = [
  { id: 'amanecer', name: 'Amanecer', text: '#FFFFFF', shine: false, background: 'radial-gradient(circle at 50% 115%, #FDE68A 0 16%, #FB923C 16.5% 28%, transparent 29%), linear-gradient(180deg, #1E1B4B, #BE185D 72%)' },
  { id: 'montanas', name: 'Montañas', text: '#0C4A6E', shine: false, background: `${mountains} bottom / 100% 55% no-repeat, linear-gradient(180deg, #BAE6FD, #E0F2FE)` },
  { id: 'oceano', name: 'Océano', text: '#F0F9FF', shine: false, background: `${waves} bottom / 100% 60% no-repeat, linear-gradient(180deg, #0EA5E9, #0C4A6E)` },
  { id: 'confeti', name: 'Confeti', text: '#431407', shine: false, background: `${confetti} 0 0 / 70px 70px, #FFF7ED` },
  { id: 'aurora', name: 'Aurora', text: '#FFFFFF', shine: false, background: 'radial-gradient(60% 80% at 20% 30%, rgba(52,211,153,.7), transparent 60%), radial-gradient(50% 70% at 80% 20%, rgba(167,139,250,.7), transparent 60%), #0B1020' },
  { id: 'menta', name: 'Menta', text: '#064E3B', shine: false, background: 'linear-gradient(135deg, #A7F3D0, #5EEAD4 50%, #67E8F9)' },
  { id: 'lavanda', name: 'Lavanda', text: '#3B0764', shine: false, background: 'radial-gradient(70% 90% at 90% 90%, rgba(244,114,182,.5), transparent 60%), linear-gradient(135deg, #DDD6FE, #C4B5FD)' },
  { id: 'desierto', name: 'Desierto', text: '#7C2D12', shine: false, background: `${dunes} bottom / 100% 60% no-repeat, linear-gradient(180deg, #FED7AA, #FDBA74)` }
];

// Portadas de espacios compartidos: texturas de grupo.
export const SPACE_COVERS: CardSkin[] = [
  { id: 'mosaico', name: 'Mosaico', text: '#F0FDFA', shine: false, background: `${mosaic} 0 0 / 44px 44px, linear-gradient(135deg, #115E59, #134E4A)` },
  { id: 'tablero', name: 'Tablero', text: '#F8FAFC', shine: false, background: 'conic-gradient(#0F172A 25%, #1E293B 0 50%, #0F172A 0 75%, #1E293B 0) 0 0 / 36px 36px' },
  { id: 'burbujas', name: 'Burbujas', text: '#FFFFFF', shine: false, background: 'radial-gradient(circle at 20% 30%, rgba(255,255,255,.25) 0 14px, transparent 15px), radial-gradient(circle at 75% 65%, rgba(255,255,255,.18) 0 26px, transparent 27px), radial-gradient(circle at 90% 15%, rgba(255,255,255,.2) 0 10px, transparent 11px), linear-gradient(135deg, #0891B2, #4F46E5)' },
  { id: 'rayas', name: 'Rayas', text: '#451A03', shine: false, background: 'repeating-linear-gradient(90deg, #FDE68A 0 18px, #FCD34D 18px 36px)' },
  { id: 'prisma', name: 'Prisma', text: '#FFFFFF', shine: false, background: 'conic-gradient(from 210deg at 70% 120%, #EC4899, #8B5CF6, #3B82F6, #EC4899)' },
  { id: 'noche', name: 'Noche', text: '#E0E7FF', shine: false, background: `${stars} 0 0 / 160px 110px, linear-gradient(180deg, #0B1026, #1E1B4B)` },
  { id: 'ladrillo', name: 'Ladrillo', text: '#FFF7ED', shine: false, background: 'linear-gradient(rgba(0,0,0,.2) 2px, transparent 2px) 0 0 / 48px 20px, linear-gradient(90deg, rgba(0,0,0,.2) 2px, transparent 2px) 0 0 / 48px 20px, #C2410C' },
  { id: 'selva', name: 'Selva', text: '#F0FDF4', shine: false, background: 'radial-gradient(circle at 0 100%, #16A34A 0 30%, transparent 31%), radial-gradient(circle at 100% 0, #15803D 0 30%, transparent 31%), #052E16' }
];
