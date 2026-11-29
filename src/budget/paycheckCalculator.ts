/**
 * Paycheck Calculator
 * 
 * Calculate take-home pay after federal, state, and FICA taxes.
 * Supports salary and hourly pay types, multiple pay frequencies,
 * pre-tax and post-tax deductions, and all 50 US states plus DC.
 *
 * State income tax uses each state's 2026 brackets, standard deduction and
 * personal exemption (see ./stateTax2026.ts for the tables, sources and the
 * simplifications: no local/city taxes, no credits beyond personal exemption
 * credits, no itemized deductions).
 * 
 * @module budget/paycheckCalculator
 * @see https://www.irs.gov/individuals/tax-withholding-estimator
 */

import {
  STATE_INCOME_TAX_RULES_2026,
  calculateStateIncomeTax2026,
} from './stateTax2026.js';
import { getDeferralLimit } from '../retirement/fourZeroOneKVsIRA.js';
import {
  calculateStatePayrollContributions2026,
  type StatePayrollContributionItem,
} from './statePayroll2026.js';

// ============================================================================
// Types
// ============================================================================

/**
 * Pay type - salary or hourly
 */
export type PayType = 'salary' | 'hourly';

/**
 * Pay frequency options
 */
export type PayFrequency = 
  | 'weekly'        // 52 paychecks/year
  | 'bi-weekly'     // 26 paychecks/year
  | 'semi-monthly'  // 24 paychecks/year
  | 'monthly';      // 12 paychecks/year

/**
 * Filing status for federal taxes
 */
export type FilingStatus = 
  | 'single'
  | 'married_jointly'
  | 'married_separately'
  | 'head_of_household';

/**
 * US States (including DC)
 */
export type USState = 
  | 'AL' | 'AK' | 'AZ' | 'AR' | 'CA' | 'CO' | 'CT' | 'DE' | 'DC' | 'FL'
  | 'GA' | 'HI' | 'ID' | 'IL' | 'IN' | 'IA' | 'KS' | 'KY' | 'LA' | 'ME'
  | 'MD' | 'MA' | 'MI' | 'MN' | 'MS' | 'MO' | 'MT' | 'NE' | 'NV' | 'NH'
  | 'NJ' | 'NM' | 'NY' | 'NC' | 'ND' | 'OH' | 'OK' | 'OR' | 'PA' | 'RI'
  | 'SC' | 'SD' | 'TN' | 'TX' | 'UT' | 'VT' | 'VA' | 'WA' | 'WV' | 'WI' | 'WY';

/**
 * Pre-tax deduction types
 */
export interface PreTaxDeductions {
  /** Traditional 401(k) contribution per paycheck */
  traditional401k?: number;
  /** 403(b) contribution per paycheck */
  traditional403b?: number;
  /** Health insurance premium per paycheck */
  healthInsurance?: number;
  /** Dental insurance premium per paycheck */
  dentalInsurance?: number;
  /** Vision insurance premium per paycheck */
  visionInsurance?: number;
  /** HSA contribution per paycheck */
  hsa?: number;
  /** FSA contribution per paycheck */
  fsa?: number;
  /** Dependent care FSA per paycheck */
  dependentCareFsa?: number;
  /** Commuter benefits per paycheck */
  commuterBenefits?: number;
  /** Other pre-tax deductions per paycheck */
  other?: number;
}

/**
 * Post-tax deduction types
 */
export interface PostTaxDeductions {
  /** Roth 401(k) contribution per paycheck */
  roth401k?: number;
  /** Roth 403(b) contribution per paycheck */
  roth403b?: number;
  /** Life insurance premium per paycheck */
  lifeInsurance?: number;
  /** Disability insurance per paycheck */
  disabilityInsurance?: number;
  /** Union dues per paycheck */
  unionDues?: number;
  /** Charitable contributions per paycheck */
  charitableContributions?: number;
  /** Wage garnishments per paycheck */
  garnishments?: number;
  /** Other post-tax deductions per paycheck */
  other?: number;
}

/**
 * Supported federal tax years
 */
export type TaxYear = 2024 | 2025 | 2026;

/**
 * Input for paycheck calculation
 */
export interface PaycheckInputs {
  /** Pay type: salary or hourly */
  payType: PayType;
  /** Annual salary (if salary type) */
  annualSalary?: number;
  /** Hourly rate (if hourly type) */
  hourlyRate?: number;
  /** Hours per week (if hourly type, default 40) */
  hoursPerWeek?: number;
  /** Pay frequency */
  payFrequency: PayFrequency;
  /** Federal filing status */
  filingStatus: FilingStatus;
  /** State of residence */
  state: USState;
  /** Number of federal allowances/dependents (for W-4) */
  federalAllowances?: number;
  /** Additional federal withholding per paycheck */
  additionalFederalWithholding?: number;
  /** Pre-tax deductions */
  preTaxDeductions?: PreTaxDeductions;
  /** Post-tax deductions */
  postTaxDeductions?: PostTaxDeductions;
  /** Year-to-date gross income: applied against the Social Security wage base and every state payroll program's cap, whatever that program's wage basis */
  ytdGrossIncome?: number;
  /** Exempt from federal tax (rare) */
  federalExempt?: boolean;
  /** Exempt from state tax */
  stateExempt?: boolean;
  /** Exempt from FICA (rare, religious exemption) */
  ficaExempt?: boolean;
  /** Federal tax year for brackets, standard deduction and FICA (default 2026) */
  taxYear?: TaxYear;
}

/**
 * Tax breakdown for a single tax type
 */
export interface TaxBreakdown {
  /** Tax name */
  name: string;
  /** Tax amount per paycheck */
  amount: number;
  /** Tax rate (effective rate on gross) */
  rate: number;
  /** Annual amount */
  annualAmount: number;
}

/**
 * Deduction breakdown
 */
export interface DeductionBreakdown {
  /** Deduction name */
  name: string;
  /** Amount per paycheck */
  amount: number;
  /** Annual amount */
  annualAmount: number;
  /** Whether it's pre-tax */
  preTax: boolean;
}

/**
 * Paycheck calculation result
 */
