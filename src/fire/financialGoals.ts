/**
 * Financial Goals Monte Carlo Simulation Calculator
 * 
 * A comprehensive Monte Carlo simulation tool for planning financial goals and retirement.
 * Supports multiple simulation models for portfolio returns:
 * - Historical Returns: Randomly samples from historical market data
 * - Forecasted Returns: Uses user-specified mean and standard deviation
 * - Statistical Returns: Based on mean, volatility, and correlations of assets
 * - Parameterized Returns: Statistical distributions (Normal, Log-Normal, T-distribution)
 * 
 * Features:
 * - Multiple cashflow goals based on life stages
 * - Linear glide path from growth to income portfolio
 * - Sequence of returns risk analysis
 * - Life Stage Scenario Planner (unique feature)
 * 
 * Based on research from:
 * - Portfolio Visualizer Financial Goals
 * - Early Retirement Now SWR Series
 * - FIRECalc
 * - engaging-data.com FIRE Calculator
 * 
 * @module fire/financialGoals
 */

import { US_MARKET_HISTORY, HISTORICAL_FIRST_YEAR } from './historicalReturns.js';
import { random, isSeeded, startRunStream, withSeededRandom } from './seededRandom.js';

// =============================================================================
// TYPES AND INTERFACES
// =============================================================================

/**
 * Simulation model types for generating portfolio returns
 */
export type SimulationModel = 
  | 'historical'     // Random sampling from historical returns
  | 'forecasted'     // User-specified mean and standard deviation
  | 'statistical'    // Mean, volatility, and correlations
  | 'parameterized'; // Statistical distribution (Normal, Log-Normal, T)

/**
 * Statistical distribution types for parameterized returns
 */
export type DistributionType = 'normal' | 'lognormal' | 't-distribution';

/**
 * Tax treatment options for portfolio
 */
export type TaxTreatment = 'pre-tax' | 'post-tax' | 'mixed';

/**
 * Rebalancing frequency options
 */
export type RebalancingFrequency = 'monthly' | 'quarterly' | 'annually' | 'none';

/**
 * Inflation model options
 */
export type InflationModel = 'historical' | 'fixed' | 'custom';

/**
 * Cashflow type - income or expense
 */
export type CashflowType = 'income' | 'expense' | 'one-time';

/**
 * Life stage category
 */
export type LifeStage = 
  | 'accumulation'    // Still working, building wealth
  | 'transition'      // Pre-retirement, preparing
  | 'early-retirement' // Early retirement phase
  | 'traditional-retirement' // Traditional retirement
  | 'late-retirement'; // Later retirement years

/**
 * Asset class definition for portfolio allocation
 */
export interface AssetClass {
  name: string;
  allocation: number;  // Percentage (0-100)
  expectedReturn?: number; // Annual return (for forecasted/statistical)
  volatility?: number;     // Standard deviation (for forecasted/statistical)
}

/**
 * Portfolio allocation definition
 */
export interface PortfolioAllocationDef {
  stocks: number;        // 0-100
  bonds: number;         // 0-100
  cash: number;          // 0-100
  other?: number;        // 0-100 (REITs, commodities, etc.)
  customAssets?: AssetClass[];
}

/**
 * Glide path configuration for transitioning between portfolios
 */
export interface GlidePath {
  enabled: boolean;
  startYear: number;          // Year to start transition
  endYear: number;            // Year to complete transition
  startAllocation: PortfolioAllocationDef;
  endAllocation: PortfolioAllocationDef;
}

/**
 * Cashflow goal definition
 */
export interface CashflowGoal {
  id: string;
  name: string;
  type: CashflowType;
  amount: number;            // Annual amount (or one-time if type is 'one-time')
  startYear: number;         // Year to start (relative to simulation start)
  endYear?: number;          // Year to end (undefined for ongoing or one-time)
  adjustForInflation: boolean;
  growthRate?: number;       // Annual growth rate for this cashflow
}

/**
 * Life stage definition with spending and income patterns
 */
export interface LifeStageConfig {
  name: string;
  stage: LifeStage;
  startAge: number;
  endAge: number;
  annualSpending: number;
  additionalIncome?: number; // Part-time work, rental income, etc.
  specialExpenses?: CashflowGoal[];
}

/**
 * Main simulation inputs
 */
export interface FinancialGoalsInputs {
  // Portfolio settings
  initialPortfolioValue: number;
  startingAllocation: PortfolioAllocationDef;
  
  // Simulation settings
  simulationModel: SimulationModel;
  simulationYears: number;
  numberOfSimulations: number;
  
  // Age and timing
  currentAge: number;
  retirementAge: number;
  lifeExpectancy: number;
  
  // Annual contributions/withdrawals
  annualContribution: number;       // Pre-retirement
  annualWithdrawal: number;         // Post-retirement
  /**
   * Annual increase in contributions. Do not combine with
   * contributionsInflationAdjusted (that would inflate twice); it is ignored
   * when contributionsInflationAdjusted is true.
   */
  contributionGrowthRate?: number;
  /**
   * Grow contributions with the simulated inflation path (today's-dollar
   * contributions). Takes precedence over contributionGrowthRate, which is
   * ignored when this is true.
   */
  contributionsInflationAdjusted?: boolean;
  
  // Tax and inflation
  taxTreatment: TaxTreatment;
  effectiveTaxRate?: number;        // For pre-tax calculations
  inflationModel: InflationModel;
  inflationRate?: number;           // For fixed/custom inflation
  
  // Glide path
  glidePath?: GlidePath;
  
  // Life stages (optional - for advanced planning)
  lifeStages?: LifeStageConfig[];
  
  // Additional cashflows
  cashflowGoals?: CashflowGoal[];
  
  // For forecasted/statistical models
  expectedStockReturn?: number;
  expectedBondReturn?: number;
  stockVolatility?: number;
  bondVolatility?: number;
  stockBondCorrelation?: number;
  
  // For parameterized model
  distributionType?: DistributionType;
  degreesOfFreedom?: number; // For t-distribution
  
  // Rebalancing
  rebalancingFrequency: RebalancingFrequency;
  
  // Sequence of returns risk
  analyzeSequenceRisk?: boolean;
  /** Random seed; defaults to a hash of the inputs so results are repeatable */
  seed?: number;
  
  // Bootstrap settings
  useBootstrap?: boolean;
  blockSize?: number; // For block bootstrap
}

/**
 * Single year simulation data
 */
export interface YearlySimulationData {
  year: number;
  age: number;
  portfolioValueStart: number;
  portfolioValueEnd: number;
  contribution: number;
  withdrawal: number;
  netCashflow: number;
  portfolioReturn: number;
  inflation: number;
  realReturn: number;
  stocksValue: number;
  bondsValue: number;
  cashValue: number;
  allocation: PortfolioAllocationDef;
  lifeStage?: LifeStage;
}

