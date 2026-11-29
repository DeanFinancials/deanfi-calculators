/**
 * State income tax tables and engine (2026)
 *
 * Estimates a W-2 employee's annual state income tax from each state's own
 * brackets, standard deduction and personal exemption (or exemption credit).
 *
 * METHOD (deliberately simplified):
 * - State taxable income ≈ wages − the pre-tax payroll deductions the state
 *   allows − the state standard deduction − personal exemption deductions.
 *   Brackets for the filing status are applied, then personal exemption /
 *   standard-deduction credits are subtracted (never below zero).
 * - Pre-tax deductions follow federal treatment unless a rule says otherwise
 *   (PA taxes 401(k)/403(b) deferrals; CA and NJ tax HSA contributions; NJ also
 *   taxes 403(b) deferrals, Section 125 salary reductions and salary-reduction
 *   commuter benefits).
 * - Rules are for residents; nonresident, part-year and reciprocity rules are
 *   not modelled.
 * - NOT modelled: local and city income taxes (NYC, Yonkers, Maryland counties,
 *   Ohio/Pennsylvania municipalities, Indiana counties, Michigan cities, ...),
 *   dependents, credits other than personal exemption credits, itemized
 *   deductions, deductions for federal income tax paid (AL, MO, OR), tax-benefit
 *   recapture (NY, CT) and minimum taxes (VT). Phase-outs that matter below
 *   about $300k are modelled where noted on the rule.
 * - It estimates annual liability, not any employer's withholding formula.
 *
 * SOURCES: every rule lists the official URL(s) its figures were read from in
 * `sources` (state revenue department publications, forms, withholding guides
 * or enacted statutes). Tax Foundation's "State Individual Income Tax Rates and
 * Brackets for 2026" was used only as a cross-check.
 *
 * NOT 2026-OFFICIAL (as of 2026-11-29). `dataYear` is the OLDEST year among a
 * state's figures:
 * - NJ (dataYear 2025): brackets/exemption from the 2025 NJ-1040 (statutory, unchanged)
 * - NM (dataYear 2025): brackets from TRD's 2025 table (statutory, unchanged)
 * - VT (dataYear 2025): 2026 preliminary brackets; standard deduction and exemption 2025
 * COMPUTED from the statute (no official 2026 figure published yet):
 * - AZ standard deduction (A.R.S. 43-1041(H))
 * - ID zero-rate band (Idaho Code 63-3024(3))
 * - MD MFJ/HoH standard deduction (Tax-General § 10-217(c))
 * - ME HoH standard-deduction phase-out (36 M.R.S. § 5124-C)
 * - DC standard deduction read from D.C. Code § 47-1801.04 as re-enacted by
 *   D.C. Law 26-189 (OTR has not reprinted it for 2026)
 * DRAFT official forms: NE (DOR draft 2026 forms), OH (draft 2026 IT 1040),
 * UT credit phase-out bases (draft 2026 TC-40).
 */

import type { FilingStatus, USState } from './paycheckCalculator.js';

// ============================================================================
// Engine
// ============================================================================

/** One bracket: `rate` applies to taxable income above `min`. */
export interface StateTaxBracket {
  min: number;
  rate: number;
}

/** Values keyed by filing status */
export type ByFilingStatus<T> = Record<FilingStatus, T>;

/** Income figures a rule can use for phase-outs */
export interface StateTaxContext {
  filingStatus: FilingStatus;
  /** Annual wages minus the pre-tax deductions this state excludes */
  stateWages: number;
  /** Annual wages minus all federally excluded pre-tax deductions (≈ federal AGI) */
  federalAgi: number;
}

/** Which pre-tax payroll deductions a state excludes from its taxable wages */
export interface StatePreTaxTreatment {
  /** Traditional 401(k) deferrals (default true) */
  excludes401k?: boolean;
  /** Traditional 403(b) deferrals (default true) */
  excludes403b?: boolean;
  /** HSA payroll contributions (default true) */
  excludesHsa?: boolean;
  /** Qualified transportation (commuter) benefits (default true) */
  excludesCommuter?: boolean;
  /** Section 125 health/dental/vision premiums, health and dependent-care FSA, other (default true) */
  excludesOther?: boolean;
}

/** Parameters for one state's 2026 income tax estimate */
export interface StateIncomeTaxRule {
  /** 'none' = no tax on wages */
  type: 'none' | 'flat' | 'graduated';
  /**
   * Oldest year among the figures this rule uses (2026 unless some 2026 figures
   * were not published). Figures computed from a statute's indexing rule count as
   * 2026 and are labelled "computed" in a comment and in `notes`.
   */
  dataYear: number;
  /** Brackets by filing status (lower bounds). Flat states with a zero bracket list it at 0%. */
  brackets?: ByFilingStatus<StateTaxBracket[]>;
  /** Standard deduction by filing status, or a function for phased deductions */
  standardDeduction?: ByFilingStatus<number> | ((ctx: StateTaxContext) => number);
  /** Personal exemption deduction (filer + spouse for MFJ), or a function for phased amounts */
  exemptionDeduction?: ByFilingStatus<number> | ((ctx: StateTaxContext) => number);
  /** Nonrefundable personal exemption / standard-deduction credit, or a function */
  exemptionCredit?: ByFilingStatus<number> | ((ctx: StateTaxContext, taxBeforeCredits: number) => number);
  /** Replace the brackets above a given taxable income (Arkansas' high-income table) */
  bracketsFor?: (taxableIncome: number, ctx: StateTaxContext) => StateTaxBracket[] | undefined;
  /** Amount added to bracket tax (Ohio's $332 base; Arkansas' bracket adjustment, negative) */
  taxAdjustment?: (taxableIncome: number, ctx: StateTaxContext) => number;
  /** Pre-tax payroll deductions the state does not follow federal treatment for */
  preTax?: StatePreTaxTreatment;
  /** Official source URLs */
  sources: string[];
  /** Short explanation of anything simplified */
  notes?: string;
}

/** Result of a state income tax estimate */
export interface StateIncomeTaxResult {
  /** Annual state income tax */
  tax: number;
  /** Statutory marginal bracket rate at the estimated taxable income */
  marginalRate: number;
  /** Estimated state taxable income (after standard deduction and exemptions) */
  taxableIncome: number;
  /** Standard deduction applied */
  standardDeduction: number;
  /** Personal exemption deduction applied */
  exemptionDeduction: number;
  /** Personal exemption / standard-deduction credit applied */
  exemptionCredit: number;
  /** Oldest year among the state's figures used (see StateIncomeTaxRule.dataYear) */
  dataYear: number;
}

/** Annual pre-tax payroll deductions grouped by how states treat them */
export interface AnnualPreTaxAmounts {
  traditional401k?: number;
  traditional403b?: number;
  hsa?: number;
  /** Qualified transportation (commuter) benefits */
  commuterBenefits?: number;
  /** Everything else pre-tax: Section 125 premiums, FSAs, other */
  other?: number;
}

function same<T>(single: T, marriedJointly: T, headOfHousehold: T = single, marriedSeparately: T = single): ByFilingStatus<T> {
  return {
    single,
    married_jointly: marriedJointly,
    head_of_household: headOfHousehold,
    married_separately: marriedSeparately,
  };
}

