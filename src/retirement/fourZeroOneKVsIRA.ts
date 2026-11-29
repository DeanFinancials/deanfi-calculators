/**
 * 401(k) vs IRA Calculator
 * 
 * Compares tax-advantaged retirement accounts including employer match benefits.
 *
 * Like-for-like comparison: every account costs the same take-home pay.
 * `monthlyContribution` is the pre-tax (Traditional) contribution. A Roth
 * contribution is made with after-tax dollars, so the same take-home pay buys
 * a Roth contribution of monthlyContribution × (1 − currentTaxRate).
 * With equal costs, Traditional ends with V × (1 − retirementTaxRate) and Roth
 * with V × (1 − currentTaxRate), so the lower of the two tax rates wins.
 * Employer match is always pre-tax money, taxed at withdrawal. It is based on
 * the elected contribution (monthlyContribution) for every 401(k) type, since a
 * saver elects one deferral percentage to capture the match either way.
 */

export interface AccountInputs {
  monthlyContribution: number; // Pre-tax (Traditional) monthly contribution; Roth gets the equal take-home-cost amount
  employerMatchPercentage: number; // e.g., 50 for 50% match
  employerMatchCap: number; // Cap as percentage of salary, e.g., 6 for 6% of salary
  annualSalary: number;
  years: number;
  expectedReturn: number; // Annual return percentage
  currentTaxRate: number; // Current tax bracket percentage
  retirementTaxRate: number; // Expected tax rate in retirement
  age?: number; // Optional current age; selects the catch-up deferral limit used for the match
}

/** 2026 401(k) elective deferral limits (IRS Notice 2025-67) */
export const DEFERRAL_LIMITS_2026 = {
  base: 24500,
  catchUp50: 8000, // Ages 50+
  superCatchUp60to63: 11250, // Ages 60-63 (instead of the age-50 catch-up)
};

/** 2026 401(a)(17) compensation limit: salary above this is ignored for the match */
export const COMPENSATION_LIMIT_2026 = 360000;

/**
 * Annual 401(k) elective deferral limit for an age (base limit if age unknown)
 */
export function getDeferralLimit(age?: number): number {
  const { base, catchUp50, superCatchUp60to63 } = DEFERRAL_LIMITS_2026;
  if (age === undefined) return base;
  if (age >= 60 && age <= 63) return base + superCatchUp60to63;
  if (age >= 50) return base + catchUp50;
  return base;
}

export interface AccountComparison {
  accountType: 'Traditional 401k' | 'Roth 401k' | 'Traditional IRA' | 'Roth IRA';
  currentTaxSavings: number;
  retirementValue: number;
  afterTaxValue: number;
  employerMatch: number;
  totalContributions: number;
}

/**
 * Calculate future value with compound interest and monthly contributions
 * 
 * @param monthlyContribution - Monthly contribution amount
 * @param monthlyReturn - Monthly return rate (annual / 12)
 * @param months - Number of months
 * @returns Future value
 */
function calculateFutureValue(
  monthlyContribution: number,
  monthlyReturn: number,
  months: number
): number {
  if (monthlyReturn === 0) {
    return monthlyContribution * months;
  }
  
  // Future value of annuity formula: PMT × [((1 + r)^n - 1) / r]
  return monthlyContribution * (((1 + monthlyReturn) ** months - 1) / monthlyReturn);
}

type EmployerMatchInputs = Pick<
  AccountInputs,
  'annualSalary' | 'employerMatchCap' | 'employerMatchPercentage' | 'age'
>;

/**
 * Monthly employer match for an elected monthly contribution
 *
 * Pay above the 401(a)(17) limit and deferrals above the 402(g) limit
 * (including catch-up) cannot be matched.
 */
function getMonthlyEmployerMatch(
  inputs: EmployerMatchInputs,
  electedMonthlyContribution: number
): number {
  const monthlySalary = Math.min(inputs.annualSalary, COMPENSATION_LIMIT_2026) / 12;
  const monthlyDeferral = Math.min(electedMonthlyContribution, getDeferralLimit(inputs.age) / 12);
  if (monthlySalary <= 0 || monthlyDeferral <= 0) {
    return 0;
  }
  return monthlySalary *
    (Math.min(inputs.employerMatchCap, monthlyDeferral / monthlySalary * 100) / 100) *
    (inputs.employerMatchPercentage / 100);
}