/**
 * Single simulation result
 */
export interface SimulationRun {
  runId: number;
  success: boolean;
  finalValue: number;
  peakValue: number;
  minValue: number;
  yearlyData: YearlySimulationData[];
  yearsBeforeDepletion?: number;
  annualizedReturn: number;
  volatility: number;
}

/**
 * Percentile outcomes for simulation results
 */
export interface PercentileOutcomes {
  p5: number;
  p10: number;
  p25: number;
  p50: number; // Median
  p75: number;
  p90: number;
  p95: number;
}

/**
 * Success rate analysis
 */
export interface SuccessAnalysis {
  successRate: number;
  successfulRuns: number;
  failedRuns: number;
  averageYearsBeforeFailure?: number;
  medianFinalValue: number;
  averageFinalValue: number;
  percentileOutcomes: PercentileOutcomes;
}

/**
 * Sequence of returns risk analysis
 */
export interface SequenceRiskAnalysis {
  worstFirstFiveYearReturn: number;
  bestFirstFiveYearReturn: number;
  correlationWithSuccess: number;
  highRiskYears: number[];
  impactScore: number; // 0-100, higher = more sequence risk
  recommendations: string[];
}

/**
 * Life stage scenario for comparison
 */
export interface LifeStageScenario {
  id: string;
  name: string;
  color: string;
  inputs: Partial<FinancialGoalsInputs>;
  successRate: number;
  medianFinalValue: number;
  p10FinalValue: number;
  p90FinalValue: number;
  yearsToGoal?: number;
  insights: string[];
}

/**
 * Sensitivity analysis result
 */
export interface SensitivityResult {
  variable: string;
  baseValue: number;
  testedValues: number[];
  successRates: number[];
  medianOutcomes: number[];
  impact: 'high' | 'medium' | 'low';
}

/**
 * Complete simulation result
 */
export interface FinancialGoalsResult {
  // Summary
  successRate: number;
  medianFinalValue: number;
  averageFinalValue: number;
  
  // Detailed analysis
  successAnalysis: SuccessAnalysis;
  percentileOutcomes: PercentileOutcomes;
  
  // All simulations (may be truncated for large N)
  simulations: SimulationRun[];
  
  // Yearly percentile paths
  yearlyPercentiles: {
    year: number;
    age: number;
    p10: number;
    p25: number;
    p50: number;
    p75: number;
    p90: number;
  }[];
  
  // Risk analysis
  sequenceRiskAnalysis?: SequenceRiskAnalysis;
  
  // Life stage scenarios (unique feature)
  lifeStageScenarios?: LifeStageScenario[];
  
  // Sensitivity analysis
  sensitivityAnalysis?: SensitivityResult[];
  
  // Recommendations
  recommendations: string[];
  warnings: string[];
  
  // Metadata
  modelUsed: SimulationModel;
  simulationCount: number;
  simulationYears: number;
  computeTimeMs: number;
}

// =============================================================================
// CONSTANTS
// =============================================================================

/**
 * Historical annual data, NOMINAL decimals, from the shared Damodaran dataset
 * (see historicalReturns.ts for source and year range). Index i is the year
 * years[i]; each simulated historical year keeps its stock, bond, bill and
 * inflation values together.
 */
export const HISTORICAL_DATA = {
  // S&P 500 including dividends
  stockReturns: Object.freeze([...US_MARKET_HISTORY.stocks]) as readonly number[],
  // 10-year US Treasury bond
  bondReturns: Object.freeze([...US_MARKET_HISTORY.bonds]) as readonly number[],
  // CPI inflation
  inflation: Object.freeze([...US_MARKET_HISTORY.inflation]) as readonly number[],
  // 3-month US Treasury bill
  cashReturns: Object.freeze([...US_MARKET_HISTORY.bills]) as readonly number[],
  years: Object.freeze(US_MARKET_HISTORY.stocks.map((_, i) => HISTORICAL_FIRST_YEAR + i)) as readonly number[]
};
Object.freeze(HISTORICAL_DATA);

/**
 * Default expected returns and volatilities by asset class
 */
export const DEFAULT_ASSET_ASSUMPTIONS = {
  // Nominal returns used as the ARITHMETIC mean of each year's draw (the
  // simulation inflates withdrawals separately, so returns include inflation).
  // Damodaran 1928-2025: S&P 500 arithmetic 11.85% / compound 10.02%;
  // 10-year Treasury 4.82% / 4.53%; 3-month T-bill 3.41% / 3.37%.
  // The 10% stock default is deliberately below the historical arithmetic mean.
  stocks: {
    expectedReturn: 0.10,  // 10% nominal
    volatility: 0.18       // 18% standard deviation
  },
  bonds: {
    expectedReturn: 0.05,  // 5% nominal
    volatility: 0.06       // 6% standard deviation
  },
  cash: {
    expectedReturn: 0.033, // 3.3% nominal
    volatility: 0.02       // 2% standard deviation
  },
  stockBondCorrelation: 0.0 // Near zero historically
};

/**
 * Lowest annual return a generated (non-historical) draw can take. Normal and
 * Student-t draws are unbounded below; a return under -100% would make the
 * portfolio negative, which no real asset can do.
 */
const MIN_GENERATED_RETURN = -0.95;

let historicalStatsCache: {
  stockMean: number; stockVol: number; bondMean: number; bondVol: number; correlation: number;
  inflationMean: number;
  /** Compound (geometric) annual averages */
  stockCompoundMean: number; bondCompoundMean: number;
  /** Data range */
  firstYear: number; lastYear: number;
} | undefined;

/**
 * Mean, volatility and stock/bond correlation of HISTORICAL_DATA (nominal),
 * used by the 'statistical' model when the caller gives no assumptions
 */
export function getHistoricalReturnStats(): {
  stockMean: number; stockVol: number; bondMean: number; bondVol: number; correlation: number;
  inflationMean: number;
  /** Compound (geometric) annual averages */
  stockCompoundMean: number; bondCompoundMean: number;
  /** Data range */
  firstYear: number; lastYear: number;
} {
  if (!historicalStatsCache) {
    const { stockReturns, bondReturns } = HISTORICAL_DATA;
    historicalStatsCache = {
      stockMean: mean(stockReturns),
      stockVol: standardDeviation(stockReturns),
      bondMean: mean(bondReturns),
      bondVol: standardDeviation(bondReturns),
      correlation: correlation(stockReturns, bondReturns),
      inflationMean: mean(HISTORICAL_DATA.inflation),
      stockCompoundMean: compoundMean(stockReturns),
      bondCompoundMean: compoundMean(bondReturns),
      firstYear: HISTORICAL_DATA.years[0] ?? HISTORICAL_FIRST_YEAR,
      lastYear: HISTORICAL_DATA.years[HISTORICAL_DATA.years.length - 1] ?? HISTORICAL_FIRST_YEAR
    };
  }
  return historicalStatsCache;
}

