export function cssVar(name: string): string {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
}

export function categoryColor(index: number): string {
  return cssVar(`--cat-${index % 8}`);
}