export interface PaycheckResult {
  // Pay period amounts
  /** Gross pay per paycheck */
  grossPay: number;
  /** Net (take-home) pay per paycheck */
  netPay: number;
  /** Total taxes per paycheck */
  totalTaxes: number;
  /** Total deductions per paycheck */
  totalDeductions: number;
  /** Total pre-tax deductions per paycheck */
  totalPreTaxDeductions: number;
  /** Total post-tax deductions per paycheck */
  totalPostTaxDeductions: number;
  
  // Annual amounts
  /** Gross annual income */
  annualGross: number;
  /** Net annual income */
  annualNet: number;
  /** Total annual taxes */
  annualTaxes: number;
  /** Total annual deductions */
  annualDeductions: number;
  
  // Tax breakdown
  /** Federal income tax */
  federalTax: TaxBreakdown;
  /** State income tax */
  stateTax: TaxBreakdown;
  /** Local income tax (if applicable) */
  localTax: TaxBreakdown;
  /** Social Security tax */
  socialSecurityTax: TaxBreakdown;
  /** Medicare tax */
  medicareTax: TaxBreakdown;
  /**
   * Additional Medicare tax as employers withhold it: 0.9% of Medicare wages
   * over $200,000 regardless of filing status. Your actual liability depends on
   * filing status (see additionalMedicareLiability) and is settled on the return.
   */
  additionalMedicareTax: TaxBreakdown;
  /** Annual Additional Medicare tax liability for the filing status ($200k single/HoH, $250k MFJ, $125k MFS thresholds) */
  additionalMedicareLiability?: number;
  /** Mandatory state employee payroll contributions (SDI/TDI, paid leave, WA Cares, OR transit tax) */
  statePayrollContributions?: TaxBreakdown;
  /** Per-program detail for statePayrollContributions */
  statePayrollContributionItems?: StatePayrollContributionItem[];
  /** Array of all tax breakdowns */
  taxBreakdown: TaxBreakdown[];
  
  // Deduction breakdown
  /** Array of all deductions */
  deductionBreakdown: DeductionBreakdown[];
  
  // Rates
  /** Effective tax rate (total taxes / gross) */
  effectiveTaxRate: number;
  /** Marginal tax rate (federal) */
  marginalFederalRate: number;
  /** Marginal tax rate (state) */
  marginalStateRate: number;
  
  // Conversion helpers
  /** Equivalent hourly rate */
  hourlyEquivalent: number;
  /** Pay periods per year */
  payPeriodsPerYear: number;
  /** Annual federal taxable income (gross − pre-tax deductions − standard deduction) */
  taxableIncome: number;
  /** Federal tax year used for the calculation */
  taxYear: TaxYear;
  /** Estimated annual state taxable income (wages − state-allowed pre-tax deductions − state standard deduction and exemptions) */
  stateTaxableIncome?: number;
  /** Oldest year among the state tax figures used (2026 unless some 2026 figures were not published) */
  stateTaxDataYear?: number;
  /** Input problems the calculation worked around, e.g. pre-tax deductions above gross pay */
  warnings?: string[];
  
  // Percentages for visualization
  /** Percentage of gross going to taxes */
  taxPercentage: number;
  /** Percentage of gross going to deductions */
  deductionPercentage: number;
  /** Percentage of gross as take-home */
  takeHomePercentage: number;
}

/**
 * Comparison of two paycheck scenarios
 */
export interface PaycheckComparison {
  scenario1: PaycheckResult;
  scenario2: PaycheckResult;
  /** Difference in net pay per paycheck */
  netPayDifference: number;
  /** Difference in annual net */
  annualNetDifference: number;
  /** Difference in total taxes */
  taxDifference: number;
  /** Percentage increase/decrease in net pay */
  netPayChangePercent: number;
}

// ============================================================================
// Constants
// ============================================================================

/**
 * Number of pay periods per year for each frequency
 */
export const PAY_PERIODS_PER_YEAR: Record<PayFrequency, number> = {
  'weekly': 52,
  'bi-weekly': 26,
  'semi-monthly': 24,
  'monthly': 12,
};

/**
 * 2024 Federal Income Tax Brackets (for taxes filed in 2025)
 */
export const FEDERAL_TAX_BRACKETS_2024: Record<FilingStatus, { min: number; max: number; rate: number }[]> = {
  'single': [
    { min: 0, max: 11600, rate: 0.10 },
    { min: 11600, max: 47150, rate: 0.12 },
    { min: 47150, max: 100525, rate: 0.22 },
    { min: 100525, max: 191950, rate: 0.24 },
    { min: 191950, max: 243725, rate: 0.32 },
    { min: 243725, max: 609350, rate: 0.35 },
    { min: 609350, max: Infinity, rate: 0.37 },
  ],
  'married_jointly': [
    { min: 0, max: 23200, rate: 0.10 },
    { min: 23200, max: 94300, rate: 0.12 },
    { min: 94300, max: 201050, rate: 0.22 },
    { min: 201050, max: 383900, rate: 0.24 },
    { min: 383900, max: 487450, rate: 0.32 },
    { min: 487450, max: 731200, rate: 0.35 },
    { min: 731200, max: Infinity, rate: 0.37 },
  ],
  'married_separately': [
    { min: 0, max: 11600, rate: 0.10 },
    { min: 11600, max: 47150, rate: 0.12 },
    { min: 47150, max: 100525, rate: 0.22 },
    { min: 100525, max: 191950, rate: 0.24 },
    { min: 191950, max: 243725, rate: 0.32 },
    { min: 243725, max: 365600, rate: 0.35 },
    { min: 365600, max: Infinity, rate: 0.37 },
  ],
  'head_of_household': [
    { min: 0, max: 16550, rate: 0.10 },
    { min: 16550, max: 63100, rate: 0.12 },
    { min: 63100, max: 100500, rate: 0.22 },
    { min: 100500, max: 191950, rate: 0.24 },
    { min: 191950, max: 243700, rate: 0.32 },
    { min: 243700, max: 609350, rate: 0.35 },
    { min: 609350, max: Infinity, rate: 0.37 },
  ],
};