function flat(rate: number, zeroBracket: ByFilingStatus<number> | number = 0): ByFilingStatus<StateTaxBracket[]> {
  const z = typeof zeroBracket === 'number' ? same(zeroBracket, zeroBracket) : zeroBracket;
  const make = (threshold: number): StateTaxBracket[] =>
    threshold > 0 ? [{ min: 0, rate: 0 }, { min: threshold, rate }] : [{ min: 0, rate }];
  return {
    single: make(z.single),
    married_jointly: make(z.married_jointly),
    head_of_household: make(z.head_of_household),
    married_separately: make(z.married_separately),
  };
}

/** Build brackets from [lowerBound, rate] pairs */
function b(pairs: [number, number][]): StateTaxBracket[] {
  return pairs.map(([min, rate]) => ({ min, rate }));
}

/** Rhode Island: share of the standard deduction and exemptions kept (20% steps over $261,000–$290,800) */
function riPhaseOut(ctx: StateTaxContext): number {
  const over = ctx.federalAgi - 261000;
  if (over <= 0) return 1;
  if (over > 29800) return 0;
  return Math.max(0, 1 - 0.2 * Math.ceil(over / 7450));
}

function resolve(
  value: ByFilingStatus<number> | ((ctx: StateTaxContext) => number) | undefined,
  ctx: StateTaxContext
): number {
  if (value === undefined) return 0;
  return typeof value === 'function' ? value(ctx) : value[ctx.filingStatus];
}

/**
 * Apply a set of brackets to taxable income.
 */
export function applyStateBrackets(
  taxableIncome: number,
  brackets: StateTaxBracket[]
): { tax: number; marginalRate: number } {
  let tax = 0;
  let marginalRate = 0;
  for (let i = 0; i < brackets.length; i++) {
    const bracket = brackets[i]!;
    const next = brackets[i + 1];
    if (taxableIncome <= bracket.min) break;
    const top = next ? Math.min(taxableIncome, next.min) : taxableIncome;
    tax += (top - bracket.min) * bracket.rate;
    marginalRate = bracket.rate;
  }
  return { tax: Math.max(0, tax), marginalRate };
}

/**
 * Estimate annual 2026 state income tax on wages.
 *
 * State taxable income ≈ wages − pre-tax deductions the state excludes −
 * state standard deduction − personal exemption deduction. Brackets are then
 * applied and personal exemption credits subtracted (never below zero).
 */
export function calculateStateIncomeTax2026(
  state: USState,
  filingStatus: FilingStatus,
  annualWages: number,
  annualPreTax: AnnualPreTaxAmounts = {}
): StateIncomeTaxResult {
  if (!Object.prototype.hasOwnProperty.call(STATE_INCOME_TAX_RULES_2026, state)) {
    throw new Error(`Unsupported state code: ${state}`);
  }
  if (!['single', 'married_jointly', 'married_separately', 'head_of_household'].includes(filingStatus)) {
    throw new Error(`Unsupported filing status: ${filingStatus}`);
  }
  const rule = STATE_INCOME_TAX_RULES_2026[state];
  const k401 = annualPreTax.traditional401k || 0;
  const k403 = annualPreTax.traditional403b || 0;
  const hsa = annualPreTax.hsa || 0;
  const commuter = annualPreTax.commuterBenefits || 0;
  const other = annualPreTax.other || 0;
  const federalAgi = Math.max(0, annualWages - k401 - k403 - hsa - commuter - other);

  const empty: StateIncomeTaxResult = {
    tax: 0, marginalRate: 0, taxableIncome: 0,
    standardDeduction: 0, exemptionDeduction: 0, exemptionCredit: 0,
    dataYear: rule.dataYear,
  };
  if (rule.type === 'none' || !rule.brackets) return empty;

  const pt = rule.preTax ?? {};
  const excluded =
    (pt.excludes401k === false ? 0 : k401) +
    (pt.excludes403b === false ? 0 : k403) +
    (pt.excludesHsa === false ? 0 : hsa) +
    (pt.excludesCommuter === false ? 0 : commuter) +
    (pt.excludesOther === false ? 0 : other);
  const stateWages = Math.max(0, annualWages - excluded);
  const ctx: StateTaxContext = { filingStatus, stateWages, federalAgi };

  const standardDeduction = Math.max(0, resolve(rule.standardDeduction, ctx));
  const exemptionDeduction = Math.max(0, resolve(rule.exemptionDeduction, ctx));
  const taxableIncome = Math.max(0, stateWages - standardDeduction - exemptionDeduction);

  const brackets = rule.bracketsFor?.(taxableIncome, ctx) ?? rule.brackets[filingStatus];
  const applied = applyStateBrackets(taxableIncome, brackets);
  const marginalRate = applied.marginalRate;
  const bracketTax = Math.max(0, applied.tax + (rule.taxAdjustment?.(taxableIncome, ctx) ?? 0));
  let credit = 0;
  if (rule.exemptionCredit !== undefined) {
    credit = typeof rule.exemptionCredit === 'function'
      ? rule.exemptionCredit(ctx, bracketTax)
      : rule.exemptionCredit[filingStatus];
  }
  const exemptionCredit = Math.min(Math.max(0, credit), bracketTax);

  return {
    tax: bracketTax - exemptionCredit,
    marginalRate,
    taxableIncome,
    standardDeduction,
    exemptionDeduction,
    exemptionCredit,
    dataYear: rule.dataYear,
  };
}

// ============================================================================
// 2026 tables
// ============================================================================

/**
 * 2026 state income tax rules for all 50 states and DC.
 * Bracket arrays list lower bounds; `same(single, mfj, hoh = single, mfs = single)`.
 */
