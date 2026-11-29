/**
 * Compound Interest Calculator
 * 
 * Calculates compound interest growth with optional regular contributions.
 * Supports multiple compounding frequencies including continuous compounding.
 * 
 * Formula (discrete, principal only): A = P(1 + r/n)^(nt)
 * Formula (continuous, principal only): A = Pe^(rt)
 * Monthly contributions are simulated month by month (see calculateCompoundInterest).
 * 
 * Where:
 * - A = Final amount
 * - P = Principal (initial investment)
 * - r = Annual interest rate (decimal)
 * - n = Compounding frequency per year
 * - t = Time in years
 * - PMT = Regular contribution amount
 * - e = Euler's number (~2.71828)
 */

/**
 * Compounding frequency options
 */
export type CompoundingFrequency = 'daily' | 'monthly' | 'quarterly' | 'semi-annually' | 'annually' | 'continuously';

/**
 * When contributions are made within each period
 */
export type ContributionTiming = 'beginning' | 'end';

/**
 * Input parameters for compound interest calculation
 */
export interface CompoundInterestInputs {
  /** Initial investment amount */
  principal: number;
  /** Annual interest rate as a percentage (e.g., 7 for 7%) */
  annualRate: number;
  /** Investment duration in years */
  years: number;
  /** Monthly contribution amount (optional, defaults to 0) */
  monthlyContribution?: number;
  /** How often interest compounds (optional, defaults to 'monthly') */
  compoundingFrequency?: CompoundingFrequency;
  /** When contributions are made - beginning or end of period (optional, defaults to 'end') */
  contributionTiming?: ContributionTiming;
}

/**
 * Year-by-year breakdown of investment growth
 */
export interface YearlyBreakdown {
  /** Year number (1, 2, 3, ...) */
  year: number;
  /** Balance at end of year */
  balance: number;
  /** Contributions made during this year */
  contributions: number;
  /** Interest earned during this year */
  interestEarned: number;
  /** Cumulative contributions including principal */
  totalContributions: number;
  /** Cumulative interest earned */
  totalInterest: number;
}

/**
 * Complete results from compound interest calculation
 */
export interface CompoundInterestResult {
  /** Final balance after all years */
  finalBalance: number;
  /** Total amount contributed (principal + all contributions) */
  totalContributions: number;
  /** Total interest earned over the period */
  totalInterest: number;
  /** Effective annual yield considering compounding */
  effectiveAnnualRate: number;
  /** Years to double the principal (Rule of 72) */
  yearsToDouble: number;
  /** Year-by-year breakdown */
  yearlyBreakdown: YearlyBreakdown[];
}

/**
 * Get the number of compounding periods per year
 * 
 * @param frequency - Compounding frequency
 * @returns Number of periods per year (Infinity for continuous)
 */
export function getPeriodsPerYear(frequency: CompoundingFrequency): number {
  switch (frequency) {
    case 'daily':
      return 365;
    case 'monthly':
      return 12;
    case 'quarterly':
      return 4;
    case 'semi-annually':
      return 2;
    case 'annually':
      return 1;
    case 'continuously':
      return Infinity;
  }
}

/**
 * Calculate the effective annual rate (APY) given nominal rate and compounding frequency
 * 
 * Formula (discrete): APY = (1 + r/n)^n - 1
 * Formula (continuous): APY = e^r - 1
 * 
 * @param annualRate - Nominal annual rate as percentage (e.g., 7 for 7%)
 * @param frequency - Compounding frequency
 * @returns Effective annual rate as percentage
 */
export function calculateEffectiveAnnualRate(
  annualRate: number,
  frequency: CompoundingFrequency
): number {
  const r = annualRate / 100;
  
  if (frequency === 'continuously') {
    return (Math.exp(r) - 1) * 100;
  }
  
  const n = getPeriodsPerYear(frequency);
  return (Math.pow(1 + r / n, n) - 1) * 100;
}

/**
 * Calculate years to double using the Rule of 72
 * 
 * The Rule of 72 is a simple approximation: Years to double ≈ 72 / interest rate
 * 
 * @param annualRate - Annual interest rate as percentage
 * @returns Approximate years to double the investment
 */
export function calculateYearsToDouble(annualRate: number): number {
  if (annualRate <= 0) return Infinity;
  return 72 / annualRate;
}

/**
 * Calculate compound interest with optional regular contributions
 * 
 * Supports multiple compounding frequencies and contribution timing options.
 * Returns detailed year-by-year breakdown for visualization.
 * 
 * @param inputs - Calculation parameters
 * @returns Complete calculation results with yearly breakdown
 * 
 * @example
 * ```typescript
 * const result = calculateCompoundInterest({
 *   principal: 10000,
 *   annualRate: 7,
 *   years: 30,
 *   monthlyContribution: 500,
 *   compoundingFrequency: 'monthly'
 * });
 * 
 * console.log(result.finalBalance); // ~$610,000
 * console.log(result.totalInterest); // ~$420,000
 * ```
 */