/**
 * 2024 Standard deductions by filing status
 */
export const STANDARD_DEDUCTIONS_2024: Record<FilingStatus, number> = {
  'single': 14600,
  'married_jointly': 29200,
  'married_separately': 14600,
  'head_of_household': 21900,
};

/**
 * 2024 FICA tax rates and limits
 */
export const FICA_2024 = {
  /** Social Security rate (employee portion) */
  socialSecurityRate: 0.062,
  /** Social Security wage base limit */
  socialSecurityLimit: 168600,
  /** Medicare rate (employee portion) */
  medicareRate: 0.0145,
  /** Additional Medicare rate (0.9% on wages above threshold) */
  additionalMedicareRate: 0.009,
  /** Additional Medicare threshold - Single/HoH */
  additionalMedicareThresholdSingle: 200000,
  /** Additional Medicare threshold - Married Jointly */
  additionalMedicareThresholdJoint: 250000,
  /** Additional Medicare threshold - Married Separately */
  additionalMedicareThresholdSeparate: 125000,
};

/**
 * 2025 Federal Income Tax Brackets (for taxes filed in 2026)
 */
export const FEDERAL_TAX_BRACKETS_2025: Record<FilingStatus, { min: number; max: number; rate: number }[]> = {
  'single': [
    { min: 0, max: 11925, rate: 0.10 },
    { min: 11925, max: 48475, rate: 0.12 },
    { min: 48475, max: 103350, rate: 0.22 },
    { min: 103350, max: 197300, rate: 0.24 },
    { min: 197300, max: 250525, rate: 0.32 },
    { min: 250525, max: 626350, rate: 0.35 },
    { min: 626350, max: Infinity, rate: 0.37 },
  ],
  'married_jointly': [
    { min: 0, max: 23850, rate: 0.10 },
    { min: 23850, max: 96950, rate: 0.12 },
    { min: 96950, max: 206700, rate: 0.22 },
    { min: 206700, max: 394600, rate: 0.24 },
    { min: 394600, max: 501050, rate: 0.32 },
    { min: 501050, max: 751600, rate: 0.35 },
    { min: 751600, max: Infinity, rate: 0.37 },
  ],
  'married_separately': [
    { min: 0, max: 11925, rate: 0.10 },
    { min: 11925, max: 48475, rate: 0.12 },
    { min: 48475, max: 103350, rate: 0.22 },
    { min: 103350, max: 197300, rate: 0.24 },
    { min: 197300, max: 250525, rate: 0.32 },
    { min: 250525, max: 375800, rate: 0.35 },
    { min: 375800, max: Infinity, rate: 0.37 },
  ],
  'head_of_household': [
    { min: 0, max: 17000, rate: 0.10 },
    { min: 17000, max: 64850, rate: 0.12 },
    { min: 64850, max: 103350, rate: 0.22 },
    { min: 103350, max: 197300, rate: 0.24 },
    { min: 197300, max: 250500, rate: 0.32 },
    { min: 250500, max: 626350, rate: 0.35 },
    { min: 626350, max: Infinity, rate: 0.37 },
  ],
};

/**
 * 2025 Standard deductions by filing status
 */
export const STANDARD_DEDUCTIONS_2025: Record<FilingStatus, number> = {
  // As amended by the One Big Beautiful Bill Act (Rev. Proc. 2025-32 § 3.01)
  'single': 15750,
  'married_jointly': 31500,
  'married_separately': 15750,
  'head_of_household': 23625,
};

/**
 * 2025 FICA tax rates and limits
 */
export const FICA_2025 = {
  socialSecurityRate: 0.062,
  socialSecurityLimit: 176100,
  medicareRate: 0.0145,
  additionalMedicareRate: 0.009,
  additionalMedicareThresholdSingle: 200000,
  additionalMedicareThresholdJoint: 250000,
  additionalMedicareThresholdSeparate: 125000,
};

/**
 * 2026 Federal Income Tax Brackets (Rev. Proc. 2025-32 § 4.01)
 */
export const FEDERAL_TAX_BRACKETS_2026: Record<FilingStatus, { min: number; max: number; rate: number }[]> = {
  'single': [
    { min: 0, max: 12400, rate: 0.10 },
    { min: 12400, max: 50400, rate: 0.12 },
    { min: 50400, max: 105700, rate: 0.22 },
    { min: 105700, max: 201775, rate: 0.24 },
    { min: 201775, max: 256225, rate: 0.32 },
    { min: 256225, max: 640600, rate: 0.35 },
    { min: 640600, max: Infinity, rate: 0.37 },
  ],
  'married_jointly': [
    { min: 0, max: 24800, rate: 0.10 },
    { min: 24800, max: 100800, rate: 0.12 },
    { min: 100800, max: 211400, rate: 0.22 },
    { min: 211400, max: 403550, rate: 0.24 },
    { min: 403550, max: 512450, rate: 0.32 },
    { min: 512450, max: 768700, rate: 0.35 },
    { min: 768700, max: Infinity, rate: 0.37 },
  ],
  'married_separately': [
    { min: 0, max: 12400, rate: 0.10 },
    { min: 12400, max: 50400, rate: 0.12 },
    { min: 50400, max: 105700, rate: 0.22 },
    { min: 105700, max: 201775, rate: 0.24 },
    { min: 201775, max: 256225, rate: 0.32 },
    { min: 256225, max: 384350, rate: 0.35 },
    { min: 384350, max: Infinity, rate: 0.37 },
  ],
  'head_of_household': [
    { min: 0, max: 17700, rate: 0.10 },
    { min: 17700, max: 67450, rate: 0.12 },
    { min: 67450, max: 105700, rate: 0.22 },
    { min: 105700, max: 201750, rate: 0.24 },
    { min: 201750, max: 256200, rate: 0.32 },
    { min: 256200, max: 640600, rate: 0.35 },
    { min: 640600, max: Infinity, rate: 0.37 },
  ],
};

/**
 * 2026 Standard deductions by filing status (Rev. Proc. 2025-32 § 4.14)
 */