export const STATE_INCOME_TAX_RULES_2026: Record<USState, StateIncomeTaxRule> = {
  AK: {
    type: 'none',
    dataYear: 2026,
    sources: [
      'https://tax.alaska.gov/',
    ],
    notes: 'No individual income tax (Alaska Tax Division).',
  },
  AL: {
    type: 'graduated',
    dataYear: 2026,
    // Single, HoH and MFS use the single schedule; MFJ brackets are doubled
    brackets: same(
      b([[0, 0.02], [500, 0.04], [3000, 0.05]]),
      b([[0, 0.02], [1000, 0.04], [6000, 0.05]])
    ),
    // Standard deduction phases down with AGI (Ala. Code 40-18-15; ALDOR withholding booklet)
    standardDeduction: (ctx) => {
      const agi = ctx.stateWages;
      switch (ctx.filingStatus) {
        case 'married_jointly':
          return agi <= 25999 ? 8500 : Math.max(5000, 8500 - 175 * Math.ceil((agi - 25999) / 500));
        case 'head_of_household':
          return agi <= 25999 ? 5200 : Math.max(2500, 5200 - 135 * Math.ceil((agi - 25999) / 500));
        case 'married_separately':
          return agi <= 12999 ? 4250 : Math.max(2500, 4250 - 88 * Math.ceil((agi - 12999) / 250));
        default:
          return agi <= 25999 ? 3000 : Math.max(2500, 3000 - 25 * Math.ceil((agi - 25999) / 500));
      }
    },
    exemptionDeduction: same(1500, 3000, 3000, 1500),
    sources: [
      'https://www.revenue.alabama.gov/wp-content/uploads/2026/01/whbooklet_0126.pdf',
      'https://www.revenue.alabama.gov/wp-content/uploads/2026/01/25f40abk.pdf',
    ],
    notes: 'Deduction for federal income tax paid is not modelled (it lowers Alabama tax).',
  },
  AR: {
    type: 'graduated',
    dataYear: 2026,
    // Act 1 of the 2026 First Extraordinary Session: top rate 3.7% retroactive to 1/1/2026.
    // Table for net income ≤ $94,700; same table for every filing status (no MFJ doubling).
    brackets: same(
      b([[0, 0], [5600, 0.02], [11200, 0.03], [16000, 0.034], [26400, 0.037]]),
      b([[0, 0], [5600, 0.02], [11200, 0.03], [16000, 0.034], [26400, 0.037]])
    ),
    bracketsFor: (taxableIncome) =>
      taxableIncome > 94700 ? b([[0, 0.02], [4700, 0.037]]) : undefined,
    // Bracket adjustment for net income $94,701–$97,600: $290, falling $10 per $100 band
    // The statutory step table makes tax fall about $2.70 at the $94,700 switch and
    // rise about $10 at each $100 step inside the band; that is the law, not a bug.
    taxAdjustment: (taxableIncome) =>
      taxableIncome > 94700 && taxableIncome <= 97600
        ? -Math.max(0, 290 - 10 * (Math.ceil((taxableIncome - 94700) / 100) - 1))
        : 0,
    standardDeduction: same(2470, 4940),
    exemptionCredit: same(29, 58),
    sources: [
      'https://arkleg.state.ar.us/Home/FTPDocument?path=%2FACTS%2F2026S1%2FPublic%2FACT1.pdf',
      'https://www.dfa.arkansas.gov/wp-content/uploads/Withholding-Tax-Formula.pdf',
    ],
    notes: 'Low-income tax tables are not modelled.',
  },
  AZ: {
    type: 'flat',
    dataYear: 2026,
    brackets: flat(0.025),
    // COMPUTED per A.R.S. 43-1041(H): the 2025 amounts set by Laws 2026 ch. 140
    // ($15,750 / $31,500 / $23,625) are indexed "in the same manner" as the federal
    // basic standard deduction, giving the 2026 federal amounts. ADOR has not
    // published 2026 figures.
    standardDeduction: same(16100, 32200, 24150, 16100),
    sources: [
      'https://www.azleg.gov/ars/43/01041.htm',
      'https://www.azleg.gov/legtext/57leg/2R/laws/0140.htm',
      'https://azdor.gov/forms/individual-income-tax-highlights',
    ],
    notes: 'Standard deduction computed per A.R.S. 43-1041(H); ADOR has not published 2026 amounts.',
  },
  CA: {
    type: 'graduated',
    dataYear: 2026,
    // FTB 2026 rate schedules, including the 1% Mental Health Services Tax on
    // taxable income over $1,000,000 (same threshold for every filing status).
    brackets: same(
      b([[0, 0.01], [11456, 0.02], [27157, 0.04], [42861, 0.06], [59498, 0.08], [75197, 0.093], [384109, 0.103], [460927, 0.113], [768213, 0.123], [1000000, 0.133]]),
      b([[0, 0.01], [22912, 0.02], [54314, 0.04], [85722, 0.06], [118996, 0.08], [150394, 0.093], [768218, 0.103], [921854, 0.113], [1000000, 0.123], [1536426, 0.133]]),
      b([[0, 0.01], [22927, 0.02], [54316, 0.04], [70018, 0.06], [86654, 0.08], [102356, 0.093], [522385, 0.103], [626864, 0.113], [1000000, 0.123], [1044771, 0.133]])
    ),
    standardDeduction: same(5900, 11800, 11800, 5900),
    exemptionCredit: same(158, 316),
    // California does not recognise HSAs: payroll HSA contributions are taxable
    preTax: { excludesHsa: false },
    sources: [
      'https://www.ftb.ca.gov/about-ftb/newsroom/tax-news/2026/10.html',
      'https://edd.ca.gov/siteassets/files/pdf_pub_ctr/26methb.pdf',
    ],
    notes: 'High-income exemption-credit phase-out not modelled (2026 thresholds not yet published).',
  },
  CO: {
    type: 'flat',
    dataYear: 2026,
    brackets: flat(0.044),
    // Colorado starts from federal taxable income, so the federal standard deduction applies
    standardDeduction: same(16100, 32200, 24150, 16100),
    sources: [
      'https://tax.colorado.gov/individual-income-tax-guide',
      'https://tax.colorado.gov/sites/default/files/documents/DR_1098_Colorado_Withholding_Worksheet_for_Employees.pdf',
    ],
    notes: 'No TABOR temporary rate cut for 2026.',
  },
  CT: {
    type: 'graduated',
    dataYear: 2026,
    brackets: same(
      b([[0, 0.02], [10000, 0.045], [50000, 0.055], [100000, 0.06], [200000, 0.065], [250000, 0.069], [500000, 0.0699]]),
      b([[0, 0.02], [20000, 0.045], [100000, 0.055], [200000, 0.06], [400000, 0.065], [500000, 0.069], [1000000, 0.0699]]),
      b([[0, 0.02], [16000, 0.045], [80000, 0.055], [160000, 0.06], [320000, 0.065], [400000, 0.069], [800000, 0.0699]])
    ),
    // Per-return exemption, reduced $1,000 per $1,000 (or fraction) of AGI over the threshold
    exemptionDeduction: (ctx) => {
      const [amount, threshold] = {
        single: [15000, 30000],
        married_jointly: [24000, 48000],
        head_of_household: [19000, 38000],
        married_separately: [12000, 24000],
      }[ctx.filingStatus] as [number, number];
      const over = ctx.stateWages - threshold;
      return over <= 0 ? amount : Math.max(0, amount - 1000 * Math.ceil(over / 1000));
    },
    // TPG-211 (Rev. 12/25) is DRS's 2026 withholding guide: "The 2026 withholding calculation
    // rules and 2026 withholding tables are unchanged from 2025".
    sources: ['https://portal.ct.gov/-/media/drs/forms/2025/wth/tpg-211_1225.pdf'],
    notes: '2% bracket phase-out, benefit recapture and the personal tax credit (a % of tax) are not modelled.',
  },
  DC: {
    type: 'graduated',
    dataYear: 2026,
    brackets: same(
      b([[0, 0.04], [10000, 0.06], [40000, 0.065], [60000, 0.085], [250000, 0.0925], [500000, 0.0975], [1000000, 0.1075]]),
      b([[0, 0.04], [10000, 0.06], [40000, 0.065], [60000, 0.085], [250000, 0.0925], [500000, 0.0975], [1000000, 0.1075]])
    ),
    // D.C. Code § 47-1801.04(44) as re-enacted by D.C. Law 26-189 (Oct 2026): DC is decoupled
    // from the OBBBA federal standard deduction; $15,000 / $30,000 / $22,500 for 2025, indexed
    // from a 2025 base year (zero adjustment for 2026); D.C. Law 26-189 §§ 7112(b), 7113,
    // effective Oct 2, 2026, applicable from Jan 1, 2025. The earlier 2026 D-40ES (April
    // 2026) printed the federal $16,100 / $32,200 / $24,150 before the re-enactment.
    standardDeduction: same(15000, 30000, 22500, 15000),
    sources: [
      'https://otr.cfo.dc.gov/page/dc-individual-and-fiduciary-income-tax-rates',
      'https://code.dccouncil.gov/us/dc/council/code/sections/47-1801.04',
      'https://code.dccouncil.gov/us/dc/council/laws/26-189',
      'https://otr.cfo.dc.gov/sites/default/files/dc/sites/otr/publication/attachments/2026_D40ES_Book_wLinks04012026.pdf',
    ],
    notes: 'Standard deduction read from the statute; OTR has not published a post-re-enactment 2026 figure.',
  },
  DE: {
    type: 'graduated',
    dataYear: 2026,
    // 30 Del. C. § 1102(a)(14); same schedule for every filing status
    brackets: same(
      b([[0, 0], [2000, 0.022], [5000, 0.039], [10000, 0.048], [20000, 0.052], [25000, 0.0555], [60000, 0.066]]),
      b([[0, 0], [2000, 0.022], [5000, 0.039], [10000, 0.048], [20000, 0.052], [25000, 0.0555], [60000, 0.066]])
    ),
    standardDeduction: same(3250, 6500),
    exemptionCredit: same(110, 220),
    sources: [
      'https://delcode.delaware.gov/title30/c011/sc01/index.html',
      'https://delcode.delaware.gov/title30/c011/sc02/index.html',
    ],
  },
  FL: {
    type: 'none',
    dataYear: 2026,
    sources: [
      'https://www.flsenate.gov/Laws/Constitution',
    ],
    notes: 'No personal income tax: Fla. Const. art. VII, § 5(a).',
  },
  GA: {
    type: 'flat',
    dataYear: 2026,
    // HB 463 (2026): 4.99% for tax year 2026
    brackets: flat(0.0499),
    standardDeduction: same(15000, 30000, 15000, 15000),
    sources: [
      'https://www.legis.ga.gov/api/legislation/document/20252026/249080',
      'https://dor.georgia.gov/taxes/important-tax-updates',
    ],
  },
  HI: {
    type: 'graduated',
    dataYear: 2026,
    brackets: same(
      b([[0, 0.014], [9600, 0.032], [14400, 0.055], [19200, 0.064], [24000, 0.068], [36000, 0.072], [48000, 0.076], [125000, 0.079], [175000, 0.0825], [225000, 0.09], [275000, 0.1], [325000, 0.11]]),
      b([[0, 0.014], [19200, 0.032], [28800, 0.055], [38400, 0.064], [48000, 0.068], [72000, 0.072], [96000, 0.076], [250000, 0.079], [350000, 0.0825], [450000, 0.09], [550000, 0.1], [650000, 0.11]]),
      b([[0, 0.014], [14400, 0.032], [21600, 0.055], [28800, 0.064], [36000, 0.068], [54000, 0.072], [72000, 0.076], [187500, 0.079], [262500, 0.0825], [337500, 0.09], [412500, 0.1], [487500, 0.11]])
    ),
    // Act 46 (SLH 2024): 2026 standard deduction
    standardDeduction: same(8000, 16000, 12000, 8000),
    exemptionDeduction: same(1144, 2288),
    sources: [
      'https://files.hawaii.gov/tax/news/announce/ann24-03.pdf',
      'https://files.hawaii.gov/tax/news/announce/ann26-06.pdf',
    ],
  },
  IA: {
    type: 'flat',
    dataYear: 2026,
    brackets: flat(0.038),
    // Iowa starts from federal taxable income (federal standard deduction)
    standardDeduction: same(16100, 32200, 24150, 16100),
    // $40 personal credit; MFJ and HoH claim two
    exemptionCredit: same(40, 80, 80, 40),
    sources: [
      'https://revenue.iowa.gov/press-release/2025-10-21/idr-announces-2026-individual-income-tax-and-interest-rates',
      'https://revenue.iowa.gov/taxes/tax-guidance/individual-income-tax/1040-expanded-instructions/exemption-credits',
    ],
  },
  ID: {
    type: 'flat',
    // 5.3% rate is unchanged for 2026. Zero-rate band COMPUTED per Idaho Code
    // 63-3024(3) ($2,500 / $5,000 base indexed by CPI-U from 1998); the same method
    // reproduces the official 2025 $4,811 / $9,622. The Tax Commission has not
    // published the 2026 amounts. HoH uses the joint amount.
    dataYear: 2026,
    brackets: flat(0.053, same(4938, 9876, 9876, 4938)),
    // Idaho uses the federal standard deduction (2026 amounts)
    standardDeduction: same(16100, 32200, 24150, 16100),
    sources: [
      'https://tax.idaho.gov/wp-content/uploads/forms/EIN00046/EIN00046_03-02-2026.pdf',
      'https://legislature.idaho.gov/statutesrules/idstat/title63/t63ch30/sect63-3024/',
    ],
    notes: 'Zero-rate band computed per Idaho Code 63-3024(3); 2026 amount not yet published.',
  },
  IL: {
    type: 'flat',
    dataYear: 2026,
    brackets: flat(0.0495),
    // $2,925 per person; none at all above federal AGI $250k ($500k MFJ)
    exemptionDeduction: (ctx) => {
      const limit = ctx.filingStatus === 'married_jointly' ? 500000 : 250000;
      if (ctx.federalAgi > limit) return 0;
      return ctx.filingStatus === 'married_jointly' ? 5850 : 2925;
    },
    sources: [
      'https://tax.illinois.gov/research/publications/bulletins/fy-2026-15.html',
      'https://tax.illinois.gov/questionsandanswers/answer.851.html',
    ],
  },
  IN: {
    type: 'flat',
    dataYear: 2026,
    brackets: flat(0.0295),
    exemptionDeduction: same(1000, 2000),
    sources: ['https://www.in.gov/dor/files/dn01.pdf'],
    notes: 'County income taxes are not included.',
  },
  KS: {
    type: 'graduated',
    dataYear: 2026,
    brackets: same(
      b([[0, 0.052], [23000, 0.0558]]),
      b([[0, 0.052], [46000, 0.0558]])
    ),
    standardDeduction: same(3605, 8240, 6180, 4120),
    // $9,160 per person; head of household gets an extra $2,320
    exemptionDeduction: same(9160, 18320, 11480, 9160),
    sources: [
      'https://www.ksrevisor.gov/statutes/chapters/ch79/079_032_0110.html',
      'https://www.ksrevisor.gov/statutes/chapters/ch79/079_032_0119.html',
      'https://www.ksrevisor.gov/statutes/chapters/ch79/079_032_0121.html',
      'https://www.ksrevenue.gov/pdf/ip25.pdf',
    ],
    notes: 'Revenue-triggered rate cut did not trigger for 2026 (KDOR Notice 25-06).',
  },
  KY: {
    type: 'flat',
    dataYear: 2026,
    brackets: flat(0.035),
    // Per return: a joint return gets one $3,360 (couples may file separately on a combined return)
    standardDeduction: same(3360, 3360),
    sources: [
      'https://revenue.ky.gov/News/Pages/Kentucky-DOR-Announces-2026-Standard-Deduction.aspx',
      'https://revenue.ky.gov/Forms/2026%20Withholding%20Formula.pdf',
    ],
  },
  LA: {
    type: 'flat',
    dataYear: 2026,
    brackets: flat(0.03),
    // RIB 26-019: HoH gets the doubled amount
    standardDeduction: same(12838, 25676, 25676, 12838),
    sources: [
      'https://dam.ldr.la.gov/lawspolicies/RIB%2026-019.pdf',
      'https://dam.ldr.la.gov/lawspolicies/RIB-25-012-Louisiana-Individual-Income-Tax-Reform-1.pdf',
    ],
  },
  MA: {
    type: 'flat',
    dataYear: 2026,
    // 5% plus the 4% surtax on taxable income over $1,107,750 (2026 threshold, DOR certified
    // 11/20/2025; same threshold for every filing status)
    brackets: same(
      b([[0, 0.05], [1107750, 0.09]]),
      b([[0, 0.05], [1107750, 0.09]])
    ),
    exemptionDeduction: same(4400, 8800, 6800, 4400),
    sources: [
      'https://www.mass.gov/info-details/massachusetts-tax-rates',
      'https://malegislature.gov/Laws/GeneralLaws/PartI/TitleIX/Chapter62/Section3',
      'https://malegislature.gov/Laws/GeneralLaws/PartI/TitleIX/Chapter62/Section4',
    ],
    notes: 'Deduction for Social Security/Medicare contributions (up to $2,000) is not modelled.',
  },
  MD: {
    type: 'graduated',
    // Brackets and single standard deduction ($3,400) are official 2026. The MFJ/HoH
    // standard deduction is COMPUTED per Tax-General § 10-217(c): $6,700 × 2.4217%
    // C-CPI-U adjustment = $162.26, rounded down to $50 → $6,850 (the same rule gives
    // the official single $3,400).
    dataYear: 2026,
    brackets: same(
      b([[0, 0.02], [1000, 0.03], [2000, 0.04], [3000, 0.0475], [100000, 0.05], [125000, 0.0525], [150000, 0.055], [250000, 0.0575], [500000, 0.0625], [1000000, 0.065]]),
      b([[0, 0.02], [1000, 0.03], [2000, 0.04], [3000, 0.0475], [150000, 0.05], [175000, 0.0525], [225000, 0.055], [300000, 0.0575], [600000, 0.0625], [1200000, 0.065]]),
      b([[0, 0.02], [1000, 0.03], [2000, 0.04], [3000, 0.0475], [150000, 0.05], [175000, 0.0525], [225000, 0.055], [300000, 0.0575], [600000, 0.0625], [1200000, 0.065]])
    ),
    standardDeduction: same(3400, 6850, 6850, 3400),
    // $3,200 per exemption, stepped down by federal AGI (Tax-General § 10-211)
    exemptionDeduction: (ctx) => {
      const joint = ctx.filingStatus === 'married_jointly' || ctx.filingStatus === 'head_of_household';
      const base = joint ? 150000 : 100000;
      const per = ctx.federalAgi <= base ? 3200
        : ctx.federalAgi <= base + 25000 ? 1600
        : ctx.federalAgi <= base + 50000 ? 800
        : 0;
      return per * (ctx.filingStatus === 'married_jointly' ? 2 : 1);
    },
    sources: [
      'https://www.marylandcomptroller.gov/content/dam/mdcomp/tax/instructions/withholding/2026/withholding-guide.pdf',
      'https://www.marylandcomptroller.gov/content/dam/mdcomp/tax/legal-publications/alerts/tax-alert-changes-to-standard-and-itemized-deductions-and-to-state-and-local-income-tax-rates-from-the-2025-legislative-session.pdf',
      'https://mgaleg.maryland.gov/2026RS/Statute_Web/gtg/10-211.pdf',
      'https://mgaleg.maryland.gov/2026RS/Statute_Web/gtg/10-217.pdf',
    ],
    notes: 'County income taxes are not included. MFJ/HoH standard deduction computed per § 10-217(c).',
  },
  ME: {
    type: 'graduated',
    dataYear: 2026,
    // MRS 2026 rate schedule (revised May 2026), plus the new 2% surcharge on taxable
    // income over $1M single / $750k MFS / $1.5M MFJ and HoH.
    brackets: same(
      b([[0, 0.058], [27400, 0.0675], [64850, 0.0715], [1000000, 0.0915]]),
      b([[0, 0.058], [54850, 0.0675], [129750, 0.0715], [1500000, 0.0915]]),
      b([[0, 0.058], [41100, 0.0675], [97300, 0.0715], [1500000, 0.0915]]),
      b([[0, 0.058], [27400, 0.0675], [64850, 0.0715], [750000, 0.0915]])
    ),
    // $15,700 / $31,400 / $23,550, phased out over $75,000 of AGI above $102,250
    // (single/MFS) or $150,000 above $204,550 (MFJ). HoH: $112,500 above $153,400,
    // COMPUTED per 36 M.R.S. § 5124-C(2)(B) ($120,000 base indexed; range not indexed).
    standardDeduction: (ctx) => {
      const sd = { single: 15700, married_jointly: 31400, head_of_household: 23550, married_separately: 15700 }[ctx.filingStatus];
      const [start, width] = ctx.filingStatus === 'married_jointly' ? [204550, 150000]
        : ctx.filingStatus === 'head_of_household' ? [153400, 112500]
        : [102250, 75000];
      const over = ctx.federalAgi - start;
      return over <= 0 ? sd : Math.max(0, sd * (1 - over / width));
    },
    exemptionDeduction: same(5300, 10600),
    sources: [
      'https://www.maine.gov/revenue/sites/maine.gov.revenue/files/2026-05/ind_tax_rate_sched_2026_rev.pdf',
      'https://www.maine.gov/revenue/sites/maine.gov.revenue/files/inline-files/ta_august2026_vol36_iss10.pdf',
      'https://www.maine.gov/revenue/sites/maine.gov.revenue/files/inline-files/26_wh_tab_instr_August2026.pdf',
    ],
    notes: 'HoH phase-out computed per 36 M.R.S. § 5124-C. Personal exemption phase-out (AGI over about $341,000) not modelled.',
  },
  MI: {
    type: 'flat',
    dataYear: 2026,
    brackets: flat(0.0425),
    exemptionDeduction: same(5900, 11800),
    sources: ['https://www.michigan.gov/taxes/-/media/Project/Websites/taxes/Forms/SUW/TY2026/446_Withholding-Guide_2026.pdf'],
    notes: 'City income taxes are not included.',
  },
  MN: {
    type: 'graduated',
    dataYear: 2026,
    brackets: same(
      b([[0, 0.0535], [33310, 0.068], [109430, 0.0785], [203150, 0.0985]]),
      b([[0, 0.0535], [48700, 0.068], [193480, 0.0785], [337930, 0.0985]]),
      b([[0, 0.0535], [41010, 0.068], [164800, 0.0785], [270060, 0.0985]]),
      b([[0, 0.0535], [24350, 0.068], [96740, 0.0785], [168965, 0.0985]])
    ),
    // Standard deduction, reduced above federal AGI $244,400 ($122,200 MFS):
    // 3% of AGI up to $337,800 ($168,900 MFS) plus 10% above, capped at 80% of the deduction.
    standardDeduction: (ctx) => {
      const sd = { single: 15300, married_jointly: 30600, head_of_household: 23000, married_separately: 15300 }[ctx.filingStatus];
      const [t1, t2] = ctx.filingStatus === 'married_separately' ? [122200, 168900] : [244400, 337800];
      const agi = ctx.federalAgi;
      if (agi <= t1) return sd;
      const reduction = 0.03 * (Math.min(agi, t2) - t1) + 0.1 * Math.max(0, agi - t2);
      return sd - Math.min(reduction, 0.8 * sd);
    },
    sources: [
      'https://www.revenue.state.mn.us/sites/default/files/2025-12/inflation-adjusted-amounts-2026.pdf',
      'https://www.revenue.state.mn.us/press-release/2025-12-16/minnesota-income-tax-brackets-standard-deduction-and-dependent-exemption',
    ],
  },
  MO: {
    type: 'graduated',
    dataYear: 2026,
    // Same brackets for every filing status
    brackets: same(
      b([[0, 0], [1348, 0.02], [2696, 0.025], [4044, 0.03], [5392, 0.035], [6740, 0.04], [8088, 0.045], [9436, 0.047]]),
      b([[0, 0], [1348, 0.02], [2696, 0.025], [4044, 0.03], [5392, 0.035], [6740, 0.04], [8088, 0.045], [9436, 0.047]])
    ),
    // Missouri standard deduction equals the federal amount
    standardDeduction: same(16100, 32200, 24150, 16100),
    sources: [
      'https://dor.mo.gov/forms/Withholding%20Formula_2026.pdf',
      'https://dor.mo.gov/taxation/individual/tax-types/income/year-changes/',
    ],
    notes: 'Partial deduction for federal income tax paid is not modelled.',
  },
  MS: {
    type: 'flat',
    dataYear: 2026,
    // 0% on the first $10,000 of taxable income, 4% above (HB 1, 2025)
    brackets: flat(0.04, 10000),
    standardDeduction: same(2300, 4600, 3400, 2300),
    exemptionDeduction: same(6000, 12000, 8000, 6000),
    sources: ['https://www.dor.ms.gov/general-information'],
    notes: 'On joint returns each working spouse can use a $10,000 zero band; one is assumed here (single-earner).',
  },
  MT: {
    type: 'graduated',
    dataYear: 2026,
    brackets: same(
      b([[0, 0.047], [47500, 0.0565]]),
      b([[0, 0.047], [95000, 0.0565]]),
      b([[0, 0.047], [71250, 0.0565]])
    ),
    // Montana starts from federal taxable income (federal standard deduction)
    standardDeduction: same(16100, 32200, 24150, 16100),
    sources: [
      'https://revenue.mt.gov/news/recent-news/HB-337',
      'https://revenuefiles.mt.gov/files/Forms/Publication-1/Publication-1-2026.pdf',
    ],
  },
  NC: {
    type: 'flat',
    dataYear: 2026,
    brackets: flat(0.0399),
    standardDeduction: same(12750, 25500, 19125, 12750),
    sources: [
      'https://www.ncleg.net/enactedlegislation/statutes/html/bysection/chapter_105/gs_105-153.7.html',
      'https://www.ncleg.net/enactedlegislation/statutes/html/bysection/chapter_105/gs_105-153.5.html',
    ],
  },
  ND: {
    type: 'graduated',
    dataYear: 2026,
    brackets: same(
      b([[0, 0], [49575, 0.0195], [250400, 0.025]]),
      b([[0, 0], [82800, 0.0195], [304850, 0.025]]),
      b([[0, 0], [66400, 0.0195], [277600, 0.025]]),
      b([[0, 0], [41400, 0.0195], [152425, 0.025]])
    ),
    // North Dakota starts from federal taxable income (federal standard deduction)
    standardDeduction: same(16100, 32200, 24150, 16100),
    // The 2026 Form ND-1ES (filed under the 2025-iit folder) prints the "2026 Forms ND-1 and
    // ND-EZ Tax Rate Schedules".
    sources: ['https://www.tax.nd.gov/sites/www/files/documents/forms/individual/2025-iit/28709-form-nd-1es-2026.pdf'],
  },
  NE: {
    type: 'graduated',
    dataYear: 2026,
    brackets: same(
      b([[0, 0.0246], [4130, 0.0351], [24760, 0.0455]]),
      b([[0, 0.0246], [8250, 0.0351], [49530, 0.0455]]),
      b([[0, 0.0246], [7700, 0.0351], [39620, 0.0455]])
    ),
    standardDeduction: same(8850, 17700, 12950, 8850),
    exemptionCredit: same(176, 352),
    sources: [
      'https://revenue.nebraska.gov/sites/default/files/doc/tax-forms/drafts/2026_tax_calculation_schedule.pdf',
      'https://revenue.nebraska.gov/sites/default/files/doc/tax-forms/drafts/f_1040n.pdf',
    ],
    notes: 'From DOR draft 2026 forms (8/17/2026).',
  },
  NH: {
    type: 'none',
    dataYear: 2026,
    sources: [
      'https://www.revenue.nh.gov/news-and-media/repeal-nh-interest-and-dividends-tax-now-effect',
    ],
    notes: 'No tax on wages; the interest and dividends tax is repealed for tax periods beginning on or after January 1, 2025.',
  },
  NJ: {
    type: 'graduated',
    // Statutory, not indexed, unchanged for 2026; read from the 2025 NJ-1040 instructions
    // because the 2026 NJ-1040 was not yet published.
    dataYear: 2025,
    brackets: same(
      b([[0, 0.014], [20000, 0.0175], [35000, 0.035], [40000, 0.05525], [75000, 0.0637], [500000, 0.0897], [1000000, 0.1075]]),
      b([[0, 0.014], [20000, 0.0175], [50000, 0.0245], [70000, 0.035], [80000, 0.05525], [150000, 0.0637], [500000, 0.0897], [1000000, 0.1075]]),
      b([[0, 0.014], [20000, 0.0175], [50000, 0.0245], [70000, 0.035], [80000, 0.05525], [150000, 0.0637], [500000, 0.0897], [1000000, 0.1075]])
    ),
    exemptionDeduction: same(1000, 2000),
    // NJ excludes 401(k) deferrals but taxes 403(b) deferrals, HSA contributions,
    // Section 125 salary reductions (premiums, health and dependent-care FSA; TB-39(R))
    // and salary-reduction commuter benefits (TB-24(R))
    preTax: { excludes403b: false, excludesHsa: false, excludesCommuter: false, excludesOther: false },
    sources: [
      'https://www.nj.gov/treasury/taxation/pdf/current/1040i.pdf',
      'https://www.nj.gov/treasury/taxation/pdf/current/njwt.pdf',
      'https://www.nj.gov/treasury/taxation/pdf/pubs/tb/tb39r.pdf',
      'https://www.nj.gov/treasury/taxation/pdf/pubs/tb/tb-24R.pdf',
    ],
  },
  NM: {
    type: 'graduated',
    // Brackets fixed by HB 252 (Laws 2024 ch. 67) from 2025 and not indexed; taken from
    // TRD's 2025 rate table because the 2026 table was not yet published.
    dataYear: 2025,
    brackets: same(
      b([[0, 0.015], [5500, 0.032], [16500, 0.043], [33500, 0.047], [66500, 0.049], [210000, 0.059]]),
      b([[0, 0.015], [8000, 0.032], [25000, 0.043], [50000, 0.047], [100000, 0.049], [315000, 0.059]]),
      b([[0, 0.015], [8000, 0.032], [25000, 0.043], [50000, 0.047], [100000, 0.049], [315000, 0.059]]),
      b([[0, 0.015], [4000, 0.032], [12500, 0.043], [25000, 0.047], [50000, 0.049], [157500, 0.059]])
    ),
    // New Mexico uses the federal standard deduction (2026 amounts)
    standardDeduction: same(16100, 32200, 24150, 16100),
    sources: [
      'https://realfile.tax.newmexico.gov/2025trt.pdf',
      'https://realfile.tax.newmexico.gov/2025pit-1-ins.pdf',
    ],
    notes: 'Low- and middle-income exemption not modelled.',
  },
  NV: {
    type: 'none',
    dataYear: 2026,
    sources: [
      'https://www.leg.state.nv.us/Const/NvConst.html',
    ],
    notes: 'Personal income tax prohibited: Nev. Const. art. 10, § 1.',
  },
  NY: {
    type: 'graduated',
    dataYear: 2026,
    // 2026 rates (FY2026 budget cuts) from the 2026 IT-2105 instructions
    brackets: same(
      b([[0, 0.039], [8500, 0.044], [11700, 0.0515], [13900, 0.054], [80650, 0.059], [215400, 0.0685], [1077550, 0.0965], [5000000, 0.103], [25000000, 0.109]]),
      b([[0, 0.039], [17150, 0.044], [23600, 0.0515], [27900, 0.054], [161550, 0.059], [323200, 0.0685], [2155350, 0.0965], [5000000, 0.103], [25000000, 0.109]]),
      b([[0, 0.039], [12800, 0.044], [17650, 0.0515], [20900, 0.054], [107650, 0.059], [269300, 0.0685], [1616450, 0.0965], [5000000, 0.103], [25000000, 0.109]])
    ),
    standardDeduction: same(8000, 16050, 11200, 8000),
    sources: [
      'https://www.tax.ny.gov/pdf/current_forms/it/it2105i.pdf',
      'https://www.tax.ny.gov/bus/wt/rate.htm',
    ],
    notes: 'Tax-benefit recapture (NY AGI over $107,650) and NYC/Yonkers taxes are not modelled.',
  },
  OH: {
    type: 'flat',
    dataYear: 2026,
    // HB 96: 0% up to $26,050, then $332 + 2.75% of the excess
    brackets: flat(0.0275, 26050),
    taxAdjustment: (taxableIncome) => (taxableIncome > 26050 ? 332 : 0),
    // Per-exemption amount by Ohio MAGI (R.C. 5747.025(A)): ≤ $40,000; > $40,000 and
    // ≤ $80,000; > $80,000 and < $500,000; none at $500,000 or more
    exemptionDeduction: (ctx) => {
      const agi = ctx.federalAgi;
      const per = agi <= 40000 ? 2400 : agi <= 80000 ? 2150 : agi < 500000 ? 1900 : 0;
      return per * (ctx.filingStatus === 'married_jointly' ? 2 : 1);
    },
    sources: [
      'https://codes.ohio.gov/ohio-revised-code/section-5747.02',
      'https://codes.ohio.gov/ohio-revised-code/section-5747.025',
      'https://dam.assets.ohio.gov/image/upload/tax.ohio.gov/forms/DRAFTS/2026/it1040-booklet-draft.pdf',
    ],
    notes: 'From the draft 2026 IT 1040 (figures match R.C. 5747.02 and 5747.025). Municipal and school-district taxes and the joint filing credit are not modelled.',
  },
  OK: {
    type: 'graduated',
    dataYear: 2026,
    brackets: same(
      b([[0, 0], [3750, 0.025], [4900, 0.035], [7200, 0.045]]),
      b([[0, 0], [7500, 0.025], [9800, 0.035], [14400, 0.045]]),
      b([[0, 0], [7500, 0.025], [9800, 0.035], [14400, 0.045]])
    ),
    standardDeduction: same(6350, 12700, 9350, 6350),
    exemptionDeduction: same(1000, 2000),
    sources: ['https://oklahoma.gov/content/dam/ok/en/tax/documents/forms/software-developers/Dev511-Pkt-26.pdf'],
  },
  OR: {
    type: 'graduated',
    dataYear: 2026,
    // HoH uses the joint brackets on the annual return
    brackets: same(
      b([[0, 0.0475], [4550, 0.0675], [11400, 0.0875], [125000, 0.099]]),
      b([[0, 0.0475], [9100, 0.0675], [22800, 0.0875], [250000, 0.099]]),
      b([[0, 0.0475], [9100, 0.0675], [22800, 0.0875], [250000, 0.099]])
    ),
    // HoH $4,685 from DOR's 2026 Combined Payroll Instructions
    standardDeduction: same(2910, 5820, 4685, 2910),
    // $263 per person; none if federal AGI over $100k ($200k MFJ/HoH)
    exemptionCredit: (ctx) => {
      const limit = ctx.filingStatus === 'married_jointly' || ctx.filingStatus === 'head_of_household' ? 200000 : 100000;
      if (ctx.federalAgi > limit) return 0;
      return ctx.filingStatus === 'married_jointly' ? 526 : 263;
    },
    sources: [
      // 2026 brackets, SD and credit: DOR 2026 withholding formulas; HoH SD: 2026 combined payroll
      // instructions. The 2025 OR-40 instructions are cited only for structure (HoH uses the
      // joint brackets; the exemption credit is lost above the AGI limit).
      'https://www.oregon.gov/dor/forms/FormsPubs/withholding-tax-formulas_206-436_2026.pdf',
      'https://www.oregon.gov/dor/forms/FormsPubs/form-or-40-inst_101-040-1_2025.pdf',
      'https://www.oregon.gov/dor/forms/FormsPubs/combined-payroll_211-155-2_2026.pdf',
    ],
    notes: 'Subtraction for federal income tax paid (up to $8,750) is not modelled, so Oregon tax is somewhat overstated.',
  },
  PA: {
    type: 'flat',
    dataYear: 2026,
    brackets: flat(0.0307),
    // PA taxes 401(k)/403(b) deferrals; Section 125 health premiums and cafeteria-plan HSA are excluded
    preTax: { excludes401k: false, excludes403b: false },
    sources: [
      'https://www.pa.gov/agencies/revenue/resources/tax-types-and-information/personal-income-tax',
      'https://www.pa.gov/agencies/revenue/forms-and-publications/pa-personal-income-tax-guide/gross-compensation',
      'https://www.pa.gov/content/dam/copapwp-pagov/en/revenue/documents/formsandpublications/formsforbusinesses/employerwithholding/documents/rev-415.pdf',
    ],
    notes: 'Local earned income taxes are not included. Dependent-care FSA is taxable in PA but treated as excluded here.',
  },
  RI: {
    type: 'graduated',
    dataYear: 2026,
    brackets: same(
      b([[0, 0.0375], [82050, 0.0475], [186450, 0.0599]]),
      b([[0, 0.0375], [82050, 0.0475], [186450, 0.0599]])
    ),
    // Standard deduction and exemptions phase out in 20% steps over modified AGI $261,000–$290,800
    standardDeduction: (ctx) =>
      riPhaseOut(ctx) * { single: 11200, married_jointly: 22400, head_of_household: 16800, married_separately: 11200 }[ctx.filingStatus],
    exemptionDeduction: (ctx) => riPhaseOut(ctx) * (ctx.filingStatus === 'married_jointly' ? 10500 : 5250),
    sources: ['https://tax.ri.gov/sites/g/files/xkgbur541/files/2025-11/ADV_2025_22_Inflation_Adjustments.pdf'],
  },
  SC: {
    type: 'graduated',
    dataYear: 2026,
    // Act 110 of 2026 (H.4216), SCDOR Information Letter 26-20: 1.99% up to $30,000,
    // 5.21% above, for every filing status
    brackets: same(
      b([[0, 0.0199], [30000, 0.0521]]),
      b([[0, 0.0199], [30000, 0.0521]])
    ),
    // SC Income Adjusted Deduction, phased out linearly by federal AGI;
    // the reduction is rounded down to the next lowest $10
    standardDeduction: (ctx) => {
      const [max, floor, range] = {
        single: [15000, 40000, 55000],
        married_separately: [15000, 40000, 55000],
        head_of_household: [22500, 60000, 82500],
        married_jointly: [30000, 80000, 110000],
      }[ctx.filingStatus] as [number, number, number];
      const over = ctx.federalAgi - floor;
      if (over <= 0) return max;
      if (over >= range) return 0;
      const reduction = Math.floor((max * over) / range / 10) * 10;
      return max - reduction;
    },
    sources: [
      'https://dor.sc.gov/sites/dor/files/policies/IL26-20.pdf',
      'https://www.dor.sc.gov/news/information-about-h-4216',
    ],
  },
  SD: {
    type: 'none',
    dataYear: 2026,
    sources: [
      'https://dor.sd.gov/',
    ],
    notes: 'No individual income tax (South Dakota Department of Revenue).',
  },
  TN: {
    type: 'none',
    dataYear: 2026,
    sources: [
      'https://www.tn.gov/revenue/taxes/hall-income-tax.html',
    ],
    notes: 'No tax on wages; the Hall income tax on interest and dividends is repealed for tax periods beginning on or after January 1, 2021.',
  },
  TX: {
    type: 'none',
    dataYear: 2026,
    sources: [
      'https://statutes.capitol.texas.gov/docviewer/?docName=CN.8.24-a.htm',
    ],
    notes: 'Tax on the net incomes of individuals prohibited: Tex. Const. art. VIII, § 24-a (2019).',
  },
  UT: {
    type: 'flat',
    dataYear: 2026,
    // SB 60 (2026): 4.45% for all of 2026
    brackets: flat(0.0445),
    // Taxpayer tax credit: 6% of the federal standard deduction, reduced by 1.3 cents per
    // dollar of income over the phase-out base: $18,696 single/MFS, $28,045 HoH,
    // $37,392 MFJ (2026 DRAFT TC-40, dated 11/17/2026).
    exemptionCredit: (ctx) => {
      const fedSd = { single: 16100, married_jointly: 32200, head_of_household: 24150, married_separately: 16100 }[ctx.filingStatus];
      const base = { single: 18696, married_jointly: 37392, head_of_household: 28045, married_separately: 18696 }[ctx.filingStatus];
      return Math.max(0, 0.06 * fedSd - 0.013 * Math.max(0, ctx.stateWages - base));
    },
    sources: [
      'https://le.utah.gov/Session/2026/bills/enrolled/SB0060.pdf',
      'https://le.utah.gov/xcode/Title59/Chapter10/C59-10-S1018_2026050620260506.html',
      'https://files.tax.utah.gov/tax/forms/drafts/tc-40.pdf',
      'https://files.tax.utah.gov/tax/forms/drafts/tc-40inst.pdf',
    ],
    notes: 'Credit phase-out bases are from the draft 2026 TC-40.',
  },
  VA: {
    type: 'graduated',
    dataYear: 2026,
    brackets: same(
      b([[0, 0.02], [3000, 0.03], [5000, 0.05], [17000, 0.0575]]),
      b([[0, 0.02], [3000, 0.03], [5000, 0.05], [17000, 0.0575]])
    ),
    // Virginia has no HoH status: HoH filers use the single deduction
    standardDeduction: same(8750, 17500, 8750, 8750),
    exemptionDeduction: same(930, 1860),
    sources: [
      'https://law.lis.virginia.gov/vacode/title58.1/chapter3/section58.1-320/',
      'https://law.lis.virginia.gov/vacode/title58.1/chapter3/section58.1-322.03/',
      'https://www.tax.virginia.gov/sites/default/files/inline-files/2026-legislative-summary.pdf',
    ],
  },
  VT: {
    type: 'graduated',
    // Brackets: 2026 preliminary rates (2026 IN-114 instructions). Standard deduction and
    // exemption: official 2025 amounts (2026 not yet published).
    dataYear: 2025,
    brackets: same(
      b([[0, 0.0335], [50750, 0.066], [122850, 0.076], [256300, 0.0875]]),
      b([[0, 0.0335], [84700, 0.066], [204750, 0.076], [312050, 0.0875]]),
      b([[0, 0.0335], [68000, 0.066], [175500, 0.076], [284150, 0.0875]]),
      b([[0, 0.0335], [42350, 0.066], [102375, 0.076], [156025, 0.0875]])
    ),
    standardDeduction: same(7650, 15300, 11450, 7650),
    exemptionDeduction: same(5300, 10600),
    sources: [
      'https://tax.vermont.gov/sites/tax/files/documents/IN-114-Instr-2026.pdf',
      'https://tax.vermont.gov/filing-season-updates',
    ],
    notes: 'Minimum tax of 3% of federal AGI over $150,000 is not modelled.',
  },
  WA: {
    type: 'none',
    dataYear: 2026,
    sources: [
      'https://dor.wa.gov/income-tax',
      'https://dor.wa.gov/taxes-rates/other-taxes/capital-gains-tax',
    ],
    notes: 'No tax on wages; Washington taxes long-term capital gains only.',
  },
  WI: {
    type: 'graduated',
    dataYear: 2026,
    // HoH uses the single schedule
    brackets: same(
      b([[0, 0.035], [15110, 0.044], [51950, 0.053], [332720, 0.0765]]),
      b([[0, 0.035], [20150, 0.044], [69260, 0.053], [443630, 0.0765]]),
      b([[0, 0.035], [15110, 0.044], [51950, 0.053], [332720, 0.0765]]),
      b([[0, 0.035], [10080, 0.044], [34630, 0.053], [221820, 0.0765]])
    ),
    // Sliding-scale standard deduction keyed to Wisconsin income
    standardDeduction: (ctx) => {
      const inc = ctx.stateWages;
      const single = (): number =>
        inc <= 20119 ? 13960 : inc <= 136453 ? 13960 - 0.12 * (inc - 20120) : 0;
      switch (ctx.filingStatus) {
        case 'married_jointly':
          return Math.max(0, inc <= 29039 ? 25840 : inc <= 159690 ? 25840 - 0.19778 * (inc - 29040) : 0);
        case 'married_separately':
          return Math.max(0, inc <= 13779 ? 12280 : inc <= 75869 ? 12280 - 0.19778 * (inc - 13780) : 0);
        case 'head_of_household':
          return Math.max(0, inc <= 20119 ? 18030 : inc <= 58827 ? 18030 - 0.22515 * (inc - 20120) : single());
        default:
          return Math.max(0, single());
      }
    },
    exemptionDeduction: same(700, 1400),
    sources: ['https://www.revenue.wi.gov/TaxForms2026/2026-Form1-ES-Inst.pdf'],
  },
  WV: {
    type: 'graduated',
    dataYear: 2026,
    // SB 392 (2026), retroactive to 1/1/2026; MFS brackets are halved
    brackets: same(
      b([[0, 0.0211], [10000, 0.0281], [25000, 0.0316], [40000, 0.0422], [60000, 0.0458]]),
      b([[0, 0.0211], [10000, 0.0281], [25000, 0.0316], [40000, 0.0422], [60000, 0.0458]]),
      b([[0, 0.0211], [10000, 0.0281], [25000, 0.0316], [40000, 0.0422], [60000, 0.0458]]),
      b([[0, 0.0211], [5000, 0.0281], [12500, 0.0316], [20000, 0.0422], [30000, 0.0458]])
    ),
    exemptionDeduction: same(2000, 4000),
    sources: [
      // 2026 rates: Tax Division SB 392 page. The $2,000 exemption is a fixed statutory amount,
      // read from the 2025 IT-140 instructions (the 2026 booklet is not yet published).
      'https://tax.wv.gov/Individuals/Pages/PersonalIncomeTaxReductionBill.aspx/',
      'https://tax.wv.gov/Documents/PIT/2025/it140.PersonalIncomeTaxFormsAndInstructions.2025.pdf',
    ],
  },
  WY: {
    type: 'none',
    dataYear: 2026,
    sources: [
      'https://revenue.wyo.gov/',
    ],
    notes: 'No individual income tax (Wyoming Department of Revenue).',
  },
};
