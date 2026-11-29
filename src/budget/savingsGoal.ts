/**
 * Savings Goal Calculator
 * 
 * Calculates how much to save monthly/annually to reach a financial goal.
 * The inverse of compound interest - given a target amount, calculates required savings.
 * 
 * Core Formula (solving for PMT in future value of annuity):
 * PMT = (FV - PV × (1 + r/n)^(nt)) × (r/n) / ((1 + r/n)^(nt) - 1)
 * 
 * Where:
 * - FV = Future Value (goal amount)
 * - PV = Present Value (current savings)
 * - r = Annual interest rate (decimal)
 * - n = Compounding frequency per year
 * - t = Time in years
 * - PMT = Required payment per period
 */

import { CompoundingFrequency, getPeriodsPerYear, calculateEffectiveAnnualRate } from '../investment/compoundInterest.js';

/**
 * Types of savings goals
 */
export type SavingsGoalType = 
  | 'emergency-fund'
  | 'home-down-payment'
  | 'car'
  | 'vacation'
  | 'education'
  | 'wedding'
  | 'retirement'
  | 'custom';

/**
 * Contribution frequency options
 */
export type ContributionFrequency = 'weekly' | 'bi-weekly' | 'monthly' | 'quarterly' | 'annually';

/**
 * Input parameters for savings goal calculation
 */
export interface SavingsGoalInputs {
  /** Target amount to save */
  goalAmount: number;
  /** Current savings toward this goal (optional, defaults to 0) */
  currentSavings?: number;
  /**
   * Number of years to reach the goal. The timeline is rounded to the nearest
   * whole contribution period (e.g. 2.5 years of monthly contributions = 30
   * periods; 2.4 years of annual contributions = 2 periods).
   */
  yearsToGoal: number;
  /** Expected annual return rate as percentage (e.g., 5 for 5%) */
  expectedReturnRate: number;
  /** How often interest compounds (optional, defaults to 'monthly') */
  compoundingFrequency?: CompoundingFrequency;
  /** How often contributions are made (optional, defaults to 'monthly') */
  contributionFrequency?: ContributionFrequency;
  /** Type of savings goal for context (optional) */
  goalType?: SavingsGoalType;
  /** Name/description of the goal (optional) */
  goalName?: string;
}

/**
 * Year-by-year progress toward goal
 */
export interface YearlyProgress {
  /** Year number (1, 2, 3, ...) */
  year: number;
  /** Balance at end of year */
  balance: number;
  /** Contributions made during this year */
  contributions: number;
  /** Interest/returns earned during this year */
  returns: number;
  /** Cumulative contributions (including initial savings) */
  totalContributions: number;
  /** Cumulative returns earned */
  totalReturns: number;
  /** Percentage of goal reached */
  percentComplete: number;
  /** On track, ahead, or behind schedule */
  status: 'on-track' | 'ahead' | 'behind';
}

/**
 * Milestone tracking for goal progress
 */
export interface GoalMilestone {
  /** Percentage milestone (25%, 50%, 75%, 100%) */
  percentage: number;
  /** Amount at this milestone */
  amount: number;
  /** Year when milestone is reached */
  yearReached: number;
  /** Month within the year (1-12) */
  monthReached: number;
}

/**
 * Sensitivity analysis for different scenarios
 */
export interface SavingsScenario {
  /** Scenario label */
  label: string;
  /** Monthly contribution for this scenario */
  monthlyContribution: number;
  /** Annual contribution */
  annualContribution: number;
  /** Final balance */
  finalBalance: number;
  /** Whether goal is met */
  goalMet: boolean;
  /** Surplus or shortfall from goal */
  difference: number;
}

/**
 * Complete results from savings goal calculation
 */
export interface SavingsGoalResult {
  /** Required contribution per period (based on contributionFrequency) */
  requiredContribution: number;
  /** Monthly equivalent contribution */
  monthlyContribution: number;
  /** Annual contribution */
  annualContribution: number;
  /** Total amount you will contribute */
  totalContributions: number;
  /** Total returns/interest earned */
  totalReturns: number;
  /** Projected final balance */
  projectedBalance: number;
  /** Effective annual yield */
  effectiveAnnualRate: number;
  /** Percentage of final amount from contributions vs returns */
  contributionPercentage: number;
  /** Percentage of final amount from returns */
  returnPercentage: number;
  /** Year-by-year progress */
  yearlyProgress: YearlyProgress[];
  /** Key milestones in the journey */
  milestones: GoalMilestone[];
  /** Different savings scenarios for comparison */
  scenarios: SavingsScenario[];
  /** Is the goal achievable with reasonable returns? */
  isAchievable: boolean;
  /** Warning message if goal may be difficult to achieve */
  warning?: string;
}

