/**
 * Retirement Planning Calculator
 * 
 * Calculates retirement savings projections using compound interest
 * with monthly contributions and returns.
 */

export interface RetirementScenario {
  currentAge: number;
  retirementAge: number;
  currentSavings: number;
  monthlyContribution: number;
  expectedReturn: number; // Annual return as percentage (e.g., 7 for 7%)
}

export interface YearlySnapshot {
  year: number;
  age: number;
  balance: number;
  contributions: number;
  gains: number;
}

export interface RetirementProjection {
  finalBalance: number;
  totalContributions: number;
  totalGains: number;
  yearlySnapshots: YearlySnapshot[];
}

/**
 * Calculate final retirement balance using compound interest
 * 
 * Formula: FV = PV(1 + r)^n + PMT × [((1 + r)^n - 1) / r]
 * Applied monthly: balance = balance × (1 + monthlyRate) + monthlyContribution
 * 
 * @param scenario - Retirement scenario parameters
 * @returns Final projected balance at retirement
 */
export function calculateRetirementBalance(scenario: RetirementScenario): number {
  const yearsToRetirement = scenario.retirementAge - scenario.currentAge;
  const monthlyReturn = scenario.expectedReturn / 100 / 12;
  const months = yearsToRetirement * 12;
  
  let balance = scenario.currentSavings;
  for (let i = 0; i < months; i++) {
    balance = balance * (1 + monthlyReturn) + scenario.monthlyContribution;
  }
  
  return Math.round(balance);
}

/**
 * Generate year-by-year projection with balance, contributions, and gains
 * 
 * Shows detailed breakdown of how the retirement account grows over time,
 * separating contributions from investment gains.
 * 
 * @param scenario - Retirement scenario parameters
 * @returns Detailed year-by-year snapshots
 */
export function calculateDetailedProjection(scenario: RetirementScenario): YearlySnapshot[] {
  const yearsToRetirement = scenario.retirementAge - scenario.currentAge;
  const monthlyReturn = scenario.expectedReturn / 100 / 12;
  const snapshots: YearlySnapshot[] = [];
  
  let balance = scenario.currentSavings;
  let totalContributions = scenario.currentSavings;
  
  // Initial snapshot at current age
  snapshots.push({
    year: 0,
    age: scenario.currentAge,
    balance: Math.round(balance),
    contributions: Math.round(totalContributions),
    gains: 0
  });
  
  // Yearly snapshots with 12 months of compounding
  for (let year = 1; year <= yearsToRetirement; year++) {
    // Apply 12 months of growth and contributions
    for (let month = 0; month < 12; month++) {
      balance = balance * (1 + monthlyReturn) + scenario.monthlyContribution;
    }
    totalContributions += scenario.monthlyContribution * 12;
    
    const gains = balance - totalContributions;
    
    snapshots.push({
      year,
      age: scenario.currentAge + year,
      balance: Math.round(balance),
      contributions: Math.round(totalContributions),
      gains: Math.round(gains)
    });
  }
  
  return snapshots;
}

/**
 * Calculate complete retirement projection with all details
 * 
 * @param scenario - Retirement scenario parameters
 * @returns Complete projection with final balance and yearly breakdowns
 */
export function calculateRetirementProjection(scenario: RetirementScenario): RetirementProjection {
  const snapshots = calculateDetailedProjection(scenario);
  const finalSnapshot = snapshots[snapshots.length - 1];
  
  return {
    finalBalance: finalSnapshot.balance,
    totalContributions: finalSnapshot.contributions,
    totalGains: finalSnapshot.gains,
    yearlySnapshots: snapshots
  };
}

/**
 * Calculate funding percentage toward retirement goal
 * 
 * @param projectedAmount - Projected retirement balance
 * @param retirementGoal - Target retirement savings goal
 * @returns Percentage of goal achieved (capped at 100%)
 */
export function calculateFundingPercentage(projectedAmount: number, retirementGoal: number): number {
  if (retirementGoal <= 0) return 0;
  return Math.min((projectedAmount / retirementGoal) * 100, 100);
}