export const STANDARD_DEDUCTIONS_2026: Record<FilingStatus, number> = {
  'single': 16100,
  'married_jointly': 32200,
  'married_separately': 16100,
  'head_of_household': 24150,
};

/**
 * 2026 FICA tax rates and limits (SSA 2026 wage base $184,500)
 */
export const FICA_2026 = {
  socialSecurityRate: 0.062,
  socialSecurityLimit: 184500,
  medicareRate: 0.0145,
  additionalMedicareRate: 0.009,
  additionalMedicareThresholdSingle: 200000,
  additionalMedicareThresholdJoint: 250000,
  additionalMedicareThresholdSeparate: 125000,
};

function getFederalBrackets(taxYear: TaxYear) {
  if (taxYear === 2024) return FEDERAL_TAX_BRACKETS_2024;
  if (taxYear === 2025) return FEDERAL_TAX_BRACKETS_2025;
  return FEDERAL_TAX_BRACKETS_2026;
}

function getStandardDeductions(taxYear: TaxYear) {
  if (taxYear === 2024) return STANDARD_DEDUCTIONS_2024;
  if (taxYear === 2025) return STANDARD_DEDUCTIONS_2025;
  return STANDARD_DEDUCTIONS_2026;
}

function getFica(taxYear: TaxYear) {
  if (taxYear === 2024) return FICA_2024;
  if (taxYear === 2025) return FICA_2025;
  return FICA_2026;
}

/**
 * State income tax summary by state, derived from the 2026 state tables in
 * ./stateTax2026.ts (STATE_INCOME_TAX_RULES_2026).
 * - `flatRate`: the single non-zero rate for flat-tax states (Massachusetts:
 *   5%, with its 4% surtax shown in `topRate`)
 * - `topRate`: highest marginal rate (single filer)
 * - `brackets`: single-filer brackets
 * States with no tax on wages: AK, FL, NV, NH, SD, TN, TX, WA, WY.
 */
export const STATE_TAX_INFO: Record<USState, { 
  hasIncomeTax: boolean; 
  flatRate?: number; 
  topRate?: number;
  brackets?: { min: number; max: number; rate: number }[];
}> = Object.fromEntries(
  (Object.keys(STATE_INCOME_TAX_RULES_2026) as USState[]).map((code) => {
    const rule = STATE_INCOME_TAX_RULES_2026[code];
    if (rule.type === 'none' || !rule.brackets) return [code, { hasIncomeTax: false }];
    const single = rule.brackets.single;
    const brackets = single.map((br, i) => ({
      min: br.min,
      max: single[i + 1]?.min ?? Infinity,
      rate: br.rate,
    }));
    const positiveRates = single.map((br) => br.rate).filter((r) => r > 0);
    const topRate = Math.max(...positiveRates);
    const flatRate = rule.type === 'flat' ? Math.min(...positiveRates) : undefined;
    return [code, { hasIncomeTax: true, flatRate, topRate, brackets }];
  })
) as Record<USState, { hasIncomeTax: boolean; flatRate?: number; topRate?: number; brackets?: { min: number; max: number; rate: number }[] }>;

/**
 * States with no income tax
 */
export const NO_INCOME_TAX_STATES: USState[] = ['AK', 'FL', 'NV', 'NH', 'SD', 'TN', 'TX', 'WA', 'WY'];

/**
 * State full names
 */
export const STATE_NAMES: Record<USState, string> = {
  'AL': 'Alabama', 'AK': 'Alaska', 'AZ': 'Arizona', 'AR': 'Arkansas',
  'CA': 'California', 'CO': 'Colorado', 'CT': 'Connecticut', 'DE': 'Delaware',
  'DC': 'District of Columbia', 'FL': 'Florida', 'GA': 'Georgia', 'HI': 'Hawaii',
  'ID': 'Idaho', 'IL': 'Illinois', 'IN': 'Indiana', 'IA': 'Iowa',
  'KS': 'Kansas', 'KY': 'Kentucky', 'LA': 'Louisiana', 'ME': 'Maine',
  'MD': 'Maryland', 'MA': 'Massachusetts', 'MI': 'Michigan', 'MN': 'Minnesota',
  'MS': 'Mississippi', 'MO': 'Missouri', 'MT': 'Montana', 'NE': 'Nebraska',
  'NV': 'Nevada', 'NH': 'New Hampshire', 'NJ': 'New Jersey', 'NM': 'New Mexico',
  'NY': 'New York', 'NC': 'North Carolina', 'ND': 'North Dakota', 'OH': 'Ohio',
  'OK': 'Oklahoma', 'OR': 'Oregon', 'PA': 'Pennsylvania', 'RI': 'Rhode Island',
  'SC': 'South Carolina', 'SD': 'South Dakota', 'TN': 'Tennessee', 'TX': 'Texas',
  'UT': 'Utah', 'VT': 'Vermont', 'VA': 'Virginia', 'WA': 'Washington',
  'WV': 'West Virginia', 'WI': 'Wisconsin', 'WY': 'Wyoming',
};

// ============================================================================
// Helper Functions
// ============================================================================

/**
 * Hours per week for hourly pay: an explicit 0 means $0; missing or non-finite
 * values fall back to 40.
 */
function resolveHoursPerWeek(hoursPerWeek: number | undefined): number {
  return typeof hoursPerWeek === 'number' && Number.isFinite(hoursPerWeek) ? hoursPerWeek : 40;
}

const FILING_STATUSES: FilingStatus[] = ['single', 'married_jointly', 'married_separately', 'head_of_household'];

/**
 * Calculate annual gross income from inputs
 */
export function calculateAnnualGross(inputs: PaycheckInputs): number {
  if (inputs.payType === 'salary') {
    return inputs.annualSalary || 0;
  } else {
    const hourlyRate = inputs.hourlyRate || 0;
    return hourlyRate * resolveHoursPerWeek(inputs.hoursPerWeek) * 52;
  }
}

/**
 * Calculate federal income tax using progressive brackets
 */