/**
 * Life stage scenario colors for visualization
 */
export const SCENARIO_COLORS = {
  scenario1: '#3b82f6', // Blue
  scenario2: '#10b981', // Green
  scenario3: '#f59e0b', // Orange
  scenario4: '#8b5cf6'  // Purple
};

// =============================================================================
// UTILITY FUNCTIONS
// =============================================================================

/** Inputs that determine how many and which random draws a simulation makes */
function drawStructureKey(inputs: FinancialGoalsInputs, maxSimulations?: number): unknown {
  const n = inputs.numberOfSimulations || 10000;
  return {
    model: inputs.simulationModel,
    simulations: maxSimulations ? Math.min(n, maxSimulations) : n,
    years: inputs.simulationYears || (inputs.lifeExpectancy - inputs.currentAge),
    bootstrap: inputs.useBootstrap ?? false,
    blockSize: inputs.blockSize ?? 5,
    distribution: inputs.distributionType ?? 'normal',
    degreesOfFreedom: inputs.degreesOfFreedom ?? 5
  };
}

/**
 * Generate a random number from standard normal distribution using Box-Muller
 */
export function generateStandardNormal(): number {
  const u1 = 1 - random(); // (0, 1]: avoids log(0)
  const u2 = random();
  return Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
}

/**
 * Generate a random number from normal distribution
 */
export function generateNormalReturn(mean: number, stdDev: number): number {
  return mean + stdDev * generateStandardNormal();
}

/**
 * Generate a random number from log-normal distribution
 */
export function generateLogNormalReturn(mean: number, stdDev: number): number {
  // `mean` is the arithmetic mean of the growth factor (1 + return), e.g. 1.07.
  // Convert arithmetic mean/std to log parameters: sigma^2 = ln(1 + s^2/m^2),
  // mu = ln(m) - sigma^2 / 2. The result is a return (growth factor - 1).
  const variance = stdDev * stdDev;
  const sigmaSquared = Math.log(1 + variance / (mean * mean));
  const mu = Math.log(mean) - sigmaSquared / 2;
  const sigma = Math.sqrt(sigmaSquared);
  
  return Math.exp(mu + sigma * generateStandardNormal()) - 1;
}

/**
 * Generate a random number from t-distribution
 */
export function generateTDistributionReturn(
  mean: number, 
  stdDev: number, 
  degreesOfFreedom: number
): number {
  // Student-t variable: Z / sqrt(chi2_df / df), with chi2_df the sum of df
  // squared standard normals. Scale by sqrt((df - 2) / df) so the returns
  // keep the requested standard deviation (t variance is df / (df - 2)).
  const df = Math.max(3, Math.round(degreesOfFreedom));
  const z = generateStandardNormal();
  let chi2 = 0;
  for (let i = 0; i < df; i++) {
    const n = generateStandardNormal();
    chi2 += n * n;
  }
  const t = z / Math.sqrt(chi2 / df);
  
  // Fat tails can produce draws below -100%; floor at the same -95% as other generators
  return Math.max(MIN_GENERATED_RETURN, mean + stdDev * t * Math.sqrt((df - 2) / df));
}

/**
 * Calculate percentile from array
 */
export function percentile(arr: readonly number[], p: number): number {
  const sorted = [...arr].sort((a, b) => a - b);
  const index = (p / 100) * (sorted.length - 1);
  const lower = Math.floor(index);
  const upper = Math.ceil(index);
  
  if (lower === upper) {
    return sorted[lower];
  }
  
  const weight = index - lower;
  return sorted[lower] * (1 - weight) + sorted[upper] * weight;
}

/**
 * Calculate mean of array
 */
export function mean(arr: readonly number[]): number {
  return arr.reduce((sum, val) => sum + val, 0) / arr.length;
}

/**
 * Compound (geometric) average annual return of a return series
 */
export function compoundMean(arr: readonly number[]): number {
  if (arr.length === 0) return 0;
  const growth = arr.reduce((acc, r) => acc * (1 + r), 1);
  return Math.pow(growth, 1 / arr.length) - 1;
}

/**
 * Calculate standard deviation
 */
export function standardDeviation(arr: readonly number[]): number {
  const avg = mean(arr);
  const squaredDiffs = arr.map(val => Math.pow(val - avg, 2));
  return Math.sqrt(mean(squaredDiffs));
}

/**
 * Calculate correlation between two arrays
 */
export function correlation(arr1: readonly number[], arr2: readonly number[]): number {
  const n = Math.min(arr1.length, arr2.length);
  const mean1 = mean(arr1.slice(0, n));
  const mean2 = mean(arr2.slice(0, n));
  const std1 = standardDeviation(arr1.slice(0, n));
  const std2 = standardDeviation(arr2.slice(0, n));
  
  if (std1 === 0 || std2 === 0) return 0;
  
  let sum = 0;
  for (let i = 0; i < n; i++) {
    sum += (arr1[i] - mean1) * (arr2[i] - mean2);
  }
  
  return sum / (n * std1 * std2);
}

/**
 * Generate correlated returns for two assets
 */
export function generateCorrelatedReturns(
  mean1: number,
  std1: number,
  mean2: number,
  std2: number,
  corr: number
): [number, number] {
  const z1 = generateStandardNormal();
  const z2 = generateStandardNormal();
  
  // Cholesky decomposition for correlation
  const z2Correlated = corr * z1 + Math.sqrt(1 - corr * corr) * z2;
  
  return [
    mean1 + std1 * z1,
    mean2 + std2 * z2Correlated
  ];
}

/**
 * Get allocation at a specific year considering glide path
 */
export function getAllocationAtYear(
  year: number,
  startAllocation: PortfolioAllocationDef,
  glidePath?: GlidePath
): PortfolioAllocationDef {
  if (!glidePath || !glidePath.enabled) {
    return startAllocation;
  }
  
  if (year <= glidePath.startYear) {
    return glidePath.startAllocation;
  }
  
  if (year >= glidePath.endYear) {
    return glidePath.endAllocation;
  }
  
  // Linear interpolation
  const progress = (year - glidePath.startYear) / (glidePath.endYear - glidePath.startYear);
  
  return {
    stocks: glidePath.startAllocation.stocks + 
      (glidePath.endAllocation.stocks - glidePath.startAllocation.stocks) * progress,
    bonds: glidePath.startAllocation.bonds + 
      (glidePath.endAllocation.bonds - glidePath.startAllocation.bonds) * progress,
    cash: glidePath.startAllocation.cash + 
      (glidePath.endAllocation.cash - glidePath.startAllocation.cash) * progress,
    other: (glidePath.startAllocation.other ?? 0) + 
      ((glidePath.endAllocation.other ?? 0) - (glidePath.startAllocation.other ?? 0)) * progress
  };
}

