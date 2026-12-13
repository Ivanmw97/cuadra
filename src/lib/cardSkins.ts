export interface CardSkin {
  id: string;
  name: string;
  text: string;
  background: string;
  shine: boolean;
}

const svg = (markup: string) => `url("data:image/svg+xml,${encodeURIComponent(markup)}")`;
const open = "<svg xmlns='http://www.w3.org/2000/svg'";

const topo = svg(
  `${open} viewBox='0 0 400 250' preserveAspectRatio='xMidYMid slice' fill='none'>${Array.from({ length: 9 }, (_, i) => {
    const y = i * 28;
    return `<path d='M-10 ${20 + y} C60 ${-10 + y} 120 ${60 + y} 200 ${25 + y} S340 ${-5 + y} 410 ${30 + y}' stroke='${i % 3 === 0 ? '#059669' : '#1F2937'}' stroke-opacity='${i % 3 === 0 ? 0.55 : 0.9}'/>`;
  }).join('')}</svg>`
);
const grain = svg(`${open} width='160' height='160'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='.8' numOctaves='2'/></filter><rect width='100%' height='100%' filter='url(#n)' opacity='.07'/></svg>`);
const rhombus = svg(`${open} width='22' height='22' fill='none'><path d='M11 0 22 11 11 22 0 11Z' stroke='#1E2426'/></svg>`);
const rings = svg(`${open} viewBox='0 0 400 250' preserveAspectRatio='xMidYMid slice' fill='none'>${Array.from({ length: 8 }, (_, i) => `<circle cx='360' cy='230' r='${40 + i * 40}' stroke='#334155' stroke-opacity='.6'/>`).join('')}</svg>`);

export const CARD_SKINS: CardSkin[] = [
  { id: 'esmeralda', name: 'Esmeralda nocturna', text: '#F8FAFC', shine: true, background: 'radial-gradient(120% 90% at 85% 10%, rgba(16,185,129,.55), transparent 55%), linear-gradient(135deg, #0B0F0E, #064E3B)' },
  { id: 'obsidiana', name: 'Cota de obsidiana', text: '#E2E8F0', shine: false, background: `${topo} center / cover, #090C0B` },
  { id: 'jade', name: 'Cristal de jade', text: '#FFFFFF', shine: true, background: `${grain}, radial-gradient(80% 60% at 20% 20%, rgba(52,211,153,.55), transparent 60%), radial-gradient(70% 70% at 90% 90%, rgba(15,23,42,.9), transparent), linear-gradient(135deg, #064E3B, #0F172A)` },
  { id: 'lingote', name: 'Lingote satinado', text: '#1C1917', shine: true, background: 'repeating-linear-gradient(0deg, rgba(255,255,255,.06) 0 1px, rgba(0,0,0,.05) 1px 2px), linear-gradient(135deg, #D4AF37, #F3D77A 38%, #78350F)' },
  { id: 'carbono', name: 'Malla carbono', text: '#F1F5F9', shine: false, background: `linear-gradient(#10B981, #10B981) left 0 bottom 24% / 100% 1px no-repeat, ${rhombus} 0 0 / 22px 22px, #121516` },
  { id: 'abisales', name: 'Ondas abisales', text: '#F8FAFC', shine: true, background: `${rings} center / cover, linear-gradient(135deg, #0A1128, #1E293B)` },
  { id: 'alabastro', name: 'Alabastro puro', text: '#0F172A', shine: false, background: 'repeating-linear-gradient(45deg, rgba(203,213,225,.5) 0 1px, transparent 1px 7px), linear-gradient(135deg, #F8FAFC, #ECFDF5)' },
  { id: 'borgona', name: 'Aura borgoña', text: '#FDF2F8', shine: true, background: 'radial-gradient(70% 80% at 80% 20%, rgba(190,24,93,.6), transparent 60%), linear-gradient(135deg, #2A0A18, #14090E)' }
];

export const DEFAULT_SKIN = CARD_SKINS[0].id;

// Diseño estable para algo que aún no eligió uno, según su id.
export const skinByKey = (key: string) => CARD_SKINS[[...key].reduce((sum, char) => sum + char.charCodeAt(0), 0) % CARD_SKINS.length].id;

export const skinOf = (id?: string) => CARD_SKINS.find(s => s.id === id) ?? CARD_SKINS[0];
