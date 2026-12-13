export interface Budget {
  id?: string;
  category: string;
  budget_limit: number;
  month?: string;
}

export interface BudgetWithSpent extends Budget {
  spent: number;
}