// =============================================================================
// RETURN GENERATION FUNCTIONS
// =============================================================================

/**
 * Generate returns using historical sampling
 */
export function generateHistoricalReturns(
  useBootstrap: boolean = false,
  blockSize: number = 5,
  historicalIndex?: number
): { stockReturn: number; bondReturn: number; cashReturn: number; inflation: number } {
  const data = HISTORICAL_DATA;
  
  if (historicalIndex !== undefined) {
    // A specific historical year (used by block bootstrap in runSingleSimulation)
    const yearIndex = Math.min(Math.max(0, historicalIndex), data.stockReturns.length - 1);
    return {
      stockReturn: data.stockReturns[yearIndex],
      bondReturn: data.bondReturns[yearIndex],
      cashReturn: data.cashReturns[yearIndex],
      inflation: data.inflation[yearIndex]
    };
  }

  if (useBootstrap && blockSize > 1) {
    // Single draw from a random block. Without state this is equivalent to a
    // random year; runSingleSimulation keeps consecutive years together.
    const maxStart = data.stockReturns.length - blockSize;
    const startIndex = Math.floor(random() * (maxStart + 1));
    const yearIndex = startIndex + Math.floor(random() * blockSize);
    
    return {
      stockReturn: data.stockReturns[yearIndex],
      bondReturn: data.bondReturns[yearIndex],
      cashReturn: data.cashReturns[yearIndex],
      inflation: data.inflation[yearIndex]
    };
  }
  
  // Simple random sampling
  const randomIndex = Math.floor(random() * data.stockReturns.length);
  
  return {
    stockReturn: data.stockReturns[randomIndex],
    bondReturn: data.bondReturns[randomIndex],
    cashReturn: data.cashReturns[randomIndex],
    inflation: data.inflation[randomIndex]
  };
}

/**
 * Generate returns using forecasted model
 */
export function generateForecastedReturns(
  stockReturn: number,
  stockVol: number,
  bondReturn: number,
  bondVol: number,
  corr: number,
  inflationRate: number
): { stockReturn: number; bondReturn: number; cashReturn: number; inflation: number } {
  const [stockRet, bondRet] = generateCorrelatedReturns(
    stockReturn,
    stockVol,
    bondReturn,
    bondVol,
    corr
  );
  
  return {
    stockReturn: Math.max(MIN_GENERATED_RETURN, stockRet),
    bondReturn: Math.max(MIN_GENERATED_RETURN, bondRet),
    cashReturn: DEFAULT_ASSET_ASSUMPTIONS.cash.expectedReturn +
      generateNormalReturn(0, DEFAULT_ASSET_ASSUMPTIONS.cash.volatility),
    inflation: inflationRate + generateNormalReturn(0, 0.01) // Small inflation variance
  };
}

/**
 * Generate returns using parameterized distribution
 */
export function generateParameterizedReturns(
  stockReturn: number,
  stockVol: number,
  bondReturn: number,
  bondVol: number,
  distribution: DistributionType,
  degreesOfFreedom: number,
  inflationRate: number
): { stockReturn: number; bondReturn: number; cashReturn: number; inflation: number } {
  let stockRet: number;
  let bondRet: number;
  
  switch (distribution) {
    case 'lognormal':
      stockRet = generateLogNormalReturn(1 + stockReturn, stockVol);
      bondRet = generateLogNormalReturn(1 + bondReturn, bondVol);
      break;
    case 't-distribution':
      stockRet = generateTDistributionReturn(stockReturn, stockVol, degreesOfFreedom);
      bondRet = generateTDistributionReturn(bondReturn, bondVol, degreesOfFreedom);
      break;
    case 'normal':
    default:
      stockRet = generateNormalReturn(stockReturn, stockVol);
      bondRet = generateNormalReturn(bondReturn, bondVol);
  }
  
  return {
    stockReturn: Math.max(MIN_GENERATED_RETURN, stockRet),
    bondReturn: Math.max(MIN_GENERATED_RETURN, bondRet),
    cashReturn: DEFAULT_ASSET_ASSUMPTIONS.cash.expectedReturn +
      generateNormalReturn(0, DEFAULT_ASSET_ASSUMPTIONS.cash.volatility),
    inflation: inflationRate + generateNormalReturn(0, 0.01)
  };
}

// =============================================================================
// MAIN SIMULATION FUNCTIONS
// =============================================================================

/**
 * Run a single simulation
 */
