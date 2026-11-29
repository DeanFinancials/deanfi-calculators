/**
 * State employee payroll contributions (2026)
 *
 * Mandatory EMPLOYEE contributions that states require employers to withhold
 * from wages: disability insurance (SDI/TDI), paid family and medical leave,
 * long-term care (WA Cares), employee unemployment insurance (AK, NJ, PA) and
 * Oregon's statewide transit tax. Employer-paid shares are not included.
 *
 * Where the employee share depends on the employer (some programs let the
 * employer pay part or all of it, or use an employer-size rule), the statutory
 * maximum or default employee share is used and the rule says so in `shareNote`.
 *
 * Each program states its wage base (`wageBasis`):
 * - 'fica': gross wages minus Section 125 items (health premiums, HSA, FSA),
 *   401(k)/403(b) deferrals included — the Social Security wage base. Used where
 *   the program defines wages that way, and ASSUMED where the state does not
 *   specify (the program's notes say which).
 * - 'gross': all wages, Section 125 salary reductions and 401(k) included (NJ).
 * - 'incomeTax': income-tax wages, excluding 401(k)/403(b) deferrals and
 *   Section 125 items (Oregon statewide transit tax, ORS 316.162).
 *
 * Year-to-date wages (ytdWages, the paycheck's ytdGrossIncome) are applied
 * against every program's cap regardless of its wage basis, the same as Social
 * Security: only the cap room left (wageBase − ytdWages, not below zero)
 * is taxed. For programs capped by a dollar maximum, the year-to-date
 * contribution (ytdWages × rate) is subtracted from that maximum. Weekly caps
 * (NY SDI, HI TDI) are not affected by year-to-date wages.
 *
 * These programs follow the WORK state, not the state of residence. Private
 * disability or leave plans that replace a state plan, and Washington L&I
 * workers' compensation (an hourly employee share by risk class), are not
 * modelled.
 *
 * SOURCES: each program lists the official agency or statute URL(s) its
 * figures were read from in `sources`.
 */

import type { USState } from './paycheckCalculator.js';

/** One mandatory employee payroll contribution program */
export interface StatePayrollProgram {
  /** Short identifier, e.g. 'CA_SDI' */
  id: string;
  /** Display name */
  name: string;
  /** Employee contribution rate on covered wages */
  rate: number;
  /** Annual taxable wage base (cap); null = no cap */
  wageBase: number | null;
  /** Maximum annual employee contribution, if the program sets one directly */
  maxAnnual?: number;
  /** Set when maxAnnual comes from a weekly cap (year-to-date wages do not reduce it) */
  weeklyCap?: boolean;
  /** Which wages the rate applies to (default 'fica') */
  wageBasis?: 'fica' | 'gross' | 'incomeTax';
  /** Year the figures come from */
  dataYear: number;
  /** How the employee share is set (statutory, maximum allowed, default) */
  shareNote: string;
  /** Official source URLs */
  sources: string[];
  /** Anything simplified */
  notes?: string;
}

/** One computed contribution */
export interface StatePayrollContributionItem {
  id: string;
  name: string;
  rate: number;
  annualAmount: number;
}

/** Result of calculateStatePayrollContributions2026 */
export interface StatePayrollContributionResult {
  /** Total annual employee contributions */
  total: number;
  /** One entry per program with a non-zero amount */
  items: StatePayrollContributionItem[];
}

/** Annual wages under each wage definition */
export interface PayrollWageBases {
  /** Social Security wages: gross − Section 125 items (401(k) included) */
  fica: number;
  /** All wages including Section 125 salary reductions and 401(k) */
  gross?: number;
  /** Income-tax wages: gross − 401(k)/403(b) − Section 125 items */
  incomeTax?: number;
}

/**
 * Annual employee contribution for one program.
 *
 * @param program - Program parameters
 * @param coveredWages - Annual wages for this program's wage basis
 * @param ytdWages - Wages already paid this year before these wages (uses up caps)
 */
