// Colores aproximados de cada banco para teñir la tarjeta de la cuenta; sin logotipos.
const BANK_THEMES: Record<string, [string, string]> = {
  Santander: ['#ec0000', '#a80000'],
  BBVA: ['#1464a5', '#072146'],
  CaixaBank: ['#007eae', '#004a6b'],
  'Banco Sabadell': ['#0099da', '#00598a'],
  Bankinter: ['#ff6900', '#b84a00'],
  Unicaja: ['#00843d', '#00502a'],
  Abanca: ['#d6004c', '#7c1b4f'],
  Ibercaja: ['#0058a3', '#002f5c'],
  Kutxabank: ['#00a3a1', '#005f63'],
  Cajasiete: ['#009ee0', '#005a85'],
  'Caja Rural': ['#00843d', '#005a2a'],
  ING: ['#ff6200', '#b34500'],
  Openbank: ['#e4002b', '#8f001b'],
  'EVO Banco': ['#00b2a9', '#006d68'],
  Cetelem: ['#00a859', '#00683a'],
  Cofidis: ['#e30613', '#8f030c'],
  'Santander Consumer': ['#ec0000', '#a80000']
};

export function bankGradient(bank: string | undefined, color: number) {
  const theme = bank ? BANK_THEMES[bank] : undefined;
  if (theme) return `linear-gradient(135deg, ${theme[0]}, ${theme[1]})`;
  const base = `var(--cat-${color % 8})`;
  return `linear-gradient(135deg, ${base}, color-mix(in srgb, ${base} 45%, #0b1410))`;
}