export function runSingleSimulation(
  inputs: FinancialGoalsInputs,
  runId: number
): SimulationRun {
  // Own random stream per run when seeded (common random numbers)
  if (isSeeded()) {
    startRunStream(runId);
  }
  const yearlyData: YearlySimulationData[] = [];
  let portfolioValue = inputs.initialPortfolioValue;
  let peakValue = portfolioValue;
  let minValue = portfolioValue;
  let success = true;
  const allReturns: number[] = [];
  
  // Track cumulative inflation since today; amounts are entered in today's dollars
  let cumulativeInflation = 1;
  
  // Block bootstrap state: consecutive historical years within a block
  const historicalLength = HISTORICAL_DATA.stockReturns.length;
  const blockSize = Math.max(1, Math.min(inputs.blockSize ?? 5, historicalLength));
  let blockStart = 0;

  for (let year = 0; year < inputs.simulationYears; year++) {
    const age = inputs.currentAge + year;
    const isRetired = age >= inputs.retirementAge;
    
    // Get current allocation (considering glide path)
    const allocation = getAllocationAtYear(
      year,
      inputs.startingAllocation,
      inputs.glidePath
    );
    
    // Generate returns based on model
    let returns: { stockReturn: number; bondReturn: number; cashReturn: number; inflation: number };
    
    switch (inputs.simulationModel) {
      case 'historical':
        if (inputs.useBootstrap && blockSize > 1) {
          if (year % blockSize === 0) {
            blockStart = Math.floor(random() * (historicalLength - blockSize + 1));
          }
          returns = generateHistoricalReturns(true, blockSize, blockStart + (year % blockSize));
        } else {
          returns = generateHistoricalReturns();
        }
        break;
      case 'statistical': {
        // Normal draws using the historical data's own mean, volatility and
        // stock/bond correlation unless the caller overrides them
        const stats = getHistoricalReturnStats();
        returns = generateForecastedReturns(
          inputs.expectedStockReturn ?? stats.stockMean,
          inputs.stockVolatility ?? stats.stockVol,
          inputs.expectedBondReturn ?? stats.bondMean,
          inputs.bondVolatility ?? stats.bondVol,
          inputs.stockBondCorrelation ?? stats.correlation,
          inputs.inflationRate ?? 0.025
        );
        break;
      }
      case 'forecasted':
        returns = generateForecastedReturns(
          inputs.expectedStockReturn ?? DEFAULT_ASSET_ASSUMPTIONS.stocks.expectedReturn,
          inputs.stockVolatility ?? DEFAULT_ASSET_ASSUMPTIONS.stocks.volatility,
          inputs.expectedBondReturn ?? DEFAULT_ASSET_ASSUMPTIONS.bonds.expectedReturn,
          inputs.bondVolatility ?? DEFAULT_ASSET_ASSUMPTIONS.bonds.volatility,
          inputs.stockBondCorrelation ?? DEFAULT_ASSET_ASSUMPTIONS.stockBondCorrelation,
          inputs.inflationRate ?? 0.025
        );
        break;
      case 'parameterized':
        returns = generateParameterizedReturns(
          inputs.expectedStockReturn ?? DEFAULT_ASSET_ASSUMPTIONS.stocks.expectedReturn,
          inputs.stockVolatility ?? DEFAULT_ASSET_ASSUMPTIONS.stocks.volatility,
          inputs.expectedBondReturn ?? DEFAULT_ASSET_ASSUMPTIONS.bonds.expectedReturn,
          inputs.bondVolatility ?? DEFAULT_ASSET_ASSUMPTIONS.bonds.volatility,
          inputs.distributionType ?? 'normal',
          inputs.degreesOfFreedom ?? 5,
          inputs.inflationRate ?? 0.025
        );
        break;
      default:
        returns = generateHistoricalReturns();
    }
    
    // Calculate blended portfolio return
    const stockWeight = allocation.stocks / 100;
    const bondWeight = allocation.bonds / 100;
    const cashWeight = allocation.cash / 100;
    const otherWeight = (allocation.other ?? 0) / 100;
    
    const portfolioReturn = 
      stockWeight * returns.stockReturn +
      bondWeight * returns.bondReturn +
      cashWeight * returns.cashReturn +
      otherWeight * (returns.stockReturn * 0.5 + returns.bondReturn * 0.5); // Other assumed 50/50
    
    allReturns.push(portfolioReturn);
    // 'fixed' = a constant inflationRate every year; otherwise use the
    // model's inflation draw (historical CPI or rate plus noise)
    const yearInflation = inputs.inflationModel === 'fixed'
      ? (inputs.inflationRate ?? 0.025)
      : returns.inflation;
    
    // Calculate contribution or withdrawal
    let contribution = 0;
    let withdrawal = 0;
    
    if (isRetired) {
      // Retirement - withdrawing
      // Withdrawal is in today's dollars: grow it with inflation to date
      withdrawal = inputs.annualWithdrawal * cumulativeInflation;
      
      // Pre-tax accounts: gross up so the after-tax amount equals the target
      if (inputs.taxTreatment === 'pre-tax' && inputs.effectiveTaxRate && inputs.effectiveTaxRate < 1) {
        withdrawal /= (1 - inputs.effectiveTaxRate);
      }
    } else {
      // Accumulation - contributing
      contribution = inputs.annualContribution;
      
      // Contributions in today's dollars grow with the same inflation path as withdrawals
      if (inputs.contributionsInflationAdjusted) {
        contribution *= cumulativeInflation;
      }

      // Apply contribution growth (not combined with inflation adjustment,
      // which would inflate contributions twice)
      if (inputs.contributionGrowthRate && !inputs.contributionsInflationAdjusted) {
        contribution *= Math.pow(1 + inputs.contributionGrowthRate, year);
      }
    }
    
    // Process additional cashflows
    if (inputs.cashflowGoals) {
      for (const goal of inputs.cashflowGoals) {
        if (year >= goal.startYear && (goal.endYear === undefined || year <= goal.endYear)) {
          let amount = goal.amount;
          
          if (goal.adjustForInflation) {
            amount *= cumulativeInflation;
          }
          
          if (goal.growthRate) {
            amount *= Math.pow(1 + goal.growthRate, year - goal.startYear);
          }
          
          if (goal.type === 'income' || (goal.type === 'one-time' && year === goal.startYear)) {
            contribution += amount;
          } else if (goal.type === 'expense') {
            withdrawal += amount;
          }
        }
      }
    }
    

    // Inflation for this year applies from next year's cashflows on
    cumulativeInflation *= (1 + yearInflation);

    const netCashflow = contribution - withdrawal;
    
    // Calculate portfolio values
    const portfolioValueStart = portfolioValue;
    portfolioValue = portfolioValue * (1 + portfolioReturn) + netCashflow;
    
    // Check for portfolio depletion
    if (portfolioValue <= 0) {
      portfolioValue = 0;
      success = false;
    }
    
    // Update peak and min
    peakValue = Math.max(peakValue, portfolioValue);
    minValue = Math.min(minValue, portfolioValue);
    
    // Determine life stage
    let lifeStage: LifeStage = 'accumulation';
    if (isRetired) {
      const yearsRetired = age - inputs.retirementAge;
      if (yearsRetired < 5) {
        lifeStage = 'early-retirement';
      } else if (age < 70) {
        lifeStage = 'traditional-retirement';
      } else {
        lifeStage = 'late-retirement';
      }
    } else if (inputs.retirementAge - age <= 5) {
      lifeStage = 'transition';
    }
    
    // Calculate component values
    const stocksValue = portfolioValue * stockWeight;
    const bondsValue = portfolioValue * bondWeight;
    const cashValue = portfolioValue * cashWeight;
    
    yearlyData.push({
      year,
      age,
      portfolioValueStart,
      portfolioValueEnd: portfolioValue,
      contribution,
      withdrawal,
      netCashflow,
      portfolioReturn,
      inflation: yearInflation,
      realReturn: (1 + portfolioReturn) / (1 + yearInflation) - 1,
      stocksValue,
      bondsValue,
      cashValue,
      allocation,
      lifeStage
    });
    
    // Early termination if portfolio depleted
    if (portfolioValue <= 0) {
      break;
    }
  }
  
  // Annualized (geometric mean) portfolio return, excluding cashflows
  const growth = allReturns.reduce((acc, r) => acc * (1 + r), 1);
  const annualizedReturn = allReturns.length > 0 && growth > 0
    ? Math.pow(growth, 1 / allReturns.length) - 1
    : -1;
  const volatility = standardDeviation(allReturns);
  
  return {
    runId,
    success,
    finalValue: portfolioValue,
    peakValue,
    minValue,
    yearlyData,
    yearsBeforeDepletion: success ? undefined : yearlyData.length,
    annualizedReturn,
    volatility
  };
}

