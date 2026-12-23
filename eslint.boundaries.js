// Límites entre capas: app puede importar de todo; las funciones solo de shared y de otras funciones por su index.ts;
// shared no importa de las funciones ni de app. Sin dependencias nuevas: solo no-restricted-imports.

// De abajo (la más básica) a arriba. Una función solo puede importar de las que tiene debajo y de sus pares aceptados.
// Es un orden topológico de las dependencias actuales: si una dependencia legítima nueva va hacia arriba, hay que
// revisar el orden a conciencia, no saltarse la regla.
export const ORDER = [
  'categories', 'accounts', 'transactions', 'budgets', 'goals', 'debts', 'recurring',
  'spaces', 'auth', 'dashboard', 'import', 'settings', 'stats'
];

// Deuda a reducir, no una norma: importaciones cruzadas en los dos sentidos que ya existían al migrar.
// Cualquier par nuevo no está aquí y hace fallar el lint.
export const ACCEPTED_PAIRS = [
  ['transactions', 'spaces'],
  ['transactions', 'accounts'],
  ['transactions', 'debts'],
  ['transactions', 'categories'],
  ['transactions', 'import'],
  ['accounts', 'debts'],
  ['accounts', 'recurring'],
  ['budgets', 'categories'],
  ['categories', 'recurring'],
  ['categories', 'import']
];

const partners = feature => ACCEPTED_PAIRS.filter(pair => pair.includes(feature)).map(pair => pair.find(name => name !== feature));

const DEEP = { group: ['@/features/*/**'], message: 'Entre funciones se importa solo por su index.ts.' };
const NO_APP = { group: ['@/app', '@/app/**', '../**/app', '../**/app/**'], message: 'Las funciones y shared no importan de app.' };
const NO_RELATIVE_FEATURES = { group: ['../**/features', '../**/features/**'], message: 'Entre funciones se importa por el alias @/features/<función>.' };

// Una ruta relativa que sube hasta otra función no lleva «features» en el texto: se prohíbe por nombre de carpeta.
const noRelativeInto = names => ({
  group: names.flatMap(name => [`../**/${name}`, `../**/${name}/**`]),
  message: 'Entre capas y funciones se importa con el alias @/ (y por el index.ts de la función).'
});

const restrict = patterns => ({ 'no-restricted-imports': ['error', { patterns }] });

export default [
  {
    files: ['src/shared/**/*.{ts,vue}'],
    rules: restrict([
      { group: ['@/features', '@/features/**'], message: 'shared no importa de las funciones.' },
      NO_APP,
      NO_RELATIVE_FEATURES
    ])
  },
  {
    files: ['src/app/**/*.{ts,vue}'],
    rules: restrict([DEEP, NO_RELATIVE_FEATURES])
  },
  ...ORDER.map((feature, index) => {
    const allowed = new Set([...ORDER.slice(0, index), ...partners(feature)]);
    const forbidden = ORDER.filter(other => other !== feature && !allowed.has(other));
    return {
      files: [`src/features/${feature}/**/*.{ts,vue}`],
      rules: restrict([
        DEEP,
        NO_APP,
        NO_RELATIVE_FEATURES,
        noRelativeInto([...ORDER.filter(other => other !== feature), 'shared', 'app']),
        ...forbidden.map(other => ({
          group: [`@/features/${other}`],
          message: `${feature} no puede importar de ${other}: crearía un ciclo que no está en ACCEPTED_PAIRS (eslint.boundaries.js).`
        }))
      ])
    };
  })
];
