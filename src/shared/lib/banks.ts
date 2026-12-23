export const OTHER_LENDER = 'otro';

export const BANKS = [
  'Santander', 'BBVA', 'CaixaBank', 'Banco Sabadell', 'Bankinter', 'Unicaja', 'Abanca', 'Ibercaja', 'Kutxabank',
  'Cajasiete', 'Caja Rural', 'ING', 'Openbank', 'EVO Banco', 'Cetelem', 'Cofidis', 'Santander Consumer'
];

export const LENDER_OPTIONS = [...BANKS.map(bank => ({ value: bank, label: bank })), { value: OTHER_LENDER, label: 'Otro (escribirlo)' }];