/**
 * Analyze sequence of returns risk
 */
export function analyzeSequenceOfReturnsRisk(
  simulations: SimulationRun[],
  startYear: number = 0
): SequenceRiskAnalysis {
  // startYear: simulation year that retirement begins; sequence risk is about
  // the first years of withdrawals, not the first years of the simulation
  const firstFiveYearReturns: number[] = [];
  const successFlags: number[] = [];
  const includedSims: SimulationRun[] = [];
  
  for (const sim of simulations) {
    // Keep runs that depleted early: dropping them would hide the worst sequences
    const window = sim.yearlyData.slice(startYear, startYear + 5);
    if (window.length > 0) {
      const first5Return = window
        .reduce((acc, year) => acc * (1 + year.portfolioReturn), 1) - 1;
      firstFiveYearReturns.push(first5Return);
      successFlags.push(sim.success ? 1 : 0);
      includedSims.push(sim);
    }
  }
  
  const worstFirst5 = firstFiveYearReturns.length > 0 ? Math.min(...firstFiveYearReturns) : 0;
  const bestFirst5 = firstFiveYearReturns.length > 0 ? Math.max(...firstFiveYearReturns) : 0;
  const corr = correlation(firstFiveYearReturns, successFlags);
  
  // Find high-risk years (years where bad returns correlated with failure)
  const highRiskYears: number[] = [];
  for (let year = 0; year < 10; year++) {
    const yearReturns = includedSims.map(s => s.yearlyData[startYear + year]?.portfolioReturn ?? 0);
    const yearCorr = correlation(yearReturns, successFlags);
    if (yearCorr > 0.3) {
      highRiskYears.push(year + 1);
    }
  }
  
  // Calculate impact score (0-100)
  const impactScore = Math.min(100, Math.max(0, Math.abs(corr) * 100));
  
  // Generate recommendations
  const recommendations: string[] = [];
  
  if (impactScore > 50) {
    recommendations.push('High sequence risk detected. Consider a bond tent strategy.');
    recommendations.push('Building a cash buffer of 2-3 years expenses can help.');
  }
  
  if (corr > 0.4) {
    recommendations.push('Early returns strongly correlate with success. Consider delaying retirement in a bear market.');
  }
  
  if (highRiskYears.length > 3) {
    recommendations.push(`Years 1-${Math.max(...highRiskYears)} are critical. Reduce withdrawal rate during this period.`);
  }
  
  recommendations.push('Consider a rising equity glide path in early retirement.');
  
  return {
    worstFirstFiveYearReturn: worstFirst5,
    bestFirstFiveYearReturn: bestFirst5,
    correlationWithSuccess: corr,
    highRiskYears,
    impactScore,
    recommendations
  };
}

/**
 * Generate life stage scenarios for comparison
 */
export function generateLifeStageScenarios(
  baseInputs: FinancialGoalsInputs,
  scenarios: { name: string; modifications: Partial<FinancialGoalsInputs> }[]
): LifeStageScenario[] {
  return withSeededRandom(drawStructureKey(baseInputs, 1000), baseInputs.seed, () =>
    generateLifeStageScenariosImpl(baseInputs, scenarios)
  );
}

function generateLifeStageScenariosImpl(
  baseInputs: FinancialGoalsInputs,
  scenarios: { name: string; modifications: Partial<FinancialGoalsInputs> }[]
): LifeStageScenario[] {
  const colors = Object.values(SCENARIO_COLORS);
  const results: LifeStageScenario[] = [];
  
  for (let i = 0; i < Math.min(scenarios.length, 4); i++) {
    const scenario = scenarios[i];
    const modifiedInputs: FinancialGoalsInputs = {
      ...baseInputs,
      ...scenario.modifications,
      numberOfSimulations: Math.min(baseInputs.numberOfSimulations, 1000) // Limit for performance
    };
    
    // Run simulations for this scenario
    const simulations: SimulationRun[] = [];
    for (let j = 0; j < modifiedInputs.numberOfSimulations; j++) {
      simulations.push(runSingleSimulation(modifiedInputs, j));
    }
    
    const successfulRuns = simulations.filter(s => s.success);
    const finalValues = simulations.map(s => s.finalValue);
    
    // Generate insights
    const insights: string[] = [];
    const successRate = successfulRuns.length / simulations.length;
    
    if (successRate >= 0.95) {
      insights.push('Excellent success rate - this scenario is well-funded');
    } else if (successRate >= 0.85) {
      insights.push('Good success rate - consider small adjustments for more safety');
    } else if (successRate >= 0.70) {
      insights.push('Moderate risk - adjustments recommended');
    } else {
      insights.push('High failure risk - significant changes needed');
    }
    
    if (modifiedInputs.retirementAge < 55) {
      insights.push('Very early retirement - sequence risk is elevated');
    }
    
    // Today's portfolio is only the withdrawal base when already retired
    if (modifiedInputs.currentAge >= modifiedInputs.retirementAge &&
        modifiedInputs.annualWithdrawal / modifiedInputs.initialPortfolioValue > 0.04) {
      insights.push('Withdrawal rate above 4% - consider reducing');
    }
    
    results.push({
      id: `scenario-${i + 1}`,
      name: scenario.name,
      color: colors[i],
      inputs: scenario.modifications,
      successRate,
      medianFinalValue: percentile(finalValues, 50),
      p10FinalValue: percentile(finalValues, 10),
      p90FinalValue: percentile(finalValues, 90),
      insights
    });
  }
  
  return results;
}

/**
 * Run sensitivity analysis
 */
export function runSensitivityAnalysis(
  baseInputs: FinancialGoalsInputs
): SensitivityResult[] {
  return withSeededRandom(drawStructureKey(baseInputs, 500), baseInputs.seed, () => runSensitivityAnalysisImpl(baseInputs));
}