export function calculateFederalTax(
  taxableIncome: number,
  filingStatus: FilingStatus,
  taxYear: TaxYear = 2026
): { tax: number; marginalRate: number } {
  const brackets = getFederalBrackets(taxYear)[filingStatus];
  
  let tax = 0;
  let marginalRate = 0;
  
  for (const bracket of brackets) {
    if (taxableIncome <= bracket.min) {
      break;
    }
    
    const taxableInBracket = Math.min(taxableIncome, bracket.max) - bracket.min;
    if (taxableInBracket > 0) {
      tax += taxableInBracket * bracket.rate;
      marginalRate = bracket.rate;
    }
  }
  
  return { tax: Math.max(0, tax), marginalRate };
}

/**
 * Calculate Social Security tax
 */
export function calculateSocialSecurityTax(
  annualGross: number,
  ytdGrossIncome: number = 0,
  taxYear: TaxYear = 2026
): number {
  const fica = getFica(taxYear);
  const limit = fica.socialSecurityLimit;
  
  // Already earned up to the limit this year?
  if (ytdGrossIncome >= limit) {
    return 0;
  }
  
  // Calculate taxable amount up to the limit
  const taxableAmount = Math.min(annualGross, limit - ytdGrossIncome);
  return taxableAmount * fica.socialSecurityRate;
}

/**
 * Calculate Medicare tax (including additional Medicare tax if applicable)
 */
export function calculateMedicareTax(
  annualGross: number,
  filingStatus: FilingStatus,
  taxYear: TaxYear = 2026
): { baseTax: number; additionalTax: number } {
  const fica = getFica(taxYear);
  
  // Base Medicare tax on all wages
  const baseTax = annualGross * fica.medicareRate;
  
  // Additional Medicare tax threshold based on filing status
  let threshold: number;
  switch (filingStatus) {
    case 'married_jointly':
      threshold = fica.additionalMedicareThresholdJoint;
      break;
    case 'married_separately':
      threshold = fica.additionalMedicareThresholdSeparate;
      break;
    default:
      threshold = fica.additionalMedicareThresholdSingle;
  }
  
  // Additional Medicare tax on wages above threshold
  const additionalTax = annualGross > threshold
    ? (annualGross - threshold) * fica.additionalMedicareRate
    : 0;
  
  return { baseTax, additionalTax };
}

/**
 * Sum all pre-tax deductions per paycheck
 */
export function sumPreTaxDeductions(deductions?: PreTaxDeductions): number {
  if (!deductions) return 0;
  
  return (
    (deductions.traditional401k || 0) +
    (deductions.traditional403b || 0) +
    (deductions.healthInsurance || 0) +
    (deductions.dentalInsurance || 0) +
    (deductions.visionInsurance || 0) +
    (deductions.hsa || 0) +
    (deductions.fsa || 0) +
    (deductions.dependentCareFsa || 0) +
    (deductions.commuterBenefits || 0) +
    (deductions.other || 0)
  );
}

/**
 * Sum all post-tax deductions per paycheck
 */
export function sumPostTaxDeductions(deductions?: PostTaxDeductions): number {
  if (!deductions) return 0;
  
  return (
    (deductions.roth401k || 0) +
    (deductions.roth403b || 0) +
    (deductions.lifeInsurance || 0) +
    (deductions.disabilityInsurance || 0) +
    (deductions.unionDues || 0) +
    (deductions.charitableContributions || 0) +
    (deductions.garnishments || 0) +
    (deductions.other || 0)
  );
}

/**
 * Build deduction breakdown array
 */
function buildDeductionBreakdown(
  preTax?: PreTaxDeductions,
  postTax?: PostTaxDeductions,
  payPeriods: number = 1
): DeductionBreakdown[] {
  const breakdown: DeductionBreakdown[] = [];
  
  if (preTax) {
    if (preTax.traditional401k) breakdown.push({ name: '401(k)', amount: preTax.traditional401k, annualAmount: preTax.traditional401k * payPeriods, preTax: true });
    if (preTax.traditional403b) breakdown.push({ name: '403(b)', amount: preTax.traditional403b, annualAmount: preTax.traditional403b * payPeriods, preTax: true });
    if (preTax.healthInsurance) breakdown.push({ name: 'Health Insurance', amount: preTax.healthInsurance, annualAmount: preTax.healthInsurance * payPeriods, preTax: true });
    if (preTax.dentalInsurance) breakdown.push({ name: 'Dental Insurance', amount: preTax.dentalInsurance, annualAmount: preTax.dentalInsurance * payPeriods, preTax: true });
    if (preTax.visionInsurance) breakdown.push({ name: 'Vision Insurance', amount: preTax.visionInsurance, annualAmount: preTax.visionInsurance * payPeriods, preTax: true });
    if (preTax.hsa) breakdown.push({ name: 'HSA', amount: preTax.hsa, annualAmount: preTax.hsa * payPeriods, preTax: true });
    if (preTax.fsa) breakdown.push({ name: 'FSA', amount: preTax.fsa, annualAmount: preTax.fsa * payPeriods, preTax: true });
    if (preTax.dependentCareFsa) breakdown.push({ name: 'Dependent Care FSA', amount: preTax.dependentCareFsa, annualAmount: preTax.dependentCareFsa * payPeriods, preTax: true });
    if (preTax.commuterBenefits) breakdown.push({ name: 'Commuter Benefits', amount: preTax.commuterBenefits, annualAmount: preTax.commuterBenefits * payPeriods, preTax: true });
    if (preTax.other) breakdown.push({ name: 'Other Pre-Tax', amount: preTax.other, annualAmount: preTax.other * payPeriods, preTax: true });
  }
  
  if (postTax) {
    if (postTax.roth401k) breakdown.push({ name: 'Roth 401(k)', amount: postTax.roth401k, annualAmount: postTax.roth401k * payPeriods, preTax: false });
    if (postTax.roth403b) breakdown.push({ name: 'Roth 403(b)', amount: postTax.roth403b, annualAmount: postTax.roth403b * payPeriods, preTax: false });
    if (postTax.lifeInsurance) breakdown.push({ name: 'Life Insurance', amount: postTax.lifeInsurance, annualAmount: postTax.lifeInsurance * payPeriods, preTax: false });
    if (postTax.disabilityInsurance) breakdown.push({ name: 'Disability Insurance', amount: postTax.disabilityInsurance, annualAmount: postTax.disabilityInsurance * payPeriods, preTax: false });
    if (postTax.unionDues) breakdown.push({ name: 'Union Dues', amount: postTax.unionDues, annualAmount: postTax.unionDues * payPeriods, preTax: false });
    if (postTax.charitableContributions) breakdown.push({ name: 'Charitable Contributions', amount: postTax.charitableContributions, annualAmount: postTax.charitableContributions * payPeriods, preTax: false });
    if (postTax.garnishments) breakdown.push({ name: 'Garnishments', amount: postTax.garnishments, annualAmount: postTax.garnishments * payPeriods, preTax: false });
    if (postTax.other) breakdown.push({ name: 'Other Post-Tax', amount: postTax.other, annualAmount: postTax.other * payPeriods, preTax: false });
  }
  
  return breakdown;
}