export function calculateCompoundInterest(
  inputs: CompoundInterestInputs
): CompoundInterestResult {
  const {
    principal,
    annualRate,
    years,
    monthlyContribution = 0,
    compoundingFrequency = 'monthly',
    contributionTiming = 'end',
  } = inputs;

  // Validate inputs
  if (![principal, annualRate, years, monthlyContribution].every(Number.isFinite)) {
    throw new Error('All inputs must be finite numbers');
  }
  if (principal < 0) throw new Error('Principal cannot be negative');
  if (annualRate < 0) throw new Error('Interest rate cannot be negative');
  if (years <= 0) throw new Error('Years must be positive');
  if (monthlyContribution < 0) throw new Error('Monthly contribution cannot be negative');

  const r = annualRate / 100; // Convert percentage to decimal
  const yearlyBreakdown: YearlyBreakdown[] = [];

  // Contributions are made monthly (as the input name says), independent of
  // the compounding frequency. The simulation steps month by month:
  // - monthly/daily/continuous compounding: the balance grows by the
  //   compounding factor for one month ((1 + r/n)^(n/12) or e^(r/12)).
  // - quarterly/semi-annual/annual compounding: interest accrues as simple
  //   interest on the balance each month and is credited (compounded) at the
  //   end of each compounding period, the way banks credit interest.
  // With no contributions both approaches give exactly P(1 + r/n)^(nt).
  // Fractional years are supported: the final partial year gets its own row.
  const n = getPeriodsPerYear(compoundingFrequency);
  const totalMonths = Math.max(1, Math.round(years * 12));
  const monthsPerPeriod = n < 12 ? 12 / n : 0;
  const monthlyGrowth =
    compoundingFrequency === 'continuously'
      ? Math.exp(r / 12)
      : n >= 12
        ? Math.pow(1 + r / n, n / 12)
        : 1;

  let runningBalance = principal;
  let pendingInterest = 0; // accrued but not yet credited (n < 12 only)
  let totalContributionsAccum = principal;
  let totalInterestAccum = 0;
  let yearlyContribution = 0;
  let yearlyInterest = 0;

  for (let month = 1; month <= totalMonths; month++) {
    if (contributionTiming === 'beginning') {
      runningBalance += monthlyContribution;
      yearlyContribution += monthlyContribution;
    }

    if (n >= 12) {
      const interest = runningBalance * (monthlyGrowth - 1);
      runningBalance += interest;
      yearlyInterest += interest;
    } else {
      pendingInterest += runningBalance * (r / 12);
    }

    if (contributionTiming === 'end') {
      runningBalance += monthlyContribution;
      yearlyContribution += monthlyContribution;
    }

    const isLastMonth = month === totalMonths;
    // Credit accrued simple interest at each compounding date (and any
    // accrued interest at the end of the horizon).
    if (n < 12 && (month % monthsPerPeriod === 0 || isLastMonth)) {
      runningBalance += pendingInterest;
      yearlyInterest += pendingInterest;
      pendingInterest = 0;
    }

    if (month % 12 === 0 || isLastMonth) {
      totalContributionsAccum += yearlyContribution;
      totalInterestAccum += yearlyInterest;
      yearlyBreakdown.push({
        year: month % 12 === 0 ? month / 12 : Math.round((month / 12) * 100) / 100,
        balance: runningBalance,
        contributions: yearlyContribution,
        interestEarned: yearlyInterest,
        totalContributions: totalContributionsAccum,
        totalInterest: totalInterestAccum,
      });
      yearlyContribution = 0;
      yearlyInterest = 0;
    }
  }

  const finalBalance = runningBalance;
  const totalContributions = principal + monthlyContribution * totalMonths;
  const totalInterest = finalBalance - totalContributions;
  const effectiveAnnualRate = calculateEffectiveAnnualRate(annualRate, compoundingFrequency);
  const yearsToDouble = calculateYearsToDouble(annualRate);

  return {
    finalBalance,
    totalContributions,
    totalInterest,
    effectiveAnnualRate,
    yearsToDouble,
    yearlyBreakdown,
  };
}

/**
 * Compare compound interest results across different scenarios
 * 
 * Useful for showing how different rates, contributions, or timeframes
 * affect investment growth.
 * 
 * @param scenarios - Array of input scenarios to compare
 * @returns Array of results, one for each scenario
 * 
 * @example
 * ```typescript
 * const results = compareCompoundInterestScenarios([
 *   { principal: 10000, annualRate: 6, years: 30, monthlyContribution: 500 },
 *   { principal: 10000, annualRate: 8, years: 30, monthlyContribution: 500 },
 *   { principal: 10000, annualRate: 10, years: 30, monthlyContribution: 500 },
 * ]);
 * ```
 */
export function compareCompoundInterestScenarios(
  scenarios: CompoundInterestInputs[]
): CompoundInterestResult[] {
  return scenarios.map(scenario => calculateCompoundInterest(scenario));
}