function runSensitivityAnalysisImpl(
  baseInputs: FinancialGoalsInputs
): SensitivityResult[] {
  const results: SensitivityResult[] = [];
  
  // Test withdrawal rate sensitivity
  const withdrawalRates = [0.03, 0.035, 0.04, 0.045, 0.05];
  const withdrawalResults = withdrawalRates.map(rate => {
    const inputs = {
      ...baseInputs,
      annualWithdrawal: baseInputs.initialPortfolioValue * rate,
      numberOfSimulations: 500
    };
    const sims = Array.from({ length: inputs.numberOfSimulations }, (_, i) => 
      runSingleSimulation(inputs, i)
    );
    return {
      successRate: sims.filter(s => s.success).length / sims.length,
      medianFinal: percentile(sims.map(s => s.finalValue), 50)
    };
  });
  
  results.push({
    variable: 'Withdrawal Rate',
    baseValue: baseInputs.annualWithdrawal / baseInputs.initialPortfolioValue,
    testedValues: withdrawalRates,
    successRates: withdrawalResults.map(r => r.successRate),
    medianOutcomes: withdrawalResults.map(r => r.medianFinal),
    impact: 'high'
  });
  
  // Test stock allocation sensitivity
  const stockAllocations = [40, 50, 60, 70, 80];
  const stockResults = stockAllocations.map(stocks => {
    const inputs = {
      ...baseInputs,
      startingAllocation: { 
        stocks, 
        bonds: 100 - stocks - (baseInputs.startingAllocation.cash || 0), 
        cash: baseInputs.startingAllocation.cash || 0 
      },
      numberOfSimulations: 500
    };
    const sims = Array.from({ length: inputs.numberOfSimulations }, (_, i) => 
      runSingleSimulation(inputs, i)
    );
    return {
      successRate: sims.filter(s => s.success).length / sims.length,
      medianFinal: percentile(sims.map(s => s.finalValue), 50)
    };
  });
  
  results.push({
    variable: 'Stock Allocation (%)',
    baseValue: baseInputs.startingAllocation.stocks,
    testedValues: stockAllocations,
    successRates: stockResults.map(r => r.successRate),
    medianOutcomes: stockResults.map(r => r.medianFinal),
    impact: 'medium'
  });
  
  return results;
}

/**
 * Generate recommendations based on simulation results
 */
export function generateRecommendations(
  inputs: FinancialGoalsInputs,
  successAnalysis: SuccessAnalysis,
  sequenceRisk?: SequenceRiskAnalysis
): string[] {
  const recommendations: string[] = [];
  
  // Success rate recommendations
  if (successAnalysis.successRate < 0.80) {
    recommendations.push('Consider reducing annual withdrawal by 10-15%');
    recommendations.push('Delaying retirement by 2-3 years could significantly improve success rate');
  } else if (successAnalysis.successRate < 0.90) {
    recommendations.push('Moderate success rate - consider building additional buffer');
  } else if (successAnalysis.successRate >= 0.95) {
    recommendations.push('Excellent success rate - you may be able to increase spending safely');
  }
  
  // Withdrawal rate recommendations
  // Only meaningful when today's portfolio is the retirement portfolio
  const withdrawalRate = inputs.annualWithdrawal / inputs.initialPortfolioValue;
  if (inputs.currentAge >= inputs.retirementAge && withdrawalRate > 0.04) {
    recommendations.push(`Your withdrawal rate of ${(withdrawalRate * 100).toFixed(1)}% is above the traditional 4% rule`);
  }
  
  // Allocation recommendations
  if (inputs.startingAllocation.stocks > 80) {
    recommendations.push('High equity allocation increases volatility - consider more bonds for stability');
  } else if (inputs.startingAllocation.stocks < 40) {
    recommendations.push('Low equity allocation may not keep pace with inflation long-term');
  }
  
  // Sequence risk recommendations
  if (sequenceRisk && sequenceRisk.impactScore > 50) {
    recommendations.push(...sequenceRisk.recommendations.slice(0, 2));
  }
  
  // Glide path recommendation
  if (!inputs.glidePath?.enabled) {
    recommendations.push('Consider using a glide path to reduce risk as you transition to retirement');
  }
  
  // Diversification
  if (inputs.startingAllocation.cash < 5) {
    recommendations.push('Consider holding 1-2 years of expenses in cash for emergencies');
  }
  
  return recommendations;
}

/**
 * Generate warnings based on inputs
 */
export function generateWarnings(inputs: FinancialGoalsInputs): string[] {
  const warnings: string[] = [];
  
  // Allocation validation
  const totalAllocation = inputs.startingAllocation.stocks + 
    inputs.startingAllocation.bonds + 
    inputs.startingAllocation.cash + 
    (inputs.startingAllocation.other ?? 0);
  
  if (Math.abs(totalAllocation - 100) > 0.01) {
    warnings.push(`Portfolio allocation totals ${totalAllocation.toFixed(1)}% - should be 100%`);
  }
  
  // Retirement age validation
  if (inputs.retirementAge < inputs.currentAge) {
    warnings.push('Retirement age cannot be less than current age');
  }
  
  if (inputs.retirementAge >= inputs.lifeExpectancy) {
    warnings.push('Retirement age should be less than life expectancy');
  }
  
  // Withdrawal rate warnings
  // Only meaningful when today's portfolio is the retirement portfolio
  const withdrawalRate = inputs.annualWithdrawal / inputs.initialPortfolioValue;
  if (inputs.currentAge >= inputs.retirementAge && withdrawalRate > 0.06) {
    warnings.push(`High withdrawal rate (${(withdrawalRate * 100).toFixed(1)}%) may deplete portfolio quickly`);
  }
  
  // Simulation count warnings
  if (inputs.numberOfSimulations < 1000) {
    warnings.push('Running fewer than 1000 simulations may produce less reliable results');
  }
  
  // Long horizon warning
  const horizonYears = inputs.lifeExpectancy - inputs.currentAge;
  if (horizonYears > 60) {
    warnings.push('Very long simulation horizon - results become less reliable beyond 50 years');
  }
  
  return warnings;
}

// =============================================================================
// MAIN CALCULATION FUNCTION
// =============================================================================

/**
 * Main Financial Goals calculation function
 * 
 * @param inputs - The simulation inputs
 * @returns Complete simulation results with analysis
 */
export function calculateFinancialGoals(inputs: FinancialGoalsInputs): FinancialGoalsResult {
  return withSeededRandom(drawStructureKey(inputs), inputs.seed, () => calculateFinancialGoalsImpl(inputs));
}