/**
 * Get the number of contribution periods per year
 * 
 * @param frequency - Contribution frequency
 * @returns Number of contributions per year
 */
export function getContributionPeriodsPerYear(frequency: ContributionFrequency): number {
  switch (frequency) {
    case 'weekly':
      return 52;
    case 'bi-weekly':
      return 26;
    case 'monthly':
      return 12;
    case 'quarterly':
      return 4;
    case 'annually':
      return 1;
  }
}

/**
 * Calculate required savings to reach a financial goal
 * 
 * This is the inverse of compound interest calculation - given a target
 * amount and timeframe, it determines how much needs to be saved regularly.
 * 
 * @param inputs - Calculation parameters
 * @returns Complete calculation results with progress tracking
 * 
 * @example
 * ```typescript
 * const result = calculateSavingsGoal({
 *   goalAmount: 50000,
 *   currentSavings: 5000,
 *   yearsToGoal: 5,
 *   expectedReturnRate: 6,
 *   goalType: 'home-down-payment'
 * });
 * 
 * console.log(result.monthlyContribution); // ~$620
 * console.log(result.totalReturns); // ~$7,800
 * ```
 */
export function calculateSavingsGoal(inputs: SavingsGoalInputs): SavingsGoalResult {
  const {
    goalAmount,
    currentSavings = 0,
    yearsToGoal,
    expectedReturnRate,
    compoundingFrequency = 'monthly',
    contributionFrequency = 'monthly',
  } = inputs;

  // Validate inputs
  if (goalAmount <= 0) throw new Error('Goal amount must be positive');
  if (currentSavings < 0) throw new Error('Current savings cannot be negative');
  if (yearsToGoal <= 0) throw new Error('Years to goal must be positive');
  if (expectedReturnRate < 0) throw new Error('Expected return rate cannot be negative');
  if (currentSavings >= goalAmount) {
    // Goal already achieved
    return createAlreadyAchievedResult(goalAmount, currentSavings, expectedReturnRate, compoundingFrequency);
  }

  // One consistent model drives the required contribution, the yearly
  // progress, the milestones and the scenarios: contributions at the end of
  // each contribution period, growing at the rate implied by the compounding
  // frequency. The "Recommended" projection therefore lands exactly on the goal.
  const contributionPeriodsPerYear = getContributionPeriodsPerYear(contributionFrequency);
  const periodRate = getContributionPeriodRate(expectedReturnRate, compoundingFrequency, contributionPeriodsPerYear);
  const totalPeriods = Math.max(1, Math.round(yearsToGoal * contributionPeriodsPerYear));
  const growth = Math.pow(1 + periodRate, totalPeriods);

  // Growth on current savings alone reaches the goal: no contributions needed
  if (currentSavings * growth >= goalAmount) {
    return createOnTrackResult(
      goalAmount,
      currentSavings,
      periodRate,
      contributionPeriodsPerYear,
      totalPeriods,
      calculateEffectiveAnnualRate(expectedReturnRate, compoundingFrequency)
    );
  }

  let requiredContribution =
    periodRate === 0
      ? (goalAmount - currentSavings) / totalPeriods
      : ((goalAmount - currentSavings * growth) * periodRate) / (growth - 1);
  requiredContribution = Math.max(0, requiredContribution);
  const monthlyContribution = requiredContribution * (contributionPeriodsPerYear / 12);

  const annualContribution = monthlyContribution * 12;
  const totalContributions = currentSavings + requiredContribution * totalPeriods;
  const totalReturns = goalAmount - totalContributions;
  const effectiveAnnualRate = calculateEffectiveAnnualRate(expectedReturnRate, compoundingFrequency);

  // Calculate contribution vs return percentages
  const contributionPercentage = (totalContributions / goalAmount) * 100;
  const returnPercentage = (totalReturns / goalAmount) * 100;

  const yearlyProgress = calculateYearlyProgress(
    currentSavings,
    requiredContribution,
    periodRate,
    contributionPeriodsPerYear,
    totalPeriods,
    goalAmount
  );

  const milestones = calculateMilestones(
    currentSavings,
    requiredContribution,
    periodRate,
    contributionPeriodsPerYear,
    totalPeriods,
    goalAmount
  );

  const scenarios = generateScenarios(
    goalAmount,
    currentSavings,
    requiredContribution,
    periodRate,
    contributionPeriodsPerYear,
    totalPeriods
  );

  // Check if goal is achievable
  const isAchievable = requiredContribution > 0 && isFinite(requiredContribution);
  let warning: string | undefined;
  
  // Warn if required savings rate seems very high
  if (monthlyContribution > goalAmount * 0.1) {
    warning = 'Required monthly contribution is quite high. Consider extending your timeline or adjusting your goal.';
  }
  
  return {
    requiredContribution,
    monthlyContribution,
    annualContribution,
    totalContributions,
    totalReturns,
    projectedBalance: goalAmount,
    effectiveAnnualRate,
    contributionPercentage,
    returnPercentage,
    yearlyProgress,
    milestones,
    scenarios,
    isAchievable,
    warning,
  };
}