// ============================================================================
// Main Calculator Functions
// ============================================================================

/**
 * Calculate paycheck details including all taxes and deductions
 * 
 * @param inputs - Paycheck calculation inputs
 * @returns Complete paycheck breakdown
 * 
 * @example
 * ```typescript
 * const result = calculatePaycheck({
 *   payType: 'salary',
 *   annualSalary: 75000,
 *   payFrequency: 'bi-weekly',
 *   filingStatus: 'single',
 *   state: 'CA',
 *   preTaxDeductions: {
 *     traditional401k: 200,
 *     healthInsurance: 150
 *   }
 * });
 * 
 * console.log(result.netPay);        // Take-home per paycheck
 * console.log(result.effectiveTaxRate); // Total tax rate
 * ```
 */
export function calculatePaycheck(inputs: PaycheckInputs): PaycheckResult {
  if (!FILING_STATUSES.includes(inputs.filingStatus)) {
    throw new Error(`Unsupported filing status: ${String(inputs.filingStatus)}`);
  }
  if (!Object.prototype.hasOwnProperty.call(PAY_PERIODS_PER_YEAR, inputs.payFrequency)) {
    throw new Error(`Unsupported pay frequency: ${String(inputs.payFrequency)}`);
  }
  const taxYear: TaxYear = inputs.taxYear ?? 2026;
  const payPeriods = PAY_PERIODS_PER_YEAR[inputs.payFrequency];
  const annualGross = calculateAnnualGross(inputs);
  const grossPerPaycheck = annualGross / payPeriods;
  
  // Calculate pre-tax deductions
  const preTaxDeductionsPerPaycheck = sumPreTaxDeductions(inputs.preTaxDeductions);
  const annualPreTaxDeductions = preTaxDeductionsPerPaycheck * payPeriods;
  
  // Taxable income (gross minus pre-tax deductions and standard deduction)
  const standardDeduction = getStandardDeductions(taxYear)[inputs.filingStatus];
  const taxableIncome = Math.max(0, annualGross - annualPreTaxDeductions - standardDeduction);
  
  // Calculate federal tax
  let federalTaxAnnual = 0;
  let marginalFederalRate = 0;
  if (!inputs.federalExempt) {
    const federal = calculateFederalTax(taxableIncome, inputs.filingStatus, taxYear);
    federalTaxAnnual = federal.tax;
    marginalFederalRate = federal.marginalRate;
  }
  
  // Calculate state tax from wages with the state's own deductions and
  // exemptions (2026 state tables regardless of the federal taxYear)
  const pre = inputs.preTaxDeductions ?? {};
  let stateTaxAnnual = 0;
  let marginalStateRate = 0;
  let stateTaxableIncome = 0;
  let stateTaxDataYear: number | undefined;
  if (!inputs.stateExempt) {
    const state = calculateStateIncomeTax2026(inputs.state, inputs.filingStatus, annualGross, {
      traditional401k: (pre.traditional401k || 0) * payPeriods,
      traditional403b: (pre.traditional403b || 0) * payPeriods,
      hsa: (pre.hsa || 0) * payPeriods,
      commuterBenefits: (pre.commuterBenefits || 0) * payPeriods,
      other: Math.max(0, annualPreTaxDeductions -
        ((pre.traditional401k || 0) + (pre.traditional403b || 0) + (pre.hsa || 0) + (pre.commuterBenefits || 0)) * payPeriods),
    });
    stateTaxAnnual = state.tax;
    marginalStateRate = state.marginalRate;
    stateTaxableIncome = state.taxableIncome;
    stateTaxDataYear = state.dataYear;
  }

  const warnings: string[] = [];
  if (annualPreTaxDeductions > annualGross) {
    warnings.push('Pre-tax deductions are larger than gross pay, so take-home pay is negative. Check the per-paycheck amounts.');
  }
  // Elective deferrals (traditional + Roth 401(k)/403(b)) against the 2026
  // employee limit (only checked for taxYear 2026, the year the limits are for);
  // age is unknown, so catch-up limits are mentioned, not applied
  const annualDeferrals = ((pre.traditional401k || 0) + (pre.traditional403b || 0) +
    (inputs.postTaxDeductions?.roth401k || 0) + (inputs.postTaxDeductions?.roth403b || 0)) * payPeriods;
  const fmtUsd = (n: number): string => `$${Math.round(n).toLocaleString('en-US')}`;
  if (taxYear === 2026 && annualDeferrals > getDeferralLimit()) {
    warnings.push(
      `401(k)/403(b) contributions total ${fmtUsd(annualDeferrals)} a year, above the 2026 employee limit of ` +
      `${fmtUsd(getDeferralLimit())} (${fmtUsd(getDeferralLimit(50))} at age 50+, ${fmtUsd(getDeferralLimit(60))} at ages 60–63).`
    );
  }
  
  // Calculate FICA taxes (on gross, not taxable income)
  // Traditional 401(k)/403(b) deferrals reduce income-tax wages but are still
  // subject to Social Security and Medicare (IRC §3121(v)(1)(A)); Section 125
  // cafeteria-plan items (health/dental/vision, HSA, FSA) and commuter benefits do reduce FICA wages.
  const annualRetirementDeferrals =
    ((inputs.preTaxDeductions?.traditional401k || 0) + (inputs.preTaxDeductions?.traditional403b || 0)) * payPeriods;
  const ficaGross = Math.max(0, annualGross - annualPreTaxDeductions + annualRetirementDeferrals);
  let socialSecurityAnnual = 0;
  let medicareAnnual = 0;
  let additionalMedicareAnnual = 0;
  let additionalMedicareLiability = 0;
  
  if (!inputs.ficaExempt) {
    socialSecurityAnnual = calculateSocialSecurityTax(ficaGross, inputs.ytdGrossIncome || 0, taxYear);
    const medicare = calculateMedicareTax(ficaGross, inputs.filingStatus, taxYear);
    medicareAnnual = medicare.baseTax;
    additionalMedicareLiability = medicare.additionalTax;
    // Employers withhold 0.9% on Medicare wages over $200,000 regardless of
    // filing status (IRC §3102(f)); the paycheck reflects withholding.
    const fica = getFica(taxYear);
    additionalMedicareAnnual = Math.max(0, ficaGross - fica.additionalMedicareThresholdSingle) * fica.additionalMedicareRate;
  }

  // Mandatory state employee payroll contributions for the WORK state (this
  // calculator assumes the selected state is both work and residence state).
  // Each program picks its own wage definition; year-to-date wages use up
  // annual caps the same way they do for Social Security. Unknown state codes
  // contribute nothing here; the state income tax step above rejects them
  // unless the user is state-exempt.
  const payroll = Object.prototype.hasOwnProperty.call(STATE_INCOME_TAX_RULES_2026, inputs.state)
    ? calculateStatePayrollContributions2026(
        inputs.state,
        {
          fica: ficaGross,
          gross: annualGross,
          incomeTax: Math.max(0, annualGross - annualPreTaxDeductions),
        },
        inputs.ytdGrossIncome || 0
      )
    : { total: 0, items: [] };
  const statePayrollAnnual = payroll.total;
  
  // Calculate post-tax deductions
  const postTaxDeductionsPerPaycheck = sumPostTaxDeductions(inputs.postTaxDeductions);
  const annualPostTaxDeductions = postTaxDeductionsPerPaycheck * payPeriods;
  
  // Total taxes
  const totalAnnualTaxes = federalTaxAnnual + stateTaxAnnual + socialSecurityAnnual + medicareAnnual + additionalMedicareAnnual + statePayrollAnnual;
  
  // Total deductions
  const totalAnnualDeductions = annualPreTaxDeductions + annualPostTaxDeductions;
  
  // Net pay
  const annualNet = annualGross - totalAnnualTaxes - totalAnnualDeductions;
  const netPerPaycheck = annualNet / payPeriods;
  
  // Build tax breakdown
  const federalTax: TaxBreakdown = {
    name: 'Federal Income Tax',
    amount: federalTaxAnnual / payPeriods,
    rate: annualGross > 0 ? federalTaxAnnual / annualGross : 0,
    annualAmount: federalTaxAnnual,
  };
  
  const stateTax: TaxBreakdown = {
    name: `State Income Tax (${inputs.state})`,
    amount: stateTaxAnnual / payPeriods,
    rate: annualGross > 0 ? stateTaxAnnual / annualGross : 0,
    annualAmount: stateTaxAnnual,
  };
  
  const localTax: TaxBreakdown = {
    name: 'Local Tax',
    amount: 0,
    rate: 0,
    annualAmount: 0,
  };
  
  const socialSecurityTax: TaxBreakdown = {
    name: 'Social Security',
    amount: socialSecurityAnnual / payPeriods,
    rate: annualGross > 0 ? socialSecurityAnnual / annualGross : 0,
    annualAmount: socialSecurityAnnual,
  };
  
  const medicareTax: TaxBreakdown = {
    name: 'Medicare',
    amount: medicareAnnual / payPeriods,
    rate: annualGross > 0 ? medicareAnnual / annualGross : 0,
    annualAmount: medicareAnnual,
  };
  
  const statePayrollContributions: TaxBreakdown = {
    name: `State Payroll Contributions (${inputs.state})`,
    amount: statePayrollAnnual / payPeriods,
    rate: annualGross > 0 ? statePayrollAnnual / annualGross : 0,
    annualAmount: statePayrollAnnual,
  };

  const additionalMedicareTax: TaxBreakdown = {
    name: 'Additional Medicare',
    amount: additionalMedicareAnnual / payPeriods,
    rate: annualGross > 0 ? additionalMedicareAnnual / annualGross : 0,
    annualAmount: additionalMedicareAnnual,
  };
  
  // Build arrays
  const taxBreakdown: TaxBreakdown[] = [
    federalTax,
    stateTax,
    socialSecurityTax,
    medicareTax,
  ];
  if (additionalMedicareAnnual > 0) {
    taxBreakdown.push(additionalMedicareTax);
  }
  if (statePayrollAnnual > 0) {
    taxBreakdown.push(statePayrollContributions);
  }
  
  const deductionBreakdown = buildDeductionBreakdown(
    inputs.preTaxDeductions,
    inputs.postTaxDeductions,
    payPeriods
  );
  
  // Calculate rates and percentages
  const effectiveTaxRate = annualGross > 0 ? totalAnnualTaxes / annualGross : 0;
  const taxPercentage = annualGross > 0 ? (totalAnnualTaxes / annualGross) * 100 : 0;
  const deductionPercentage = annualGross > 0 ? (totalAnnualDeductions / annualGross) * 100 : 0;
  const takeHomePercentage = annualGross > 0 ? (annualNet / annualGross) * 100 : 0;
  
  // Net hourly equivalent: hours actually worked for hourly pay, otherwise
  // 2080 hours/year (40 hrs × 52 weeks)
  const annualHours = inputs.payType === 'hourly' ? resolveHoursPerWeek(inputs.hoursPerWeek) * 52 : 2080;
  const hourlyEquivalent = annualHours > 0 ? annualNet / annualHours : 0;
  
  return {
    // Pay period amounts
    grossPay: grossPerPaycheck,
    netPay: netPerPaycheck,
    totalTaxes: totalAnnualTaxes / payPeriods,
    totalDeductions: totalAnnualDeductions / payPeriods,
    totalPreTaxDeductions: preTaxDeductionsPerPaycheck,
    totalPostTaxDeductions: postTaxDeductionsPerPaycheck,
    
    // Annual amounts
    annualGross,
    annualNet,
    annualTaxes: totalAnnualTaxes,
    annualDeductions: totalAnnualDeductions,
    
    // Tax breakdown
    federalTax,
    stateTax,
    localTax,
    socialSecurityTax,
    medicareTax,
    additionalMedicareTax,
    additionalMedicareLiability,
    statePayrollContributions,
    statePayrollContributionItems: payroll.items,
    taxBreakdown,
    
    // Deduction breakdown
    deductionBreakdown,
    
    // Rates
    effectiveTaxRate,
    marginalFederalRate,
    marginalStateRate,
    
    // Conversion helpers
    hourlyEquivalent,
    payPeriodsPerYear: payPeriods,
    taxableIncome,
    taxYear,
    stateTaxableIncome,
    stateTaxDataYear,
    ...(warnings.length > 0 ? { warnings } : {}),
    
    // Percentages
    taxPercentage,
    deductionPercentage,
    takeHomePercentage,
  };
}