function calculateFinancialGoalsImpl(inputs: FinancialGoalsInputs): FinancialGoalsResult {
  const startTime = Date.now();
  
  // Validate and normalize inputs
  const warnings = generateWarnings(inputs);
  
  // Set defaults
  const normalizedInputs: FinancialGoalsInputs = {
    ...inputs,
    numberOfSimulations: inputs.numberOfSimulations || 10000,
    simulationYears: inputs.simulationYears || (inputs.lifeExpectancy - inputs.currentAge),
    inflationRate: inputs.inflationRate ?? 0.025,
    rebalancingFrequency: inputs.rebalancingFrequency || 'annually'
  };
  
  // Run simulations
  const simulations: SimulationRun[] = [];
  for (let i = 0; i < normalizedInputs.numberOfSimulations; i++) {
    simulations.push(runSingleSimulation(normalizedInputs, i));
  }
  
  // Calculate success metrics
  const successfulRuns = simulations.filter(s => s.success);
  const finalValues = simulations.map(s => s.finalValue);
  const successRate = successfulRuns.length / simulations.length;
  
  // Calculate percentiles
  const percentileOutcomes: PercentileOutcomes = {
    p5: percentile(finalValues, 5),
    p10: percentile(finalValues, 10),
    p25: percentile(finalValues, 25),
    p50: percentile(finalValues, 50),
    p75: percentile(finalValues, 75),
    p90: percentile(finalValues, 90),
    p95: percentile(finalValues, 95)
  };
  
  // Calculate yearly percentile paths
  const yearlyPercentiles: FinancialGoalsResult['yearlyPercentiles'] = [];
  for (let year = 0; year < normalizedInputs.simulationYears; year++) {
    // Depleted runs count as $0 so percentile paths are not survivor-biased
    const yearValues = simulations.map(s => s.yearlyData[year]?.portfolioValueEnd ?? 0);
    
    if (yearValues.length > 0) {
      yearlyPercentiles.push({
        year,
        age: normalizedInputs.currentAge + year,
        p10: percentile(yearValues, 10),
        p25: percentile(yearValues, 25),
        p50: percentile(yearValues, 50),
        p75: percentile(yearValues, 75),
        p90: percentile(yearValues, 90)
      });
    }
  }
  
  // Success analysis
  const failedRuns = simulations.filter(s => !s.success);
  const yearsBeforeFailure = failedRuns
    .map(s => s.yearsBeforeDepletion ?? 0)
    .filter(y => y > 0);
  
  const successAnalysis: SuccessAnalysis = {
    successRate,
    successfulRuns: successfulRuns.length,
    failedRuns: failedRuns.length,
    averageYearsBeforeFailure: yearsBeforeFailure.length > 0 
      ? mean(yearsBeforeFailure) 
      : undefined,
    medianFinalValue: percentileOutcomes.p50,
    averageFinalValue: mean(finalValues),
    percentileOutcomes
  };
  
  // Sequence risk analysis
  let sequenceRiskAnalysis: SequenceRiskAnalysis | undefined;
  if (inputs.analyzeSequenceRisk) {
    sequenceRiskAnalysis = analyzeSequenceOfReturnsRisk(
      simulations,
      Math.max(0, inputs.retirementAge - inputs.currentAge)
    );
  }
  
  // Generate recommendations
  const recommendations = generateRecommendations(
    normalizedInputs, 
    successAnalysis, 
    sequenceRiskAnalysis
  );
  
  const computeTimeMs = Date.now() - startTime;
  
  return {
    successRate,
    medianFinalValue: percentileOutcomes.p50,
    averageFinalValue: mean(finalValues),
    successAnalysis,
    percentileOutcomes,
    simulations: simulations.slice(0, 100), // Limit stored simulations
    yearlyPercentiles,
    sequenceRiskAnalysis,
    recommendations,
    warnings,
    modelUsed: normalizedInputs.simulationModel,
    simulationCount: normalizedInputs.numberOfSimulations,
    simulationYears: normalizedInputs.simulationYears,
    computeTimeMs
  };
}

// =============================================================================
// QUICK UTILITY FUNCTIONS
// =============================================================================

/**
 * Quick success probability estimate based on withdrawal rate
 */
export function quickSuccessProbability(
  withdrawalRate: number,
  stockAllocation: number,
  years: number
): number {
  // Simplified model based on Trinity Study data
  // This is an approximation for quick estimates
  
  // Base success rate for 4% rule at 60/40 for 30 years
  let baseSuccess = 0.95;
  
  // Adjust for withdrawal rate
  if (withdrawalRate <= 0.03) {
    baseSuccess = 0.99;
  } else if (withdrawalRate <= 0.035) {
    baseSuccess = 0.97;
  } else if (withdrawalRate <= 0.04) {
    baseSuccess = 0.95;
  } else if (withdrawalRate <= 0.045) {
    baseSuccess = 0.88;
  } else if (withdrawalRate <= 0.05) {
    baseSuccess = 0.78;
  } else {
    baseSuccess = 0.65;
  }
  
  // Adjust for time horizon
  if (years > 40) {
    baseSuccess -= 0.05;
  } else if (years > 30) {
    baseSuccess -= 0.02;
  } else if (years < 20) {
    baseSuccess += 0.03;
  }
  
  // Adjust for stock allocation
  if (stockAllocation < 30 || stockAllocation > 90) {
    baseSuccess -= 0.05;
  }
  
  return Math.max(0, Math.min(1, baseSuccess));
}

/**
 * Calculate required portfolio for desired income
 */
export function calculateRequiredPortfolio(
  desiredAnnualIncome: number,
  targetWithdrawalRate: number,
  yearsUntilRetirement: number,
  annualContribution: number,
  expectedReturn: number = 0.07
): number {
  // Calculate what portfolio is needed at retirement
  const portfolioAtRetirement = desiredAnnualIncome / targetWithdrawalRate;
  
  // Calculate what we need to save today
  // FV = PV * (1+r)^n + PMT * ((1+r)^n - 1) / r
  // Solve for PV
  
  const futureValueFactor = Math.pow(1 + expectedReturn, yearsUntilRetirement);
  const annuityFactor = expectedReturn === 0
    ? yearsUntilRetirement
    : (futureValueFactor - 1) / expectedReturn;
  const futureContributions = annualContribution * annuityFactor;
  
  const currentPortfolioNeeded = (portfolioAtRetirement - futureContributions) / futureValueFactor;
  
  return Math.max(0, currentPortfolioNeeded);
}

/**
 * Compare multiple financial scenarios
 */
export function compareFinancialScenarios(
  baseInputs: FinancialGoalsInputs,
  scenarios: { name: string; modifications: Partial<FinancialGoalsInputs> }[]
): LifeStageScenario[] {
  return generateLifeStageScenarios(baseInputs, scenarios);
}

/**
 * Calculate years to financial independence
 */
export function calculateYearsToFI(
  currentPortfolio: number,
  annualContribution: number,
  targetPortfolio: number,
  expectedReturn: number = 0.07
): number {
  // Using logarithm to solve for years
  // targetPortfolio = currentPortfolio * (1+r)^n + PMT * ((1+r)^n - 1) / r
  
  if (currentPortfolio >= targetPortfolio) {
    return 0;
  }
  
  // Year-by-year: first whole year the balance reaches the target
  let balance = currentPortfolio;
  for (let years = 1; years <= 100; years++) {
    balance = balance * (1 + expectedReturn) + annualContribution;
    if (balance >= targetPortfolio) {
      return years;
    }
  }
  
  return Infinity;
}