/**
 * Create result for when current savings will grow past the goal on their own
 */
function createOnTrackResult(
  goalAmount: number,
  currentSavings: number,
  periodRate: number,
  periodsPerYear: number,
  totalPeriods: number,
  effectiveAnnualRate: number
): SavingsGoalResult {
  const projectedBalance = simulateBalance(currentSavings, 0, periodRate, totalPeriods);
  const totalReturns = projectedBalance - currentSavings;
  return {
    requiredContribution: 0,
    monthlyContribution: 0,
    annualContribution: 0,
    totalContributions: currentSavings,
    totalReturns,
    projectedBalance,
    effectiveAnnualRate,
    contributionPercentage: (currentSavings / projectedBalance) * 100,
    returnPercentage: (totalReturns / projectedBalance) * 100,
    yearlyProgress: calculateYearlyProgress(currentSavings, 0, periodRate, periodsPerYear, totalPeriods, goalAmount),
    milestones: calculateMilestones(currentSavings, 0, periodRate, periodsPerYear, totalPeriods, goalAmount),
    // Contribution multiples of $0 would all be identical
    scenarios: [],
    isAchievable: true,
    warning: 'You are on track: your current savings will grow past your goal without additional contributions.',
  };
}

/**
 * Create result for when goal is already achieved
 */
function createAlreadyAchievedResult(
  goalAmount: number,
  currentSavings: number,
  expectedReturnRate: number,
  compoundingFrequency: CompoundingFrequency
): SavingsGoalResult {
  return {
    requiredContribution: 0,
    monthlyContribution: 0,
    annualContribution: 0,
    totalContributions: currentSavings,
    totalReturns: 0,
    projectedBalance: currentSavings,
    effectiveAnnualRate: calculateEffectiveAnnualRate(expectedReturnRate, compoundingFrequency),
    contributionPercentage: 100,
    returnPercentage: 0,
    yearlyProgress: [{
      year: 0,
      balance: currentSavings,
      contributions: currentSavings,
      returns: 0,
      totalContributions: currentSavings,
      totalReturns: 0,
      percentComplete: Math.min((currentSavings / goalAmount) * 100, 100),
      status: 'ahead',
    }],
    milestones: [{
      percentage: 100,
      amount: goalAmount,
      yearReached: 0,
      monthReached: 1,
    }],
    scenarios: [],
    isAchievable: true,
    warning: 'Congratulations! You have already reached your savings goal.',
  };
}

/**
 * Growth rate per contribution period implied by the nominal annual rate and
 * compounding frequency, e.g. monthly contributions with daily compounding
 * earn (1 + r/365)^(365/12) - 1 per month.
 */
function getContributionPeriodRate(
  annualRatePercent: number,
  compoundingFrequency: CompoundingFrequency,
  contributionPeriodsPerYear: number
): number {
  const r = annualRatePercent / 100;
  if (r === 0) return 0;
  if (compoundingFrequency === 'continuously') {
    return Math.exp(r / contributionPeriodsPerYear) - 1;
  }
  const n = getPeriodsPerYear(compoundingFrequency);
  return Math.pow(1 + r / n, n / contributionPeriodsPerYear) - 1;
}

/**
 * Simulate the balance period by period (contribution at end of each period).
 * Calls onPeriod after each period with the running totals.
 */