export function calculatePayrollProgram(program: StatePayrollProgram, coveredWages: number, ytdWages: number = 0): number {
  const wages = Math.max(0, coveredWages);
  const ytd = Math.max(0, ytdWages);
  const capped = program.wageBase === null ? wages : Math.min(wages, Math.max(0, program.wageBase - ytd));
  const amount = capped * program.rate;
  if (program.maxAnnual === undefined) return amount;
  const maxLeft = program.weeklyCap ? program.maxAnnual : Math.max(0, program.maxAnnual - ytd * program.rate);
  return Math.min(amount, maxLeft);
}

/**
 * Estimate 2026 mandatory employee payroll contributions for a work state.
 *
 * @param state - Work state code
 * @param wages - Annual wages: a number (used for every basis) or the wages under each definition
 * @param ytdWages - Wages already paid this year (uses up annual caps; default 0)
 */
export function calculateStatePayrollContributions2026(
  state: USState,
  wages: number | PayrollWageBases,
  ytdWages: number = 0
): StatePayrollContributionResult {
  const bases: PayrollWageBases = typeof wages === 'number' ? { fica: wages } : wages;
  const wagesFor = (p: StatePayrollProgram): number => {
    if (p.wageBasis === 'gross') return bases.gross ?? bases.fica;
    if (p.wageBasis === 'incomeTax') return bases.incomeTax ?? bases.fica;
    return bases.fica;
  };
  const programs = STATE_PAYROLL_PROGRAMS_2026[state] ?? [];
  const items = programs
    .map((p) => ({ id: p.id, name: p.name, rate: p.rate, annualAmount: calculatePayrollProgram(p, wagesFor(p), ytdWages) }))
    .filter((i) => i.annualAmount > 0);
  return { total: items.reduce((sum, i) => sum + i.annualAmount, 0), items };
}

// ============================================================================
// 2026 programs
// ============================================================================

/**
 * 2026 mandatory employee payroll contribution programs by state.
 * States not listed have none.
 */