/**
 * Quick paycheck calculation with minimal inputs
 * 
 * @param annualSalary - Annual salary
 * @param state - State of residence
 * @param filingStatus - Filing status (default: single)
 * @param payFrequency - Pay frequency (default: bi-weekly)
 * @returns Simplified paycheck result
 */
export function quickPaycheckEstimate(
  annualSalary: number,
  state: USState,
  filingStatus: FilingStatus = 'single',
  payFrequency: PayFrequency = 'bi-weekly'
): PaycheckResult {
  return calculatePaycheck({
    payType: 'salary',
    annualSalary,
    payFrequency,
    filingStatus,
    state,
  });
}

/**
 * Convert hourly rate to annual salary
 * 
 * @param hourlyRate - Hourly rate
 * @param hoursPerWeek - Hours worked per week (default: 40)
 * @returns Annual salary
 */
export function hourlyToAnnual(hourlyRate: number, hoursPerWeek: number = 40): number {
  return hourlyRate * hoursPerWeek * 52;
}

/**
 * Convert annual salary to hourly rate
 * 
 * @param annualSalary - Annual salary
 * @param hoursPerWeek - Hours worked per week (default: 40)
 * @returns Hourly rate
 */
export function annualToHourly(annualSalary: number, hoursPerWeek: number = 40): number {
  return annualSalary / (hoursPerWeek * 52);
}