function simulateBalance(
  currentSavings: number,
  contributionPerPeriod: number,
  periodRate: number,
  totalPeriods: number,
  onPeriod?: (period: number, balance: number, contribution: number, interest: number) => void
): number {
  let balance = currentSavings;
  for (let period = 1; period <= totalPeriods; period++) {
    const interest = balance * periodRate;
    balance += interest + contributionPerPeriod;
    onPeriod?.(period, balance, contributionPerPeriod, interest);
  }
  return balance;
}

/**
 * Calculate year-by-year progress toward goal. A final partial year is
 * included when the timeline isn't a whole number of years.
 */
function calculateYearlyProgress(
  currentSavings: number,
  contributionPerPeriod: number,
  periodRate: number,
  periodsPerYear: number,
  totalPeriods: number,
  goalAmount: number
): YearlyProgress[] {
  const progress: YearlyProgress[] = [];
  const totalYears = totalPeriods / periodsPerYear;
  let totalContributionsAccum = currentSavings;
  let totalReturnsAccum = 0;
  let yearlyContribution = 0;
  let yearlyReturns = 0;

  simulateBalance(currentSavings, contributionPerPeriod, periodRate, totalPeriods, (period, balance, contribution, interest) => {
    yearlyContribution += contribution;
    yearlyReturns += interest;
    if (period % periodsPerYear !== 0 && period !== totalPeriods) return;

    const year = period / periodsPerYear;
    totalContributionsAccum += yearlyContribution;
    totalReturnsAccum += yearlyReturns;

    // Compare to linear progress toward the goal
    const percentComplete = (balance / goalAmount) * 100;
    const expectedPercent = (year / totalYears) * 100;
    let status: 'on-track' | 'ahead' | 'behind';
    if (Math.abs(percentComplete - expectedPercent) < 2) {
      status = 'on-track';
    } else if (percentComplete > expectedPercent) {
      status = 'ahead';
    } else {
      status = 'behind';
    }

    progress.push({
      year: Math.round(year * 100) / 100,
      balance,
      contributions: yearlyContribution,
      returns: yearlyReturns,
      totalContributions: totalContributionsAccum,
      totalReturns: totalReturnsAccum,
      percentComplete: Math.min(percentComplete, 100),
      status,
    });
    yearlyContribution = 0;
    yearlyReturns = 0;
  });

  return progress;
}

/**
 * Calculate when each milestone (25/50/75/100%) is reached
 */
function calculateMilestones(
  currentSavings: number,
  contributionPerPeriod: number,
  periodRate: number,
  periodsPerYear: number,
  totalPeriods: number,
  goalAmount: number
): GoalMilestone[] {
  const milestones: GoalMilestone[] = [];
  const milestonePercentages = [25, 50, 75, 100];
  // Tolerance so floating-point rounding doesn't hide the 100% milestone
  const tolerance = goalAmount * 1e-9;

  const pending: number[] = [];
  for (const pct of milestonePercentages) {
    const amount = goalAmount * (pct / 100);
    if (currentSavings >= amount) {
      milestones.push({ percentage: pct, amount, yearReached: 0, monthReached: 1 });
    } else {
      pending.push(pct);
    }
  }

  simulateBalance(currentSavings, contributionPerPeriod, periodRate, totalPeriods, (period, balance) => {
    while (pending.length > 0 && balance + tolerance >= goalAmount * (pending[0] / 100)) {
      const pct = pending.shift() as number;
      const elapsedMonths = Math.max(1, Math.ceil((period * 12) / periodsPerYear - 1e-9));
      milestones.push({
        percentage: pct,
        amount: goalAmount * (pct / 100),
        yearReached: Math.ceil(elapsedMonths / 12),
        monthReached: ((elapsedMonths - 1) % 12) + 1,
      });
    }
  });

  milestones.sort((a, b) => a.percentage - b.percentage);
  return milestones;
}

/**
 * Generate comparison scenarios
 */