export const STATE_PAYROLL_PROGRAMS_2026: Partial<Record<USState, StatePayrollProgram[]>> = {
  AK: [{
    id: 'AK_UI', name: 'AK unemployment insurance (employee)', rate: 0.005, wageBase: 54200, dataYear: 2026, wageBasis: 'incomeTax',
    shareNote: 'Statutory employee rate.',
    sources: [
      'https://labor.alaska.gov/estax/2026-experience-rates.html',
      'https://dol.alaska.gov/estax/faq/WagesDeductions.htm',
      'https://dol.alaska.gov/estax/documents/taxbook.pdf',
    ],
    notes: 'Alaska excludes 401(k) deferrals and Section 125 health/FSA/HSA items from wages, but dependent-care cafeteria benefits ARE wages (AK tax handbook pp. 19–20). This model does not separate dependent care from other pre-tax items, so AK contributions are slightly low when dependent-care FSA is used.',
  }],
  CA: [{
    id: 'CA_SDI', name: 'CA SDI', rate: 0.013, wageBase: null, dataYear: 2026,
    shareNote: 'Statutory; employee-paid. No wage cap since 2024.',
    sources: ['https://edd.ca.gov/en/Payroll_Taxes/Rates_and_Withholding'],
    notes: 'Wage base assumed to match Social Security wages (no cap, so only the 401(k)/Section 125 treatment matters).',
  }],
  CO: [{
    id: 'CO_FAMLI', name: 'CO FAMLI', rate: 0.0044, wageBase: 184500, dataYear: 2026, wageBasis: 'gross',
    shareNote: 'Maximum employee share: 50% of the 0.88% premium (employer may pay more).',
    sources: [
      'https://famli.colorado.gov/EMPLOYERS',
      'https://famli.colorado.gov/individuals-and-families/how-famli-works/premium-and-benefits-calculator',
  'https://famli.colorado.gov/news-article/what-to-know-about-new-famli-rules-on-wages-and-local-governments',
    ],
    notes: 'Wages are gross wages per FAMLI rules (401(k) and Section 125 included, derived from the definition). Cap is the Social Security wage base.',
  }],
  CT: [{
    id: 'CT_PL', name: 'CT Paid Leave', rate: 0.005, wageBase: 184500, dataYear: 2026,
    shareNote: 'Statutory; employee-paid, up to the Social Security wage base.',
    sources: [
      'https://www.ctpaidleave.org/remit-contributions',
      'https://www.ctpaidleave.org/-/media/ctpl/english-pdfs-and-docs/2026-annual-report-final.pdf',
    ],
    notes: 'Wages follow the FICA basis per the CT Paid Leave remittance guidance (derived).',
  }],
  DE: [{
    id: 'DE_PL', name: 'DE Paid Leave', rate: 0.004, wageBase: 184500, dataYear: 2026,
    shareNote: 'Maximum employee share: 50% of the 0.80% premium, for employers with 25+ employees (10–24 employees: parental leave only, up to 0.16%; under 10: exempt).',
    sources: [
      'https://delcode.delaware.gov/title19/c037/index.html',
      'https://labor.delaware.gov/delaware-paid-leave/employers/',
    ],
    notes: 'Employee contributions began January 1, 2025 (benefits January 1, 2026). Wages are FICA wages, so the cap is the Social Security wage base.',
  }],
  HI: [{
    id: 'HI_TDI', name: 'HI TDI', rate: 0.005, wageBase: null, maxAnnual: 7.5 * 52, weeklyCap: true, dataYear: 2026,
    shareNote: 'Maximum employee share: 0.5% of weekly wages, up to $7.50 a week (employer pays the rest).',
    sources: ['https://labor.hawaii.gov/dcd/files/2025/12/2026-Maximum-Weekly-Wage-Base.pdf'],
    notes: 'Weekly cap applied as $7.50 × 52 a year. Wage base assumed to match Social Security wages (HRS 383-11 not confirmed for 401(k)/Section 125).',
  }],
  MA: [{
    id: 'MA_PFML', name: 'MA PFML', rate: 0.0046, wageBase: 184500, dataYear: 2026, wageBasis: 'gross',
    shareNote: 'Maximum employee share of the 0.88% contribution: 0.28% medical + 0.18% family.',
    sources: [
      'https://www.mass.gov/info-details/paid-family-and-medical-leave-employer-contribution-rates-and-calculator',
  'https://malegislature.gov/Laws/GeneralLaws/PartI/TitleXXI/Chapter151A/Section1',
    ],
    notes: 'Cap is the Social Security wage base. Wages are G.L. c.151A § 1(s) wages (G.L. c.175M § 1): 401(k)/403(b) deferrals and cafeteria-plan salary reductions are included; dependent-care (§ 129) benefits are excluded but are treated as included here. DFML wage guidance was only partly accessible (fetch blocked).',
  }],
  ME: [{
    id: 'ME_PFML', name: 'ME Paid Family & Medical Leave', rate: 0.005, wageBase: 184500, dataYear: 2026,
    shareNote: 'Maximum employee share: 0.5% (15+ employees: 1% total, half may be deducted; under 15: 0.5% total, all may be deducted).',
    sources: [
      'https://www.maine.gov/paidleave/docs/2026/employers/faq/employerFAQenglish.pdf',
      'https://www.maine.gov/paidleave/docs/2024/EmployersGuidetoMainePFMLContributions.pdf',
      'https://legislature.maine.gov/statutes/26/title26sec850-A.html',
    ],
    notes: 'Cap is the Social Security wage base. Wages follow state UI/FUTA wages, so 401(k) deferrals are included and Section 125 items excluded (derived).',
  }],
  MN: [{
    id: 'MN_PL', name: 'MN Paid Leave', rate: 0.0044, wageBase: 185000, dataYear: 2026, wageBasis: 'gross',
    shareNote: 'Maximum employee share: 50% of the 0.88% premium (employer may pay more). Premiums began January 1, 2026.',
    sources: [
      'https://www.revisor.mn.gov/statutes/cite/268B.14',
      'https://www.revisor.mn.gov/statutes/cite/268B.01',
      'https://www.revisor.mn.gov/statutes/cite/268.035',
      'https://mn.gov/deed/paidleave/employers/premiums/',
    ],
    // Cap: Minn. Stat. 268B.01 subd. 43 ("taxable wages") — the Social Security
    // maximum ($184,500) rounded to the nearest $1,000 — so $185,000, which is also
    // what DEED publishes. Gross basis: § 268.035 subd. 29(b) counts 401(k)
    // deferrals and Section 125 salary reductions as wages.
    notes: 'Cap is the Social Security maximum rounded to the nearest $1,000 (Minn. Stat. 268B.01 subd. 43). Wages include 401(k) deferrals and Section 125 salary reductions (Minn. Stat. 268.035 subd. 29(b)).',
  }],
  NJ: [
    {
      id: 'NJ_TDI', name: 'NJ TDI', rate: 0.0019, wageBase: 171100, dataYear: 2026, wageBasis: 'gross',
      shareNote: 'Statutory worker contribution.',
      sources: [
        'https://www.nj.gov/labor/ea/employer-services/rate-info',
        'https://www.nj.gov/labor/ea/help/employer_handbook/taxes_wages.shtml',
        'https://nj.gov/labor/ea/assets/PDFs/EmployerAcctsGuide.pdf',
      ],
      notes: '401(k) deferrals and Section 125 salary reductions are wages (NJ employer handbook; Employer Accounts Guide).',
    },
    {
      id: 'NJ_FLI', name: 'NJ FLI', rate: 0.0023, wageBase: 171100, dataYear: 2026, wageBasis: 'gross',
      shareNote: 'Statutory worker contribution.',
      sources: ['https://www.nj.gov/labor/ea/employer-services/rate-info'],
      notes: 'Same wage definition as TDI.',
    },
    {
      id: 'NJ_UI_WF', name: 'NJ UI + workforce (worker)', rate: 0.00425, wageBase: 44800, dataYear: 2026, wageBasis: 'gross',
      shareNote: 'Statutory worker contribution: UI 0.3825% + workforce/supplemental 0.0425%.',
      sources: ['https://www.nj.gov/labor/ea/employer-services/rate-info'],
      notes: 'Same wage definition as TDI.',
    },
  ],
  NY: [
    {
      id: 'NY_SDI', name: 'NY SDI', rate: 0.005, wageBase: null, maxAnnual: 0.6 * 52, weeklyCap: true, dataYear: 2026,
      shareNote: 'Statutory maximum employee share: 0.5% of wages, up to $0.60 a week (employer may collect less).',
      sources: [
        'https://www.wcb.ny.gov/content/main/DisabilityBenefits/employer-disability-benefits.jsp',
        'https://www.nysenate.gov/legislation/laws/WKC/209',
      ],
      notes: 'Weekly cap ($0.60) is reached at $120 of weekly wages, so the wage definition does not matter in practice.',
    },
    {
      id: 'NY_PFL', name: 'NY PFL', rate: 0.00432, wageBase: null, maxAnnual: 411.91, dataYear: 2026, wageBasis: 'gross',
      shareNote: 'Employee-paid: 0.432% of gross wages, up to $411.91 a year.',
      sources: [
        'https://paidfamilyleave.ny.gov/2026',
        'https://www.nysenate.gov/legislation/laws/WKC/201',
      ],
      notes: 'Rate applies to "gross wages" (paidfamilyleave.ny.gov); inclusion of 401(k) and Section 125 is ASSUMED (WCL § 201(12) does not name them).',
    },
  ],
  OR: [
    {
      id: 'OR_PFML', name: 'Paid Leave Oregon', rate: 0.006, wageBase: 184500, dataYear: 2026,
      shareNote: 'Employee share: 60% of the 1% contribution (employers with 25+ employees pay the other 40%).',
      sources: [
        'https://www.oregon.gov/employ/NewsAndMedia/Documents/2025-11-18_Tax_Rate_2026_Press_Release.pdf',
        'https://www.oregon.gov/EMPLOY/Businesses/Tax/Pages/Current-Tax-Rate.aspx',
      'https://www.oregonlegislature.gov/bills_laws/ors/ors657b.html',
    ],
      notes: 'Section 125 health and dependent-care benefits excluded (OAR 471-070-0455); 401(k) inclusion ASSUMED. Cap is the Social Security wage base.',
    },
    {
      id: 'OR_TRANSIT', name: 'OR statewide transit tax', rate: 0.001, wageBase: null, dataYear: 2026, wageBasis: 'incomeTax',
      shareNote: 'Statutory employee tax (Measure 120, which would have raised it, failed May 2026).',
      sources: ['https://www.oregon.gov/dor/programs/businesses/Pages/Statewide-Transit-Tax.aspx'],
      notes: 'Applies to Oregon income-tax wages (ORS 316.162), so 401(k)/403(b) deferrals and Section 125 items are excluded.',
    },
  ],
  PA: [{
    id: 'PA_UC', name: 'PA unemployment compensation (employee)', rate: 0.0007, wageBase: null, dataYear: 2026,
    shareNote: 'Statutory employee rate.',
    sources: [
      'https://www.pa.gov/agencies/dli/resources/for-employers-and-educators/how-to-file/uc-tax/employee-withholding',
      'https://www.pa.gov/agencies/dli/resources/for-employers-and-educators/how-to-file/uc-tax/yearly-tax-highlights',
    ],
    notes: 'PA DLI applies the rate to total gross wages but does not say how Section 125 reductions are treated; Social Security wages (401(k) included, Section 125 excluded) are assumed.',
  }],
  RI: [{
    id: 'RI_TDI', name: 'RI TDI', rate: 0.011, wageBase: 100000, dataYear: 2026, wageBasis: 'incomeTax',
    shareNote: 'Statutory; employee-paid.',
    sources: [
      'https://dlt.ri.gov/sites/g/files/xkgbur571/files/2026-06/7.1.26%20UI%20%26%20TDI%20Quick%20Reference.pdf',
      'https://webserver.rilegislature.gov/Statutes/TITLE28/28-42/28-42-3.htm',
    ],
    notes: '401(k) deferrals and Section 125 items are not taxable wages (RIGL 28-42-3; 401(k) from DLT guidance).',
  }],
  WA: [
    {
      id: 'WA_PFML', name: 'WA Paid Leave', rate: 0.0113 * 0.7143, wageBase: 184500, dataYear: 2026, wageBasis: 'gross',
      shareNote: 'Employee share: 71.43% of the 1.13% premium, as published by ESD (employers under 50 employees pay no employer share).',
      sources: [
        'https://esd.wa.gov/node/1109',
        'https://paidleave.wa.gov/app/uploads/2025/12/Paycheck-insert-2026-1.pdf',
        'https://app.leg.wa.gov/RCW/default.aspx?cite=50A.10.030',
      'https://paidleave.wa.gov/app/uploads/2021/12/Employer-Wage-Reporting-and-Premiums-Toolkit-v25.1-2026.06.26.pdf',
    'https://app.leg.wa.gov/WAC/default.aspx?cite=192-510-025',
    ],
      notes: 'Wages are all compensation for personal services (RCW 50A.05.010; WAC 192-510-025 excludes only employer retirement/medical plan payments), so 401(k) and Section 125 salary reductions are treated as included (derived). Cap from the 2026 Employer Toolkit.',
    },
    {
      id: 'WA_CARES', name: 'WA Cares', rate: 0.0058, wageBase: null, dataYear: 2026, wageBasis: 'gross',
      shareNote: 'Statutory; employee-paid, no wage cap (approved exemptions not modelled).',
      sources: [
        'https://app.leg.wa.gov/RCW/default.aspx?cite=50B.04.080',
        'https://wacaresfund.wa.gov/employers',
      ],
      notes: 'Same gross-wage definition as Paid Leave (2026 Employer Toolkit; RCW 50B.04.010).',
    },
  ],
};