/**
 * Convert an amount in today's dollars to dollars `years` from now
 *
 * @param amountToday - Amount in today's dollars
 * @param inflationRate - Annual inflation percentage (e.g., 3 for 3%)
 * @param years - Number of years ahead
 */
export function inflateToFutureDollars(amountToday: number, inflationRate: number, years: number): number {
  return amountToday * Math.pow(1 + inflationRate / 100, years);
}

/**
 * Convert an amount in dollars `years` from now to today's dollars
 *
 * @param futureAmount - Nominal amount in the future
 * @param inflationRate - Annual inflation percentage (e.g., 3 for 3%)
 * @param years - Number of years ahead
 */
export function deflateToTodaysDollars(futureAmount: number, inflationRate: number, years: number): number {
  return futureAmount / Math.pow(1 + inflationRate / 100, years);
}

export interface RetirementGoalAnalysis {
  /** Goal grown with inflation to the retirement year (nominal dollars) */
  goalAtRetirement: number;
  /** Projected final balance in today's dollars */
  realFinalBalance: number;
  /** Final balance as a percentage of the inflated goal (capped at 100%) */
  fundingPercentage: number;
  /** Real final balance minus the goal, in today's dollars (negative = shortfall) */
  surplusToday: number;
  /** Annual income at the safe withdrawal rate, in today's dollars */
  safeAnnualIncomeToday: number;
  /** Monthly income at the safe withdrawal rate, in today's dollars */
  safeMonthlyIncomeToday: number;
  /** Inflated (nominal) goal for each projection year; index = snapshot year */
  goalByYear: number[];
  /** Balance as a percentage of that year's inflated goal (uncapped); index = snapshot year */
  percentOfGoalByYear: number[];
  /** Whether each year's balance meets that year's inflated goal; index = snapshot year */
  goalMetByYear: boolean[];
  /** First projection year whose balance meets that year's inflated goal, or null */
  goalReachedYear: number | null;
}

/**
 * Compare a projection with a retirement goal entered in today's dollars
 *
 * Projected balances are nominal (contributions are fixed dollar amounts), so the
 * goal is grown with inflation to each year before comparing, and the final
 * balance is deflated to today's dollars for the real value and income figures.
 *
 * @param projection - Result of calculateRetirementProjection
 * @param retirementGoal - Savings goal in today's dollars
 * @param inflationRate - Annual inflation percentage (e.g., 3 for 3%)
 * @param safeWithdrawalRate - Withdrawal rate percentage for income (default 4)
 */
export function analyzeRetirementGoal(
  projection: RetirementProjection,
  retirementGoal: number,
  inflationRate: number,
  safeWithdrawalRate: number = 4
): RetirementGoalAnalysis {
  const snapshots = projection.yearlySnapshots;
  const yearsToRetirement = snapshots.length > 0 ? snapshots[snapshots.length - 1].year : 0;

  const goalByYear = snapshots.map(s => inflateToFutureDollars(retirementGoal, inflationRate, s.year));
  const percentOfGoalByYear = snapshots.map((s, i) =>
    goalByYear[i] > 0 ? (s.balance / goalByYear[i]) * 100 : 0
  );
  const goalMetByYear = snapshots.map((s, i) => s.balance >= goalByYear[i]);
  const reachedIndex = goalMetByYear.indexOf(true);

  const goalAtRetirement = inflateToFutureDollars(retirementGoal, inflationRate, yearsToRetirement);
  const realFinalBalance = deflateToTodaysDollars(projection.finalBalance, inflationRate, yearsToRetirement);
  const safeAnnualIncomeToday = realFinalBalance * (safeWithdrawalRate / 100);

  return {
    goalAtRetirement,
    realFinalBalance,
    fundingPercentage: calculateFundingPercentage(projection.finalBalance, goalAtRetirement),
    surplusToday: realFinalBalance - retirementGoal,
    safeAnnualIncomeToday,
    safeMonthlyIncomeToday: safeAnnualIncomeToday / 12,
    goalByYear,
    percentOfGoalByYear,
    goalMetByYear,
    goalReachedYear: reachedIndex >= 0 ? snapshots[reachedIndex].year : null,
  };
}