/**
 * Most the employer will match in a year, if the employee contributes enough
 * (capped by the match formula, the 401(a)(17) pay limit and the deferral limit)
 *
 * @param inputs - Salary, match rate, match cap and optional age
 * @returns Maximum annual employer match
 */
export function getMaxAnnualEmployerMatch(inputs: EmployerMatchInputs): number {
  return getMonthlyEmployerMatch(inputs, Infinity) * 12;
}

/**
 * Calculate employer match amount
 *
 * @param inputs - Account inputs
 * @returns Future value of the employer match over the period
 */
function calculateEmployerMatch(inputs: AccountInputs, electedMonthlyContribution: number): number {
  const monthlyMatch = getMonthlyEmployerMatch(inputs, electedMonthlyContribution);
  const monthlyReturn = inputs.expectedReturn / 100 / 12;
  const months = inputs.years * 12;

  return calculateFutureValue(monthlyMatch, monthlyReturn, months);
}

/**
 * Calculate 401(k) or IRA account projection
 * 
 * @param inputs - Account parameters
 * @param accountType - Type of account
 * @returns Account comparison results
 */
export function calculateAccount(
  inputs: AccountInputs,
  accountType: 'Traditional 401k' | 'Roth 401k' | 'Traditional IRA' | 'Roth IRA'
): AccountComparison {
  const monthlyReturn = inputs.expectedReturn / 100 / 12;
  const months = inputs.years * 12;
  
  const isTraditional = accountType.includes('Traditional');
  const isRoth = accountType.includes('Roth');

  // Same take-home cost: a Roth contribution is the after-tax equivalent
  const monthlyDeferral = isRoth
    ? inputs.monthlyContribution * (1 - inputs.currentTaxRate / 100)
    : inputs.monthlyContribution;

  // Calculate employee contributions future value
  const employeeContributionValue = calculateFutureValue(
    monthlyDeferral,
    monthlyReturn,
    months
  );
  
  // Calculate employer match (only for 401k)
  const is401k = accountType.includes('401k');
  const employerMatchValue = is401k
    ? calculateEmployerMatch(inputs, inputs.monthlyContribution)
    : 0;
  
  const retirementValue = employeeContributionValue + employerMatchValue;
  const totalContributions = monthlyDeferral * months;
  
  // Calculate tax implications
  let currentTaxSavings = 0;
  let afterTaxValue = retirementValue;
  const retirementTaxFactor = 1 - inputs.retirementTaxRate / 100;
  
  if (isTraditional) {
    // Traditional: Tax deduction now, taxes in retirement
    currentTaxSavings = totalContributions * (inputs.currentTaxRate / 100);
    afterTaxValue = retirementValue * retirementTaxFactor;
  } else if (isRoth) {
    // Roth: No deduction now, tax-free in retirement. Employer match is
    // pre-tax money and is taxed when withdrawn.
    currentTaxSavings = 0;
    afterTaxValue = employeeContributionValue + employerMatchValue * retirementTaxFactor;
  }
  
  return {
    accountType,
    currentTaxSavings: Math.round(currentTaxSavings),
    retirementValue: Math.round(retirementValue),
    afterTaxValue: Math.round(afterTaxValue),
    employerMatch: Math.round(employerMatchValue),
    totalContributions: Math.round(totalContributions)
  };
}

/**
 * Compare all account types side by side
 * 
 * @param inputs - Account parameters
 * @returns Comparison of all four account types
 */
export function compareAllAccounts(inputs: AccountInputs): AccountComparison[] {
  return [
    calculateAccount(inputs, 'Traditional 401k'),
    calculateAccount(inputs, 'Roth 401k'),
    calculateAccount(inputs, 'Traditional IRA'),
    calculateAccount(inputs, 'Roth IRA')
  ];
}