function generateScenarios(
  goalAmount: number,
  currentSavings: number,
  baselineContributionPerPeriod: number,
  periodRate: number,
  periodsPerYear: number,
  totalPeriods: number
): SavingsScenario[] {
  const scenarios: SavingsScenario[] = [];
  const contributionMultipliers = [
    { label: '50% less', multiplier: 0.5 },
    { label: '25% less', multiplier: 0.75 },
    { label: 'Recommended', multiplier: 1.0 },
    { label: '25% more', multiplier: 1.25 },
    { label: '50% more', multiplier: 1.5 },
  ];

  for (const { label, multiplier } of contributionMultipliers) {
    const contributionPerPeriod = baselineContributionPerPeriod * multiplier;
    const annualContribution = contributionPerPeriod * periodsPerYear;
    const finalBalance = simulateBalance(currentSavings, contributionPerPeriod, periodRate, totalPeriods);

    scenarios.push({
      label,
      monthlyContribution: annualContribution / 12,
      annualContribution,
      finalBalance,
      // Tolerance so floating-point rounding doesn't mark the exact plan as short
      goalMet: finalBalance >= goalAmount * (1 - 1e-9),
      difference: finalBalance - goalAmount,
    });
  }

  return scenarios;
}

/**
 * Calculate time to reach goal with fixed contribution
 * 
 * Given a fixed monthly contribution, calculates how long it will take
 * to reach the savings goal.
 * 
 * @param goalAmount - Target amount to save
 * @param currentSavings - Current savings (optional, defaults to 0)
 * @param monthlyContribution - Fixed monthly contribution
 * @param expectedReturnRate - Annual return rate as percentage
 * @param compoundingFrequency - How often returns compound (optional, defaults to 'monthly')
 * @returns Object with years and months to reach goal
 * 
 * @example
 * ```typescript
 * const result = calculateTimeToGoal(50000, 5000, 500, 6);
 * console.log(result); // { years: 6, months: 0, totalMonths: 72, achievable: true }
 * ```
 */
export function calculateTimeToGoal(
  goalAmount: number,
  currentSavings: number = 0,
  monthlyContribution: number,
  expectedReturnRate: number,
  compoundingFrequency: CompoundingFrequency = 'monthly'
): { years: number; months: number; totalMonths: number; achievable: boolean } {
  if (currentSavings >= goalAmount) {
    return { years: 0, months: 0, totalMonths: 0, achievable: true };
  }
  
  if (monthlyContribution <= 0 && expectedReturnRate <= 0) {
    return { years: Infinity, months: 0, totalMonths: Infinity, achievable: false };
  }
  
  // Same end-of-period model as calculateSavingsGoal: each month earns
  // interest at the rate implied by compoundingFrequency, then the
  // contribution is added
  const monthlyRate = getContributionPeriodRate(expectedReturnRate, compoundingFrequency, 12);
  
  let balance = currentSavings;
  let months = 0;
  const maxMonths = 100 * 12; // 100 years max
  
  while (balance < goalAmount && months < maxMonths) {
    balance = balance * (1 + monthlyRate) + monthlyContribution;
    months++;
  }
  
  if (balance < goalAmount) {
    return { years: Infinity, months: 0, totalMonths: Infinity, achievable: false };
  }
  
  return {
    years: Math.floor(months / 12),
    months: months % 12,
    totalMonths: months,
    achievable: true,
  };
}

/**
 * Calculate goal amount based on expense multiple (e.g., 3-6 months for emergency fund)
 * 
 * @param monthlyExpenses - Monthly expenses
 * @param months - Number of months to cover
 * @returns Recommended goal amount
 */
export function calculateEmergencyFundGoal(monthlyExpenses: number, months: number = 6): number {
  return monthlyExpenses * months;
}

/**
 * Calculate home down payment goal based on home price and percentage
 * 
 * @param homePrice - Target home price
 * @param downPaymentPercent - Down payment percentage (e.g., 20 for 20%)
 * @param includeClosingCosts - Whether to include 3% closing costs
 * @returns Recommended goal amount
 */
export function calculateDownPaymentGoal(
  homePrice: number,
  downPaymentPercent: number = 20,
  includeClosingCosts: boolean = true
): number {
  const downPayment = homePrice * (downPaymentPercent / 100);
  const closingCosts = includeClosingCosts ? homePrice * 0.03 : 0;
  return downPayment + closingCosts;
}

/**
 * Compare different goal scenarios
 * 
 * @param scenarios - Array of input scenarios to compare
 * @returns Array of results, one for each scenario
 */
export function compareSavingsScenarios(
  scenarios: SavingsGoalInputs[]
): SavingsGoalResult[] {
  return scenarios.map(scenario => calculateSavingsGoal(scenario));
}
