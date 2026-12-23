export type AccountKind = 'checking' | 'cash' | 'savings' | 'other';

export interface Account {
  id: string;
  name: string;
  kind: AccountKind;
  // Saldo con el que empieza la cuenta; el saldo actual es este más todos sus movimientos.
  initialCents: number;
  color: number;
  icon?: string;
  bank?: string;
  // La cuenta donde caen los movimientos que no indican otra (los anteriores a que existieran las cuentas).
  main?: boolean;
  // Falso hasta que el usuario indica cuánto dinero tiene en la cuenta.
  initialSet?: boolean;
  archived?: boolean;
}