/**
 * Compare two paycheck scenarios
 * 
 * @param scenario1Inputs - First scenario inputs
 * @param scenario2Inputs - Second scenario inputs
 * @returns Comparison results
 * 
 * @example
 * ```typescript
 * const comparison = comparePaychecks(
 *   { payType: 'salary', annualSalary: 75000, ... },
 *   { payType: 'salary', annualSalary: 85000, ... }
 * );
 * console.log(comparison.annualNetDifference); // Increase in take-home
 * ```
 */
export function comparePaychecks(
  scenario1Inputs: PaycheckInputs,
  scenario2Inputs: PaycheckInputs
): PaycheckComparison {
  const scenario1 = calculatePaycheck(scenario1Inputs);
  const scenario2 = calculatePaycheck(scenario2Inputs);
  
  const netPayDifference = scenario2.netPay - scenario1.netPay;
  const annualNetDifference = scenario2.annualNet - scenario1.annualNet;
  const taxDifference = scenario2.annualTaxes - scenario1.annualTaxes;
  const netPayChangePercent = scenario1.netPay > 0 
    ? (netPayDifference / scenario1.netPay) * 100 
    : 0;
  
  return {
    scenario1,
    scenario2,
    netPayDifference,
    annualNetDifference,
    taxDifference,
    netPayChangePercent,
  };
}

/**
 * Compare take-home pay across multiple states
 * 
 * @param baseInputs - Base paycheck inputs (state will be overridden)
 * @param states - Array of states to compare
 * @returns Array of results sorted by net pay (highest first)
 */
export function compareStates(
  baseInputs: Omit<PaycheckInputs, 'state'>,
  states: USState[]
): { state: USState; stateName: string; result: PaycheckResult }[] {
  const results = states.map((state) => ({
    state,
    stateName: STATE_NAMES[state],
    result: calculatePaycheck({ ...baseInputs, state }),
  }));
  
  // Sort by net pay (highest first)
  return results.sort((a, b) => b.result.netPay - a.result.netPay);
}

/**
 * Get the federal tax bracket for a given taxable income
 * 
 * @param taxableIncome - Taxable income
 * @param filingStatus - Filing status
 * @param taxYear - Tax year
 * @returns Current and next bracket information
 */
export function getTaxBracketInfo(
  taxableIncome: number,
  filingStatus: FilingStatus,
  taxYear: TaxYear = 2026
): {
  currentBracket: { rate: number; min: number; max: number };
  nextBracket: { rate: number; min: number; max: number } | null;
  incomeUntilNextBracket: number;
} {
  const brackets = getFederalBrackets(taxYear)[filingStatus];
  
  let currentBracket = brackets[0]!;
  let nextBracket: typeof currentBracket | null = null;
  
  for (let i = 0; i < brackets.length; i++) {
    const bracket = brackets[i]!;
    if (taxableIncome >= bracket.min && taxableIncome < bracket.max) {
      currentBracket = bracket;
      nextBracket = brackets[i + 1] || null;
      break;
    }
    if (taxableIncome >= bracket.max && i === brackets.length - 1) {
      currentBracket = bracket;
      nextBracket = null;
    }
  }
  
  const incomeUntilNextBracket = currentBracket.max === Infinity 
    ? 0 
    : currentBracket.max - taxableIncome;
  
  return {
    currentBracket,
    nextBracket,
    incomeUntilNextBracket,
  };
}
