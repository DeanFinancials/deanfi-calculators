# Changelog and Implementation Log - @deanfinancials/calculators

**Package:** @deanfinancials/calculators  
**Repository:** https://github.com/DeanFinancials/deanfi-calculators  
**npm Registry:** https://www.npmjs.com/package/@deanfinancials/calculators

This document tracks all changes, implementations, and design decisions for the calculator package.

---

## Table of Contents

- [Version 2.0.0 - Accuracy Audit and 2026 Tax Year](#version-200---2026-11-29)
- [Version 1.16.0 - Coast FIRE Calculator](#version-1160---2025-12-04)
- [Version 1.15.0 - Financial Goals Monte Carlo Calculator](#version-1150---2025-06-28)
- [Version 1.14.0 - Safe Withdrawal Rate Calculator](#version-1140---2025-12-03)
- [Version 1.13.0 - Savings Rate Calculator](#version-1130---2025-06-09)
- [Version 1.12.0 - FIRE Calculator](#version-1120---2025-06-09)
- [Version 1.11.0 - Dividend Income Calculator](#version-1110---2025-01-xx)
- [Version 1.10.0 - Roth Conversion Calculator](#version-1100---2025-01-xx)
- [Version 1.9.0 - Paycheck Calculator](#version-190---2025-01-xx)
- [Version 1.8.1 - Home Affordability Bug Fix](#version-181---2025-12-02)
- [Version 1.8.0 - Home Affordability Calculator](#version-180---2025-06-xx)
- [Version 1.7.0 - 50/30/20 Budget Calculator](#version-170---2025-01-xx)
- [Version 1.6.0 - RMD Calculator](#version-160---2025-06-21)
- [Version 1.5.0 - Emergency Fund Calculator](#version-150---2025-12-03)
- [Version 1.4.0 - CD Calculator](#version-140---2025-12-01)
- [Version 1.3.0 - Net Worth Calculator](#version-130---2025-06-14)
- [Version 1.2.1 - Budget Category & README Update](#version-121---2025-11-30)
- [Version 1.2.0 - Savings Goal Calculator](#version-120---2025-11-30)
- [Version 1.1.0 - Investment Calculator Module](#version-110---2025-01-xx)
- [Version 1.0.1 - ESM Import Path Fix](#version-101---2025-11-21)
- [Version 1.0.0 - Initial Publication](#version-100---2025-11-21)
- [Pre-Publication Development](#pre-publication-development)

---

## Version 2.0.0 - 2026-11-29

**Type:** Accuracy fixes, 2026 tax-year data, behaviour changes (MAJOR)\
**npm:** @deanfinancials/calculators@2.0.0

### Overview

This release comes from a full accuracy audit of every calculator. Each formula was hand-checked against closed-form results and official sources, and each fix was reviewed independently. Many functions now return different numbers for the same inputs. Those changes are deliberate corrections, so the release is a major version.

### Behaviour changes for existing callers

- **Default tax year is now 2026** in `calculatePaycheck`, `calculateFederalTax`, `calculateSocialSecurityTax`, `calculateMedicareTax`, `getTaxBracketInfo` and the Roth conversion helpers.
- **State income tax uses real 2026 brackets**, standard deductions, exemptions and credits for all 50 states plus DC (`stateTax2026.ts`). Previously it applied the top or flat rate to all income. The figures in `STATE_TAX_INFO` are built from the new table.
- **`PaycheckResult.totalTaxes` includes mandatory state employee payroll contributions** (`statePayroll2026.ts`): CA SDI, NJ, NY, WA, MA, OR, RI, CT, CO, DE, MN, ME, HI, AK and PA programs.
- **`additionalMedicareTax` follows the employer withholding rule** (0.9% over $200k). Liability by filing status is reported separately in `additionalMedicareLiability`.
- **Traditional 401(k)/403(b) deferrals no longer reduce Social Security and Medicare wages** (IRC 3121(v)).
- **New errors for invalid input:**
  - Unsupported state code, filing status or pay frequency in `calculatePaycheck`.
  - Non-finite inputs in `calculateCompoundInterest`.
  - Empty rates in `buildCDLadder`.
  - All-zero custom budget splits.
- **Historical data:** `HISTORICAL_RETURNS` and `HISTORICAL_DATA` now hold Damodaran (NYU Stern) annual returns for 1928–2025. They are nominal values, shared through `historicalReturns.ts`, and the arrays are frozen. Index positions have shifted.
- **SWR historical backtests** grow withdrawals by the actual CPI for each year (`historicalInflation`, default `true`).
- **Monte Carlo** uses common random numbers. Results are deterministic for a given input structure (`seed` is optional).
- **Coast FIRE:** `calculateWhenCanICoast` and related functions return `Infinity` when Coast FIRE can't be reached.
- **Social Security:** `calculateBreakEven` solves the crossover exactly and returns month-precision ages, or `null`.
- **`FIREInputs.incomeGrowthRate` is deprecated** and ignored.
- **Default changes:**
  - Financial Goals nominal returns: 10% stocks / 5% bonds / 3.3% cash.
  - Savings-rate projection growth: 0.
  - Roth conversion pays the tax from outside funds by default.
- **FHA annual MIP** follows HUD Mortgagee Letter 2023-05. **VA funding fees** use the current schedule.

### Correctness fixes (selected)

- **Debt:**
  - Credit card interest was counted twice each month.
  - Snowball and avalanche payoffs now roll freed-up payments into the next debt in the same month.
  - Mortgage `totalCost` now includes extra payments.
  - PMI cancels automatically at 78% of the original value on schedule, or at the loan midpoint (12 USC 4902).
- **Budget:**
  - Home affordability no longer returns NaN or negative values at $0 down. A new `analyzeTargetHomePrice` checks both DTI limits and the minimum down payment.
  - Emergency fund and savings goal timelines are now consistent.
  - The 50/30/20 health score now reflects the plan.
- **FIRE:**
  - Projections are consistently in real dollars.
  - Fixes to the lognormal and t-distribution models.
  - The pre-tax gross-up now uses ÷(1−t).
  - Coast milestones follow the rising coast line.
  - Savings-rate years-to-FI uses actual expenses.
- **Investment:**
  - Compound interest simulates monthly deposits.
  - CD partial periods now accrue interest.
  - Qualified dividends are stacked on ordinary income, using the 2026 brackets plus NIIT. The IRR is money-weighted.
  - The net worth projection uses growth rates by asset type.
- **Retirement:**
  - The IRS Table II (Joint Life) now uses real values.
  - RMDs grow the balance until RMDs begin.
  - The 401(k) Roth comparison uses equal take-home cost, with the match capped at the IRS deferral and compensation limits.
  - Social Security uses the exact FRA.
  - Roth conversion uses 2026 brackets and IRMAA, with a fair break-even model.

### New exports (selected)

- State tax and payroll:
  - `calculateStateIncomeTax2026`, `STATE_INCOME_TAX_RULES_2026`
  - `calculateStatePayrollContributions2026`, `STATE_PAYROLL_PROGRAMS_2026`
- Federal: `FEDERAL_TAX_BRACKETS_2026`, `STANDARD_DEDUCTIONS_2026`, `FICA_2026`, `TaxYear`
- Retirement:
  - `analyzeRetirementGoal`, `inflateToFutureDollars`, `deflateToTodaysDollars`
  - `getDeferralLimit`, `DEFERRAL_LIMITS_2026`, `COMPENSATION_LIMIT_2026`, `getMaxAnnualEmployerMatch`
  - `isQCDEligibleAccount`
- Housing: `analyzeTargetHomePrice`, `STRETCH_BACK_END_DTI_CAP`
- Investment:
  - `calculateInterestForTerm`, `CDResult.realAnnualRate`
  - `ROTH_FEDERAL_TAX_BRACKETS_2026`, `IRMAA_THRESHOLDS_2026`
  - `QUALIFIED_DIVIDEND_BRACKETS_2026`, `NIIT_THRESHOLDS`
- FIRE: `getHistoricalReturnStats`, `HISTORICAL_FIRST_YEAR`, `HISTORICAL_LAST_YEAR`

### Packaging

- `"sideEffects": false`, so bundlers can tree-shake the large data tables away from calculators that don't use them.

### Data sources

Every state rule and payroll program carries `sources` and `dataYear` fields. Figures that hadn't been officially published for 2026 by this release are computed from their indexing statute or taken from draft forms, and labelled as such in `notes`.

---

## Version 1.16.0 - 2025-12-04

**Type:** New Feature (MINOR)  
**Status:** Pending Publication  
**npm:** @deanfinancials/calculators@1.16.0

### Overview

Added dedicated Coast FIRE Calculator to the FIRE module. Coast FIRE is when you have enough invested that compound growth alone will grow your portfolio to your FIRE number by traditional retirement age, without any additional contributions. This calculator provides comprehensive Coast FIRE planning with unique features including multi-retirement age comparison, "when can I coast" reverse calculator, part-time income scenarios, risk tolerance variations, and visual trajectory projections.

### Why a Dedicated Coast FIRE Calculator?

While the existing FIRE Calculator (v1.12.0) includes Coast FIRE analysis, a dedicated calculator offers:

1. **High Search Volume & Growing Interest** - "Coast FIRE calculator" is a targeted search term
2. **Different Audience** - Appeals to those seeking flexibility, not just aggressive early retirement
3. **Deeper Analysis** - More scenarios, comparisons, and Coast FIRE-specific projections
4. **SEO Opportunity** - Competing against blog posts, not established calculators
5. **Complements Existing Suite** - FIRE, Savings Rate, SWR, Financial Goals, and now Coast FIRE

### Key Features

1. **Coast FIRE Number Calculation**:
   - Calculate how much you need TODAY to reach FIRE through growth alone
   - Based on compound growth formula accounting for inflation
   - Adjustable for different withdrawal rates and return assumptions

2. **"When Can I Coast?" Reverse Calculator**:
   - Find the exact age when you can stop aggressive saving
   - Iteratively calculates when portfolio crosses the coast line
   - Shows years to coast, portfolio at coast age, calendar year

3. **Multi-Retirement Age Comparison** (UNIQUE FEATURE):
   - Compare Coast FIRE at ages 55, 60, 65, 67 side-by-side
   - Shows FIRE number, coast number, coast age, coasting years for each
   - Color-coded for visualization
   - Differentiator from all competitors

4. **Three Trajectory Visualization**:
   - **Continue Saving**: Portfolio growth with continued contributions
   - **Coast Now**: Portfolio growth if you stop saving today
   - **Coast at Optimal Age**: Portfolio growth if you coast at calculated coast age
   - Year-by-year data for charting

5. **Part-Time Income Scenarios**:
   - Minimal ($1,000/mo), Moderate ($2,000/mo), Substantial ($3,000/mo), Barista FIRE ($1,500/mo)
   - Shows years earlier to coast with part-time income
   - Total part-time earnings through retirement
   - Perfect for Barista FIRE planning

6. **Risk Tolerance Variations**:
   - Conservative (5% real return), Moderate (6%), Aggressive (7%)
   - Shows how return assumptions affect coast number and timeline
   - Color-coded for visualization

7. **Coast FIRE Milestones**:
   - Track 25%, 50%, 75%, 100% progress toward Coast FIRE
   - Projected achievement ages for each milestone
   - Personalized descriptions and status

8. **Coast Number by Age**:
   - Shows how Coast FIRE number decreases as you approach retirement
   - Creates the "coast line" for visualization
   - Gap tracking at each age

9. **Personalized Insights & Recommendations**:
   - Status-specific advice (not-started, building, coast-ready, fire-ready)
   - Impact analysis of doubling savings
   - Coasting years calculation
   - Age-specific recommendations

### Competition Research

Analyzed the following competitors before implementation:

1. **WalletBurst Coast FIRE Calc** (tools.walletburst.com):
   - Basic inputs: age, retirement age, savings, expenses, return, inflation, SWR
   - Single chart showing net worth vs coast line
   - Our improvement: Multi-retirement age comparison, part-time income scenarios, three trajectory visualization

2. **engaging-data.com FIRE Calculator**:
   - Comprehensive FIRE calculator with Coast FIRE as sub-feature
   - Historical cycles, Monte Carlo simulation
   - Our improvement: Dedicated Coast FIRE focus, "when can I coast" reverse calc, risk tolerance variations

3. **FIRECalc** (firecalc.com):
   - Historical simulation since 1871
   - No dedicated Coast FIRE calculator
   - Our improvement: Coast FIRE-specific analysis, milestones, part-time income

4. **ChooseFI, TheWaysToWealth, BecauseMoney**:
   - Pages not found or no dedicated Coast FIRE calculators
   - Major opportunity for ranking

### New Files Created

**src/fire/coastFIRECalculator.ts:**

Complete Coast FIRE calculator with the following exports:

**Types:**
- `CoastFIRERiskTolerance` - Union: 'conservative' | 'moderate' | 'aggressive'
- `CoastFIREStatus` - Union: 'not-started' | 'building' | 'coast-ready' | 'fire-ready'
- `CoastFIREInputs` - Input interface for calculation
- `WhenCanICoastResult` - Result of reverse coast age calculation
- `CoastAgeAnalysis` - Coast analysis for different retirement ages
- `CoastNumberByAge` - Coast FIRE number at each age
- `CoastFIREYearlyProjection` - Year-by-year projection data
- `PartTimeIncomeScenario` - Part-time income scenario analysis
- `RiskToleranceScenario` - Risk tolerance impact analysis
- `CoastFIREMilestone` - Milestone tracking interface
- `RetirementAgeComparison` - Multi-retirement age comparison
- `CoastFIREResult` - Complete result interface

**Constants:**
- `RISK_TOLERANCE_RETURNS` - Return assumptions by risk level
- `COAST_FIRE_DEFAULTS` - Default input values
- `COAST_FIRE_COLORS` - Colors for visualization
- `PART_TIME_INCOME_SCENARIOS` - Part-time income templates

**Core Mathematical Functions:**
- `calculateRealReturn(nominalReturn, inflationRate)` - Calculate real return after inflation
- `calculateFIRENumberForCoast(annualExpenses, safeWithdrawalRate)` - Calculate FIRE number
- `calculateCoastFIRENumber(fireNumber, yearsToRetirement, realReturn)` - Calculate Coast FIRE target
- `calculateFutureValueNoContributions(presentValue, realReturn, years)` - Compound growth without contributions
- `calculateFutureValueWithContributions(presentValue, annualContribution, realReturn, years)` - Compound growth with contributions
- `calculateYearsToTargetNoContributions(presentValue, targetValue, realReturn)` - Years to reach target (no contributions)
- `calculateYearsToTargetWithContributions(presentValue, annualContribution, targetValue, realReturn)` - Years to reach target (with contributions)
- `determineCoastFIREStatus(currentSavings, coastFIRENumber, fireNumber)` - Determine current status
- `calculateProgress(current, target)` - Calculate progress percentage
- `getRealReturnForRiskTolerance(riskTolerance)` - Get real return for risk level

**Analysis Functions:**
- `calculateWhenCanICoast(inputs)` - Reverse calculation: find coast age
- `analyzeCoastAgesByRetirement(inputs, retirementAges)` - Coast analysis for multiple retirement ages
- `calculateCoastNumbersByAge(inputs)` - Coast numbers from current age to retirement
- `generateCoastFIREProjections(inputs)` - Year-by-year projections with three trajectories
- `generatePartTimeIncomeScenarios(inputs)` - Part-time income scenario generation
- `generateRiskToleranceScenarios(inputs)` - Risk tolerance scenario generation
- `generateCoastFIREMilestones(inputs)` - Milestone generation
- `compareRetirementAges(inputs, retirementAges)` - Multi-retirement age comparison
- `generateCoastFIREInsights(inputs, ...)` - Generate personalized insights
- `generateCoastFIRERecommendations(inputs, status, whenCanICoast)` - Generate recommendations
- `generateCoastFIREWarnings(inputs, projections)` - Generate warnings

**Main Calculation:**
- `calculateCoastFIRE(inputs)` - Main comprehensive Coast FIRE calculation

**Quick Utilities:**
- `quickCoastFIRENumber(annualExpenses, yearsToRetirement, ...)` - Quick coast number calculation
- `isCoastFIREAchieved(currentSavings, annualExpenses, yearsToRetirement, ...)` - Quick achievement check
- `quickYearsToCoastFIRE(currentSavings, monthlySavings, ...)` - Quick years to coast
- `compareCoastFIREScenarios(baseInputs, scenarios)` - Compare multiple scenarios

### Files Modified

**src/index.ts:**
- Added exports for all Coast FIRE calculator types, constants, and functions
- Total of 50+ new exports added

**README.md:**
- Added complete documentation for Coast FIRE Calculator (Section 25 in FIRE module)
- Includes code examples for all features
- Documents unique Multi-Retirement Age Comparison feature
- Shows quick utility function usage

**CHANGELOG_AND_IMPLEMENTATION_LOG.md:**
- Added Version 1.16.0 entry (this entry)
- Updated Table of Contents

### Technical Implementation Details

**Coast FIRE Number Formula:**
```typescript
// Coast FIRE = FIRE Number / (1 + realReturn)^yearsToRetirement
coastFIRENumber = fireNumber / Math.pow(1 + realReturn, yearsToRetirement);
```

**Real Return Calculation:**
```typescript
// Real return = (1 + nominal) / (1 + inflation) - 1
realReturn = (1 + expectedReturn) / (1 + inflationRate) - 1;
```

**When Can I Coast Algorithm:**
```typescript
// Iteratively find when portfolio crosses coast line
while (years < maxYears) {
  years++;
  balance = balance * (1 + realReturn) + annualContribution;
  const coastNumberAtAge = calculateCoastFIRENumber(fireNumber, retirementAge - (currentAge + years), realReturn);
  if (balance >= coastNumberAtAge) break;
}
```

**Part-Time Income Impact:**
Part-time income reduces effective expenses, lowering the FIRE number needed:
```typescript
effectiveExpenses = Math.max(annualExpenses - partTimeIncome, annualExpenses * 0.2);
```

### Research Documentation Links

The following sources were consulted during implementation:

1. **WalletBurst Coast FIRE Calculator**: https://tools.walletburst.com/tools/coast-fire-calc/
2. **engaging-data FIRE Calculator**: https://engaging-data.com/fire-calculator/
3. **FIRECalc**: https://firecalc.com/
4. **Mr. Money Mustache on Coast FIRE**: https://www.mrmoneymustache.com/
5. **ChooseFI Coast FI**: https://www.choosefi.com/coast-fi/

### Breaking Changes

None - this is an additive feature release.

### Migration Notes

No migration needed. New exports are available immediately after updating.

### Testing Notes

The calculator should be tested with:
1. Various current ages and retirement ages
2. Different savings rates ($0, low, high)
3. Already achieved Coast FIRE scenarios
4. Already achieved full FIRE scenarios
5. Part-time income combinations
6. Risk tolerance variations
7. Edge cases: 0 savings, very long horizons, negative gaps

### Next Steps After Publishing

1. Update deanfi-website to @deanfinancials/calculators@1.16.0
2. Create Coast FIRE Calculator page in deanfi-website
3. Follow CALCULATOR_PAGE_CHECKLIST.md for UI implementation
4. Add Multi-Retirement Age Comparison visualization
5. Add Three Trajectory chart (continued saving vs coast now vs optimal)
6. Create educational content about Coast FIRE concept
7. SEO optimization for "coast fire calculator" keywords

---

## Version 1.15.0 - 2025-06-28

**Type:** New Feature (MINOR)  
**Status:** Pending Publication  
**npm:** @deanfinancials/calculators@1.15.0

### Overview

Added comprehensive Financial Goals Monte Carlo Calculator to the FIRE module. This calculator provides advanced Monte Carlo simulation for long-term financial goal planning with 4 return models (historical, forecasted, statistical, parameterized), multiple cashflow goals with life stages, linear glide path transitions, and comprehensive sequence of returns risk analysis. Inspired by Portfolio Visualizer's Monte Carlo simulation.

### Key Features

1. **Four Simulation Models**:
   - **Historical**: Random sampling from 1926-2023 actual market returns
   - **Forecasted**: User-specified mean and standard deviation
   - **Statistical**: Returns with correlations between assets (Cholesky decomposition)
   - **Parameterized**: Choose distribution type (Normal, LogNormal, T-distribution)

2. **Life Stage Planning**:
   - Define multiple life stages with different income/expense patterns
   - Accumulation, Pre-Retirement, Retirement phases
   - Inflation-adjusted contributions and withdrawals
   - Customizable start/end ages for each stage

3. **Multiple Cashflow Goals**:
   - Define specific financial goals (college, home purchase, travel, etc.)
   - Target age and amount for each goal
   - Priority levels for goal funding order
   - Inflation adjustment options
   - Goal achievement rate tracking

4. **Glide Path Asset Allocation**:
   - Linear transition from aggressive to conservative
   - Customizable start/end allocations
   - Configurable transition period (e.g., ages 55-65)
   - Three transition types: linear, accelerated, decelerated

5. **Sequence of Returns Risk Analysis**:
   - Impact score (0-100) measuring vulnerability
   - Critical period identification (most vulnerable ages)
   - Early years correlation with outcomes
   - Risk mitigation recommendations

6. **Comprehensive Outcome Analysis**:
   - Success probability (all goals met)
   - Partial success probability (some goals met)
   - Percentile outcomes (P5, P10, P25, P50, P75, P90, P95)
   - Year-by-year projections with survival rates
   - Individual simulation paths for visualization

7. **UNIQUE FEATURE: Life Stage Scenario Planner**:
   - Compare up to 4 complete life scenarios side-by-side
   - Different career paths, retirement ages, spending patterns
   - Each scenario shows success probability, median outcome, insights
   - Color-coded for visualization
   - Differentiator from all competitors

### Competition Research

Analyzed the following competitors before implementation:

1. **Portfolio Visualizer** (portfoliovisualizer.com):
   - Monte Carlo simulation with historical, forecasted, statistical, parameterized models
   - Multiple cashflow events
   - Asset allocation modeling
   - Our improvement: Life Stage Scenario Planner for complete life path comparison

2. **engaging-data.com FIRE Calculator**:
   - Basic Monte Carlo simulation
   - Historical cycles analysis
   - Our improvement: 4 simulation models vs their 1, life stages vs single phase

3. **FIRECalc**:
   - Historical simulation since 1871
   - Focus on withdrawal rate safety
   - Our improvement: Multiple goals, glide paths, parameterized distributions

4. **Early Retirement Now**:
   - Extensive safe withdrawal rate research
   - Blog-based calculators
   - Our improvement: Full UI integration, life stage comparison

### New Files Created

**src/fire/financialGoals.ts:**

Complete Financial Goals Monte Carlo calculator with the following exports:

**Types:**
- `FinancialGoalsSimulationModel` - Union: 'historical' | 'forecasted' | 'statistical' | 'parameterized'
- `FinancialGoalsDistributionType` - Union: 'normal' | 'logNormal' | 'tDistribution'
- `FinancialGoalsCashflowGoal` - Goal with name, targetAge, amount, inflationAdjusted, priority
- `FinancialGoalsLifeStage` - Stage with name, startAge, endAge, contributions, withdrawals
- `FinancialGoalsGlidePath` - Glide path configuration with start/end allocations
- `FinancialGoalsForecastedReturns` - User-specified mean/stdDev for forecasted model
- `FinancialGoalsStatisticalReturns` - Returns with correlations for statistical model
- `FinancialGoalsParameterizedReturns` - Distribution type options for parameterized model
- `FinancialGoalsAssetAssumptions` - Default assumptions for asset classes
- `FinancialGoalsInputs` - Complete input interface for calculation
- `FinancialGoalsYearlyProjection` - Year-by-year projection data
- `FinancialGoalsSimulationPath` - Individual simulation path data
- `FinancialGoalsGoalAchievementRate` - Achievement metrics per goal
- `FinancialGoalsSequenceRiskAnalysis` - Sequence of returns analysis
- `FinancialGoalsSensitivityAnalysis` - Input sensitivity analysis
- `FinancialGoalsLifeStageScenario` - Scenario comparison data
- `FinancialGoalsResult` - Complete result interface

**Constants:**
- `FINANCIAL_GOALS_HISTORICAL_DATA` - Stocks, bonds, inflation returns 1926-2023
- `FINANCIAL_GOALS_DEFAULT_ASSET_ASSUMPTIONS` - Default mean/stdDev for assets
- `FINANCIAL_GOALS_SCENARIO_COLORS` - Colors for scenario visualization

**Main Functions:**
- `calculateFinancialGoals(inputs)` - Main comprehensive calculation (10,000 simulations default)
- `runSingleSimulation(inputs, simulationId)` - Execute single Monte Carlo path

**Return Generation Functions:**
- `generateHistoricalReturns(numYears)` - Sample from 1926-2023 historical data
- `generateForecastedReturns(inputs)` - Generate returns from user assumptions
- `generateStatisticalReturns(inputs)` - Generate correlated returns (Cholesky)
- `generateParameterizedReturns(inputs)` - Generate from chosen distribution

**Analysis Functions:**
- `analyzeSequenceOfReturnsRisk(simulations, inputs)` - Sequence risk analysis
- `generateLifeStageScenarios(baseInputs, scenarios)` - Scenario comparison
- `runSensitivityAnalysis(inputs)` - Input sensitivity testing

**Quick Utility Functions:**
- `quickFinancialGoalsSuccessProbability(...)` - Quick success probability estimate
- `calculateRequiredPortfolioForGoals(...)` - Required portfolio for goals
- `calculateYearsToFinancialIndependence(...)` - Years to reach FI number

**Internal Utility Functions:**
- `generateNormalRandom()` - Box-Muller transform for normal distribution
- `generateLogNormalRandom(mean, stdDev)` - Log-normal distribution
- `generateTDistributionRandom(df)` - Student's t-distribution
- `choleskyDecomposition(correlations)` - For correlated returns
- `applyCorrelation(uncorrelated, choleskyMatrix)` - Apply correlations
- `calculateAllocation(inputs, age)` - Get allocation at given age (with glide path)
- `percentile(arr, p)` - Calculate percentile from array

### Files Modified

**src/index.ts:**
- Added exports for all Financial Goals calculator types, constants, and functions
- Used TypeScript "as" aliasing to avoid conflicts with existing exports:
  - `SimulationModel` → `FinancialGoalsSimulationModel`
  - `SequenceRiskAnalysis` → `FinancialGoalsSequenceRiskAnalysis`
  - `SCENARIO_COLORS` → `FINANCIAL_GOALS_SCENARIO_COLORS`

**README.md:**
- Added complete documentation for Financial Goals Calculator (Section 24 in FIRE module)
- Includes code examples for all 4 simulation models
- Documents life stages, cashflow goals, glide paths
- Shows quick utility function usage
- Documents unique Life Stage Scenario Planner feature

**CHANGELOG_AND_IMPLEMENTATION_LOG.md:**
- Added Version 1.15.0 entry (this entry)
- Updated Table of Contents

### Technical Implementation Details

**Monte Carlo Engine:**
- Default 10,000 simulations for statistical significance
- Box-Muller transform for normal distribution
- Cholesky decomposition for correlated returns
- Year-by-year portfolio evolution with contributions/withdrawals

**Glide Path Implementation:**
```typescript
// Linear interpolation between start and end allocations
const progress = (currentAge - transitionStartAge) / (transitionEndAge - transitionStartAge);
const stocks = startAllocation.stocks + progress * (endAllocation.stocks - startAllocation.stocks);
```

**Statistical Correlations (Cholesky Decomposition):**
```typescript
// Generates correlated returns from uncorrelated normal samples
// Lower triangular matrix multiplication preserves correlation structure
```

**Parameterized Distributions:**
- **Normal**: Standard Box-Muller
- **LogNormal**: exp(normal) - 1, ensures returns can't go below -100%
- **T-Distribution**: Normal / sqrt(chi-squared/df) for fat tails

### Research Documentation Links

The following sources were consulted during implementation:

1. **Portfolio Visualizer Monte Carlo**: https://www.portfoliovisualizer.com/monte-carlo-simulation
2. **engaging-data FIRE Calculator**: https://engaging-data.com/fire-calculator/
3. **FIRECalc**: https://firecalc.com/
4. **Early Retirement Now SWR Series**: https://earlyretirementnow.com/safe-withdrawal-rate-series/
5. **Trinity Study**: https://www.onefpa.org/journal/Pages/Portfolio%20Success%20Rates%20Where%20to%20Draw%20the%20Line.aspx
6. **Cholesky Decomposition**: https://en.wikipedia.org/wiki/Cholesky_decomposition
7. **Box-Muller Transform**: https://en.wikipedia.org/wiki/Box%E2%80%93Muller_transform

### Breaking Changes

None - this is an additive feature release.

### Migration Notes

No migration needed. New exports are available immediately after updating.

### Testing Notes

The calculator should be tested with:
1. Historical model with various time horizons (30, 40, 50 years)
2. Multiple life stages with transitions
3. Glide path allocations (verify allocation at each age)
4. Multiple cashflow goals with priorities
5. Edge cases: zero contributions, 100% stock allocation, very long horizons

### Next Steps After Publishing

1. Update deanfi-website to @deanfinancials/calculators@1.15.0
2. Create Financial Goals Monte Carlo Calculator page in deanfi-website
3. Follow CALCULATOR_PAGE_CHECKLIST.md for UI implementation
4. Add Life Stage Scenario Planner visualization
5. Create educational content about Monte Carlo simulation

---

## Version 1.14.0 - 2025-12-03

**Type:** New Feature (MINOR)  
**Status:** Published  
**npm:** @deanfinancials/calculators@1.14.0

### Overview

Added comprehensive Safe Withdrawal Rate (SWR) Calculator to the FIRE module. This calculator provides Trinity Study-based analysis, historical simulation using market data from 1926, Monte Carlo simulation, sequence of returns risk analysis, and multiple withdrawal strategies. The unique feature is the "What-If Scenario Comparator" allowing users to compare up to 4 scenarios simultaneously.

### Key Features

1. **Historical Success Rate Analysis**:
   - Tests every starting year from 1926-present
   - Based on actual S&P 500 and bond market returns
   - Trinity Study success rates for different withdrawal rates

2. **Monte Carlo Simulation**:
   - 10,000 random simulations using expected returns and volatility
   - Portfolio allocation-based return assumptions
   - Comprehensive outcome distribution analysis

3. **Multiple Withdrawal Rates**:
   - Compare 3%, 3.5%, 4%, 4.5%, 5% withdrawal rates
   - Success rate at each level
   - Percentile outcomes (P10, P25, P50, P75, P90)

4. **Variable Withdrawal Strategies**:
   - **Fixed**: Traditional 4% rule - inflation-adjusted
   - **Percentage**: Fixed % of current portfolio
   - **Guardrails**: Guyton-Klinger approach with upper/lower limits
   - **Dynamic**: Variable % based on portfolio performance
   - **Floor-Ceiling**: Min/max withdrawal constraints

5. **Time Horizon Comparison**:
   - 30-year (traditional retirement)
   - 40-year (early retirement / FIRE)
   - 50-year (very early retirement)
   - Recommended SWR for each horizon

6. **Sequence of Returns Risk Analysis**:
   - Best/worst historical starting years
   - Impact of first 5 years returns
   - Risk mitigation recommendations

7. **UNIQUE FEATURE: What-If Scenario Comparator**:
   - Compare up to 4 scenarios simultaneously
   - Each scenario shows success rate, median outcome, worst case
   - Color-coded for visualization
   - Includes scenario-specific insights

### New Files Created

**src/fire/swrCalculator.ts:**

Complete SWR calculator with the following exports:

**Types:**
- `PortfolioAllocation` - Union: '100-0' | '75-25' | '60-40' | '50-50' | '25-75' | '0-100'
- `SWRWithdrawalStrategy` - Union: 'fixed' | 'percentage' | 'guardrails' | 'dynamic' | 'floor-ceiling'
- `SimulationMethod` - Union: 'historical' | 'monte-carlo'
- `SWRInputs` - Input interface for calculation
- `SWRYearlyData` - Year-by-year simulation data
- `SimulationResult` - Single simulation outcome
- `WithdrawalRateSuccess` - Success metrics at a withdrawal rate
- `TimeHorizonComparison` - Comparison across time horizons
- `SequenceRiskAnalysis` - Sequence of returns risk data
- `WhatIfScenario` - What-If comparison scenario
- `SWRResult` - Complete result interface

**Constants:**
- `HISTORICAL_RETURNS` - Stocks and bonds returns 1926-2023
- `TRINITY_STUDY_RATES` - Success rates by allocation and withdrawal rate
- `EXPECTED_RETURNS` - Mean/stdDev by portfolio allocation
- `SWR_COLORS` - Color coding for success rate visualization
- `SCENARIO_COLORS` - Colors for What-If scenarios

**Functions:**
- `calculateSWR(inputs)` - Main comprehensive calculation
- `runHistoricalSimulation(inputs, startYearIndex)` - Single historical simulation
- `runMonteCarloSimulation(inputs, simulationId)` - Single Monte Carlo run
- `runAllSimulations(inputs)` - Run all simulations (historical or Monte Carlo)
- `calculateWithdrawalRateComparison(inputs, rates)` - Compare multiple withdrawal rates
- `calculateTimeHorizonComparison(inputs, horizons)` - Compare time horizons
- `analyzeSequenceRisk(simulations)` - Analyze sequence of returns risk
- `generateWhatIfScenarios(baseInputs, scenarios)` - Generate What-If comparisons
- `quickWithdrawalRate(annualWithdrawal, portfolioValue)` - Quick rate calculation
- `quickSuccessRate(withdrawalRate, allocation, years)` - Quick Trinity Study lookup
- `calculateSafeWithdrawal(portfolioValue, withdrawalRate)` - Annual/monthly amounts
- `calculatePortfolioNeeded(desiredAnnualIncome, withdrawalRate)` - Portfolio for income
- `compareSWRScenarios(baseInputs, scenarios)` - Quick scenario comparison

**Utility Functions:**
- `getBlendedReturn(allocation, yearIndex)` - Blended stock/bond return
- `generateRandomReturn(mean, stdDev)` - Box-Muller normal distribution
- `percentile(arr, p)` - Calculate percentile from array
- `standardDeviation(arr)` - Calculate standard deviation

### Files Modified

**src/index.ts:**
- Added exports for all SWR calculator types, constants, and functions

**README.md:**
- Added complete documentation for SWR Calculator (Section 23 in FIRE module)
- Includes code examples, type definitions, strategy explanations
- Documents unique What-If Scenario Comparator feature

**CHANGELOG_AND_IMPLEMENTATION_LOG.md:**
- Added Version 1.14.0 entry

### Competition Research

Analyzed competitors before implementation:
- **engaging-data.com**: Historical cycles, Monte Carlo, sensitivity analysis
- **FIRECalc**: Historical simulation since 1871
- **Portfolio Visualizer**: Monte Carlo with multiple withdrawal models
- **cFIREsim**: Advanced simulations
- **Early Retirement Now**: 60+ part SWR series, CAPE-based rules
- **ThePoorSwiss**: Trinity Study breakdown

Our unique differentiator: **What-If Scenario Comparator** - compare 4 scenarios simultaneously with visual timeline showing when each fails/succeeds.

### Usage Example

```typescript
import { calculateSWR, quickSuccessRate } from '@deanfinancials/calculators';

// Full analysis
const result = calculateSWR({
  portfolioValue: 1000000,
  annualWithdrawal: 40000,
  retirementYears: 30,
  allocation: '60-40',
  strategy: 'fixed'
});

console.log(result.successRate);        // ~95%
console.log(result.maxSafeWithdrawalRate); // 0.04
console.log(result.whatIfScenarios);    // 4 scenario comparisons

// Quick lookup
const success = quickSuccessRate(0.04, '60-40', 30); // ~95%
```

---

## Version 1.13.0 - 2025-06-09

**Type:** New Feature (MINOR)  
**Status:** Published  
**npm:** @deanfinancials/calculators@1.13.0

### Overview

Added comprehensive Savings Rate Calculator to the FIRE module. This calculator is inspired by Mr. Money Mustache's famous "Shockingly Simple Math" article that shows how savings rate is the most important factor in determining years to financial independence. Provides multiple calculation methods, FIRE community benchmarks, detailed projections, and comparison tools.

### Key Features

1. **Three Savings Rate Calculation Methods**:
   - **Gross Method**: `savings / gross income` - Simple, commonly used
   - **Net Method**: `savings / net income` - More accurate for tax situation
   - **Post-Tax-Adjusted Method**: `savings / (net income + employer retirement contributions)` - FIRE community preferred

2. **Years to Financial Independence Chart**:
   - Interactive chart data based on MMM's famous table
   - Shows how savings rate directly determines years to retirement
   - Accounts for investment return and safe withdrawal rate assumptions

3. **FIRE Community Benchmarks**:
   - **Very Low (10%)**: 51 years to FI
   - **Low (20%)**: 37 years to FI
   - **Moderate (30%)**: 28 years to FI
   - **Good (40%)**: 22 years to FI
   - **High (50%)**: 17 years to FI - "Standard FIRE target"
   - **Very High (60%)**: 12.5 years to FI
   - **Extreme (70%)**: 8.5 years to FI - "Aggressive FIRE"
   - **Ultra (75%)**: 7 years to FI
   - **Maximum (80%)**: 5.5 years to FI - "Extreme early retirement"

4. **Savings Projections**: Year-by-year projections with compound growth
5. **Scenario Comparison**: Compare different savings strategies side-by-side
6. **Actionable Insights**: Personalized recommendations based on current rate
7. **Reverse Calculator**: Calculate required savings rate for target years to FI

### New Files Created

**src/fire/savingsRateCalculator.ts:**

Complete savings rate calculator with the following exports:

**Types:**
- `SavingsRateMethod` - Union type: 'gross' | 'net' | 'post-tax-adjusted'
- `FIREBenchmark` - Interface for benchmark with rate, years, tier, description, color
- `SavingsRateInputs` - Input interface for calculation
- `YearsToRetirementChartPoint` - Interface for chart data points
- `SavingsProjection` - Interface for year-by-year projections
- `SavingsRateScenario` - Interface for scenario comparison
- `SavingsRateResult` - Complete result interface with all analysis

**Constants:**
- `FIRE_BENCHMARKS` - Array of 9 FIRE community benchmark tiers
- `DEFAULT_ASSUMPTIONS` - Default values: 5% real return, 4% SWR

**Functions:**
- `calculateSavingsRateAnalysis(inputs)` - Main comprehensive calculation
- `quickYearsToFI(savingsRate, initialSavings, annualIncome)` - Quick years calculation
- `generateYearsToRetirementChart(options)` - Generate chart data points
- `getBenchmarksWithStatus(currentRate)` - Get benchmarks with achievement status
- `calculateAllSavingsRates(inputs)` - Calculate using all three methods
- `savingsRateForYearsToFI(targetYears, investmentReturn, withdrawalRate)` - Reverse calculation
- `getSavingsRateTable()` - Get full MMM-style reference table
- `compareSavingsRateScenarios(baseInputs, scenarios)` - Compare multiple scenarios

### Files Modified

**src/index.ts:**
- Added exports for all Savings Rate Calculator types, constants, and functions
- Renamed `SavingsScenario` to `SavingsRateScenario` to avoid conflict with existing export
- Renamed `compareSavingsScenarios` to `compareSavingsRateScenarios` to avoid conflict
- Total of 19 new exports added

### Implementation Details

#### MMM "Shockingly Simple Math" Formula

The years to financial independence is calculated using the future value of annuity formula:

```
Years to FI = ln((annualSavings/SWR + currentSavings) / currentSavings) / ln(1 + realReturn)
```

Where:
- `annualSavings` = Annual amount saved
- `SWR` = Safe Withdrawal Rate (typically 4%)
- `currentSavings` = Existing portfolio value
- `realReturn` = Investment return minus inflation

For starting from zero:
```
Years to FI = ln(1 + (savingsRate/SWR) * (1/investmentReturn)) / ln(1 + investmentReturn)
```

#### Key Insight from MMM Article

The revolutionary insight is that your savings rate determines your working years, NOT your income level:
- A 50% savings rate = ~17 years to FI regardless of whether you earn $50k or $500k
- Each percentage point increase in savings rate accelerates retirement by months/years
- The relationship is non-linear - higher rates have exponentially more impact

#### Three Calculation Methods Explained

1. **Gross Method**: Most conservative, easiest to calculate
   ```
   savingsRate = totalSavings / grossIncome
   ```

2. **Net Method**: More accurate reflection of available money
   ```
   savingsRate = totalSavings / (grossIncome - taxes)
   ```

3. **Post-Tax-Adjusted Method**: FIRE community standard
   ```
   savingsRate = totalSavings / (netIncome + employerRetirementContributions)
   ```

### Testing Verification

Verified calculations against:
1. Mr. Money Mustache "Shockingly Simple Math" original table
2. Cross-validated with multiple FIRE calculators
3. Confirmed benchmark tiers match community standards

### Documentation References

- [Mr. Money Mustache - The Shockingly Simple Math Behind Early Retirement](https://www.mrmoneymustache.com/2012/01/13/the-shockingly-simple-math-behind-early-retirement/)
- FIRE community standard methodology
- Trinity Study for safe withdrawal rate basis

---

## Version 1.12.0 - 2025-06-09

**Type:** New Feature (MINOR)  
**Status:** Published  
**npm:** @deanfinancials/calculators@1.12.0

### Overview

Added comprehensive FIRE (Financial Independence, Retire Early) Calculator to a new retirement module. This calculator helps users determine their FIRE number, years to financial independence, and stress test their retirement plan against historical market crashes. Supports multiple FIRE types: Traditional, Lean, Fat, Coast, and Barista FIRE.

### Key Features

1. **FIRE Number Calculation** - Calculate required portfolio based on expenses and withdrawal rate
2. **Years to FIRE** - Project when financial independence will be achieved
3. **Multiple FIRE Types** - Support for Traditional, Lean, Fat, Coast, and Barista FIRE
4. **Coast FIRE** - Calculate when you can stop saving and let investments grow
5. **Barista FIRE** - Calculate part-time income needed to bridge gap
6. **Portfolio Projections** - Year-by-year projections with contributions and returns
7. **Historical Stress Tests** - Test plan against 2008, 2000, 1973, 1929 crashes
8. **Sensitivity Analysis** - How changes in variables affect FIRE timeline
9. **FIRE Milestones** - Track progress to 25%, 50%, 75%, 100% of goal
10. **Social Security Integration** - Factor in future benefits
11. **Success Probability** - Monte Carlo-style probability assessment

### New Files Created

**src/fire/fireCalculator.ts:**

Complete FIRE calculator with the following exports:

**Types:**
- `FIREType` - Union type: 'lean' | 'regular' | 'fat' | 'coast' | 'barista'
- `FIREInputs` - Complete input interface for FIRE calculation
- `FIREStressTestScenario` - Interface for historical crash scenario
- `FIREStressTestResult` - Result interface for stress test
- `FIREYearlyProjection` - Interface for year-by-year portfolio projections
- `FIRESensitivityResult` - Interface for sensitivity analysis results
- `FIREMilestone` - Interface for milestone tracking
- `FIREResult` - Complete result interface with all projections and analysis

**Constants:**
- `FIRE_MULTIPLIERS` - Expense multipliers for each FIRE type (lean: 0.7, regular: 1.0, fat: 1.5)
- `HISTORICAL_CRISES` - Pre-defined historical market crash scenarios with recovery data

**Functions:**
- `calculateFIRENumber(annualExpenses, withdrawalRate, fireType)` - Calculate FIRE number based on type
- `calculateYearsToFire(currentSavings, fireNumber, annualSavings, realReturn)` - Years until FIRE
- `runStressTest(portfolio, annualWithdrawal, scenario)` - Test portfolio against market crash
- `calculateCoastFIRE(currentAge, targetRetirementAge, fireNumber, realReturn)` - Coast FIRE calculation
- `calculateBaristaFIRE(currentSavings, fireNumber, annualExpenses, realReturn)` - Barista FIRE gap
- `generateProjections(inputs)` - Generate year-by-year portfolio projections
- `runSensitivityAnalysis(inputs, baselineYears)` - Analyze impact of variable changes
- `calculateMilestones(inputs, fireNumber)` - Track progress milestones
- `calculateFIRE(inputs)` - Main comprehensive FIRE calculation function

### Files Modified

**src/index.ts:**
- Added exports for all FIRE Calculator types, constants, and functions with `.js` extension
- Added new 'fire' module category
- Total of 18 new exports added

### Implementation Details

#### FIRE Type Multipliers
Different FIRE strategies use different expense multipliers:
- **Lean FIRE (0.7x)** - Minimal lifestyle, 70% of current expenses
- **Regular FIRE (1.0x)** - Standard 4% rule with full expenses
- **Fat FIRE (1.5x)** - Luxury retirement, 150% of expenses

#### Historical Stress Tests
Pre-configured historical market crises for stress testing:
- **2008 Financial Crisis** - -37% peak drop, 5.5 year recovery
- **2000 Dot-Com Crash** - -49% peak drop, 7 year recovery  
- **1973-74 Oil Crisis** - -48% peak drop, 7.5 year recovery
- **1929 Great Depression** - -89% peak drop, 25 year recovery

#### Coast FIRE Formula
Calculate the amount needed today to coast to full FIRE:
```
coastAmount = fireNumber / (1 + realReturn)^yearsToRetirement
```

#### Barista FIRE Calculation
Calculate the gap between safe withdrawal and expenses:
```
annualGap = annualExpenses - (currentSavings * withdrawalRate)
monthlyPartTimeNeeded = annualGap / 12
```

### Technical Notes

- All calculations use real returns (nominal return - inflation)
- Stress tests simulate sequence of returns risk
- Sensitivity analysis tests ±1% and ±2% for withdrawal and return rates
- Progress tracking shows years/ages for each 25% milestone
- Social Security integration adjusts required FIRE number

### Documentation References

- Trinity Study (1998) - Foundation of 4% safe withdrawal rate
- Updated research on safe withdrawal rates for early retirement
- Historical S&P 500 data for market crisis scenarios

---

## Version 1.11.0 - 2025-01-XX

**Type:** New Feature (MINOR)  
**Status:** In Progress  
**npm:** @deanfinancials/calculators@1.11.0

### Overview

Added comprehensive Dividend Income Calculator to the investment module. This calculator helps users analyze dividend income, yield, DRIP (dividend reinvestment) growth, and passive income projections with tax optimization. Unique feature includes a Dividend Stability Score (0-100) that assesses the reliability of dividend-paying stocks based on historical growth, payout ratio, sector stability, and market cap.

### Key Features

1. **Dividend Income Projection** - Multi-year income projections with or without DRIP
2. **Dividend Yield Calculator** - Calculate yield from stock price and dividend amount
3. **DRIP Analysis** - Compare reinvested vs cash dividend strategies
4. **Dividend Tax Optimization** - Qualified vs ordinary dividend tax calculation with 2024 brackets
5. **Dividend Stability Score** - Unique 0-100 scoring system assessing dividend reliability
6. **Dividend Aristocrat/King Detection** - Identify stocks with 25+ or 50+ years of dividend growth
7. **Required Investment Calculator** - Calculate portfolio size needed for target income
8. **Yield on Cost Tracking** - Track effective yield on original investment over time
9. **Multi-Scenario Comparison** - Compare different dividend strategies (high yield vs growth)
10. **Years-to-Goal Calculator** - Estimate time to reach passive income targets
11. **Inflation-Adjusted Projections** - Real purchasing power of future dividends

### New Files Created

**src/investment/dividendCalculator.ts:**

Complete dividend income calculator with the following exports:

**Types:**
- `DividendTaxFilingStatus` - Union type: 'single' | 'married-filing-jointly' | 'married-filing-separately' | 'head-of-household'
- `DividendFrequency` - Union type: 'monthly' | 'quarterly' | 'semi-annually' | 'annually'
- `DividendStabilityRating` - Union type: 'excellent' | 'good' | 'moderate' | 'poor' | 'risky'
- `DividendIncomeInputs` - Complete input interface for dividend income calculation
- `DividendYieldInputs` - Input interface for yield calculation
- `DividendYieldResult` - Result interface for yield calculation
- `YearlyDividendProjection` - Interface for year-by-year dividend projections
- `DividendTaxBreakdown` - Interface for tax calculation breakdown
- `DividendStabilityInputs` - Input interface for stability assessment
- `DividendStabilityAssessment` - Result interface for stability score
- `DividendIncomeResult` - Complete result interface with all projections
- `DividendScenarioComparison` - Interface for scenario comparison results

**Constants:**
- `DIVIDEND_TAX_BRACKETS_2024` - Qualified dividend tax brackets for all filing statuses
- `STANDARD_DEDUCTIONS_2024` - Standard deductions by filing status

**Functions:**
- `calculateDividendYield(inputs)` - Calculate dividend yield from price and dividend
- `quickDividendYield(stockPrice, annualDividend)` - Quick yield percentage calculation
- `calculateRequiredInvestment(targetIncome, dividendYield)` - Calculate portfolio needed for income
- `assessDividendStability(inputs)` - Unique dividend stability assessment (0-100 score)
- `calculateDividendTaxBreakdown(inputs)` - Calculate qualified vs ordinary dividend taxes
- `calculateDividendIncome(inputs)` - Main comprehensive calculation function
- `compareDividendScenarios(scenarios, yearsToProject)` - Compare multiple dividend strategies
- `estimateYearsToGoal(principal, targetIncome, currentYield, dividendGrowthRate, annualAddition, reinvest)` - Calculate years to income goal

### Files Modified

**src/index.ts:**
- Added exports for all Dividend Income Calculator types, constants, and functions with `.js` extension
- Total of 26 new exports added

### Implementation Details

#### Dividend Stability Score (Unique Feature)
The dividend stability assessment is a unique feature that competitors don't offer. It calculates a score (0-100) based on multiple factors:

```typescript
const stability = assessDividendStability({
  yearsOfConsecutiveGrowth: 25,
  averageGrowthRate: 7,
  payoutRatio: 45,
  sectorStability: 'high',
  marketCap: 'large-cap',
  hasReducedDividend: false
});
// Result: { stabilityScore: 92, stabilityRating: 'excellent', isDividendAristocrat: true, ... }
```

**Scoring Components:**
- Base Score: Years of consecutive dividend growth (max 35 points)
- Growth Rate: Average annual dividend growth (max 15 points)
- Payout Ratio: Sustainable payout ratio penalty/bonus (max 20 points)
- Sector Stability: Industry stability factor (max 10 points)
- Market Cap: Size stability factor (max 10 points)
- Dividend History: Penalty for cuts/suspensions (up to -30 points)

**Rating Scale:**
| Score Range | Rating | Description |
|-------------|--------|-------------|
| 85-100 | Excellent | Dividend Kings/Aristocrats - Very reliable |
| 70-84 | Good | Strong history, low risk |
| 50-69 | Moderate | Reasonable stability, some concerns |
| 30-49 | Poor | Higher risk, inconsistent history |
| 0-29 | Risky | High probability of dividend cut |

#### Qualified Dividend Tax Rates
Uses 2024 qualified dividend tax brackets (0%, 15%, 20%) based on taxable income and filing status:

```typescript
// 2024 Qualified Dividend Tax Brackets
const DIVIDEND_TAX_BRACKETS_2024 = {
  'single': [
    { min: 0, max: 47025, rate: 0 },
    { min: 47026, max: 518900, rate: 15 },
    { min: 518901, max: Infinity, rate: 20 }
  ],
  // ... other filing statuses
};
```

### Testing Verification

```bash
npm run build  # TypeScript compilation successful
```

All types properly exported and calculator functions work as documented.

### Documentation Updates

**README.md:**
- Added comprehensive documentation for Dividend Income Calculator
- Includes all code examples for each function
- Added tax bracket reference tables
- Added "Features That Competitors Don't Have" section highlighting unique capabilities
- Renumbered subsequent calculators (15 → 16, 16 → 17, etc.)

---

## Version 1.10.0 - 2025-01-XX

**Type:** New Feature (MINOR)  
**Status:** Published  
**npm:** @deanfinancials/calculators@1.10.0

### Overview

Added comprehensive Roth IRA Conversion Calculator to the retirement module. This calculator helps users analyze the tax implications of converting Traditional IRA, 401(k), or other pre-tax retirement accounts to Roth IRA. Features include break-even analysis, optimal conversion amount recommendations, bracket-filling strategy (a unique feature), multi-year projections comparing traditional vs Roth paths, and scenario comparisons for different conversion amounts.

### Key Features

1. **Tax Impact Analysis** - Calculate federal and state tax on any conversion amount with marginal bracket identification
2. **Break-Even Analysis** - Determine how many years until Roth conversion benefits outweigh upfront tax cost
3. **Optimal Conversion Calculator** - Recommends conversion amount based on current bracket and income
4. **Bracket-Filling Strategy** - Unique feature showing exact amount to convert to fill current tax bracket without pushing into higher bracket
5. **Multi-Year Projections** - Year-by-year comparison of Traditional vs Roth balances and tax implications
6. **Scenario Comparison** - Compare no conversion, partial conversion, and full conversion strategies
7. **Account Type Support** - Traditional IRA, 401(k), 403(b), SEP IRA, SIMPLE IRA
8. **2024/2025 Tax Brackets** - Current and upcoming year tax bracket support

### New Files Created

**src/retirement/rothConversion.ts:**

Complete Roth conversion calculator with the following exports:

**Types:**
- `RothFilingStatus` - Union type: 'single' | 'married_joint' | 'married_separate' | 'head_of_household'
- `ConvertibleAccountType` - Union type: 'traditional_ira' | '401k' | '403b' | 'sep_ira' | 'simple_ira'
- `RothConversionInputs` - Complete input interface for conversion analysis
- `TaxBracket` - Interface for tax bracket data (min, max, rate)
- `TaxImpact` - Interface for tax calculation results
- `YearlyProjection` - Interface for multi-year projection data (exported as RothYearlyProjection)
- `BreakEvenAnalysis` - Interface for break-even calculation results
- `OptimalConversion` - Interface for optimal conversion recommendations
- `RothConversionResult` - Complete result interface with all analysis outputs

**Constants:**
- `FEDERAL_TAX_BRACKETS_2024` - 2024 federal tax brackets for all filing statuses (exported as ROTH_FEDERAL_TAX_BRACKETS_2024)
- `FEDERAL_TAX_BRACKETS_2025` - 2025 federal tax brackets for all filing statuses (exported as ROTH_FEDERAL_TAX_BRACKETS_2025)
- `STANDARD_DEDUCTIONS_2024` - Standard deductions by filing status (exported as ROTH_STANDARD_DEDUCTIONS_2024)

**Functions:**
- `getTaxBracket(income, filingStatus, taxYear)` - Get tax bracket for given income (exported as getRothTaxBracket)
- `calculateFederalTax(taxableIncome, filingStatus, taxYear)` - Calculate federal tax using progressive brackets (exported as calculateRothFederalTax)
- `getMarginalRate(taxableIncome, filingStatus, taxYear)` - Get marginal tax rate
- `getRoomInCurrentBracket(taxableIncome, filingStatus, taxYear)` - Calculate room left in current bracket
- `calculateTaxImpact(conversionAmount, currentIncome, filingStatus, stateTaxRate, taxYear)` - Full tax impact analysis
- `generateProjections(inputs)` - Generate multi-year Traditional vs Roth projections
- `calculateBreakEven(conversionAmount, taxPaid, returnRate, currentRate, futureRate)` - Calculate break-even years (exported as calculateBreakEvenRoth)
- `calculateOptimalConversion(currentIncome, filingStatus, taxYear)` - Recommend optimal conversion amount
- `calculateRothConversion(inputs)` - Main comprehensive analysis function
- `quickConversionTax(amount, income, status)` - Quick tax estimate for conversion
- `calculateBracketFillingAmount(currentIncome, filingStatus, taxYear)` - Calculate exact amount to fill current bracket
- `compareConversionScenarios(baseInputs, conversionAmounts)` - Compare multiple conversion scenarios

### Files Modified

**src/index.ts:**
- Added exports for all Roth Conversion Calculator types, constants, and functions with `.js` extension
- Used aliases for constants that conflict with Paycheck Calculator exports (ROTH_FEDERAL_TAX_BRACKETS_2024, etc.)
- Used aliases for functions that conflict with other calculators (getRothTaxBracket, calculateRothFederalTax, calculateBreakEvenRoth)

### Implementation Details

#### Bracket-Filling Strategy
The unique bracket-filling feature calculates the exact dollar amount a user can convert while staying within their current tax bracket:

```typescript
const bracketFill = calculateBracketFillingAmount(120000, 'married_joint', 2024);
// Returns:
// {
//   currentBracket: { min: 94300, max: 201050, rate: 0.22 },
//   roomInBracket: 81050,
//   fillToTopOfBracket: 81050,
//   nextBracketRate: 0.24,
//   taxOnFillAmount: 17831
// }
```

#### Break-Even Analysis
Calculates when Roth conversion becomes beneficial by comparing:
- Upfront tax cost today (at current rate)
- Future tax savings (at expected retirement rate)
- Time value of money with expected returns

Formula considers:
- Conversion amount grows tax-free in Roth
- Same amount in Traditional would be taxed at withdrawal
- Tax paid now has opportunity cost

#### Multi-Year Projections
Generates year-by-year comparison showing:
- Traditional balance (pre-tax, subject to RMDs)
- Roth balance (tax-free, no RMDs during owner's lifetime)
- Annual withdrawal amounts
- Tax on Traditional withdrawals
- Cumulative tax savings

### Testing Notes

To test the calculator:

```typescript
import { calculateRothConversion, calculateBracketFillingAmount } from '@deanfinancials/calculators';

// Test full analysis
const result = calculateRothConversion({
  traditionalBalance: 500000,
  conversionAmount: 50000,
  accountType: 'traditional_ira',
  currentAge: 55,
  retirementAge: 65,
  filingStatus: 'married_joint',
  currentTaxableIncome: 120000,
  retirementTaxableIncome: 60000,
  currentStateTaxRate: 0.05,
  retirementStateTaxRate: 0.05,
  taxYear: 2024,
  expectedReturnRate: 0.07,
  payTaxFromConversion: false
});

// Test bracket filling
const bracketFill = calculateBracketFillingAmount(120000, 'married_joint', 2024);
console.log(`Room in 22% bracket: $${bracketFill.roomInBracket.toLocaleString()}`);
```

### Documentation Updates

- **README.md** - Added comprehensive documentation for Roth Conversion Calculator under Retirement Planning section
- Included all types, constants, and functions with code examples
- Added table of 2024 tax brackets and conversion strategy guide
- Documented when to consider Roth conversion and key thresholds to watch (IRMAA, NIIT)

---

## Version 1.9.0 - 2025-01-27

**Type:** New Feature (MINOR)  
**Status:** Published  
**npm:** @deanfinancials/calculators@1.9.0

### Overview

Added comprehensive Paycheck Calculator to the budget module. This calculator helps users estimate their take-home pay after federal taxes, state taxes, FICA (Social Security and Medicare), and various pre-tax and post-tax deductions. Features include 2024/2025 federal tax brackets, all 50 US states with accurate tax information, state-by-state comparison for relocation decisions, scenario comparison (before/after raise), hourly-to-salary conversion utilities, and detailed deduction handling.

### Key Features

1. **Federal Tax Calculation** - 2024 and 2025 tax brackets for all filing statuses (single, married, married-separate, head-of-household)
2. **State Tax Calculation** - All 50 US states with accurate tax rates, including states with no income tax
3. **FICA Calculation** - Social Security (6.2% up to wage base), Medicare (1.45%), Additional Medicare (0.9% over threshold)
4. **Pre-Tax Deductions** - 401(k), health insurance, HSA, FSA, dental/vision, commuter benefits
5. **Post-Tax Deductions** - Roth contributions, life insurance, disability insurance, union dues, garnishments, charitable contributions
6. **Pay Type Support** - Both salary and hourly calculations with various pay frequencies
7. **State Comparison** - Compare take-home pay across multiple states for relocation decisions
8. **Scenario Comparison** - Compare before/after raise to see effective tax on raise

### New Files Created

**src/budget/paycheckCalculator.ts:**

Complete paycheck calculator with the following exports:

**Types:**
- `PayType` - Union type: 'salary' | 'hourly'
- `PayFrequency` - Union type: 'weekly' | 'bi-weekly' | 'semi-monthly' | 'monthly'
- `FilingStatus` - Union type: 'single' | 'married_jointly' | 'married_separately' | 'head_of_household'
- `USState` - Union type for all 50 US states (2-letter codes)
- `PreTaxDeductions` - Interface for pre-tax deduction types
- `PostTaxDeductions` - Interface for post-tax deduction types
- `PaycheckInputs` - Complete input interface for paycheck calculation
- `TaxBreakdown` - Interface for federal, state, FICA breakdown per period
- `DeductionBreakdown` - Interface for pre-tax and post-tax deductions
- `PaycheckComparison` - Interface for comparing two paycheck scenarios
- `PaycheckResult` - Complete result interface with all calculation outputs

**Constants:**
- `FEDERAL_TAX_BRACKETS_2024` - 2024 federal tax brackets for all filing statuses
- `FEDERAL_TAX_BRACKETS_2025` - 2025 federal tax brackets for all filing statuses
- `STANDARD_DEDUCTIONS` - Standard deductions by filing status (2024/2025)
- `SOCIAL_SECURITY_RATE` - 6.2%
- `SOCIAL_SECURITY_WAGE_BASE_2024` - $168,600
- `SOCIAL_SECURITY_WAGE_BASE_2025` - $176,100
- `MEDICARE_RATE` - 1.45%
- `ADDITIONAL_MEDICARE_RATE` - 0.9%
- `ADDITIONAL_MEDICARE_THRESHOLD` - By filing status ($200k single, $250k married)
- `STATE_TAX_INFO` - Complete tax info for all 50 states

**Functions:**
- `calculatePaycheck(inputs)` - Main function for full paycheck calculation
- `quickPaycheckEstimate(annualSalary, filingStatus, state)` - Simplified estimation
- `hourlyToAnnual(hourlyRate, hoursPerWeek)` - Convert hourly to annual salary
- `annualToHourly(annualSalary, hoursPerWeek)` - Convert annual salary to hourly
- `comparePaychecks(scenario1, scenario2)` - Compare two paycheck scenarios
- `compareStates(annualSalary, filingStatus, states)` - Compare take-home across states
- `getTaxBracketInfo(income, filingStatus, taxYear)` - Get current bracket info

### Files Modified

**src/index.ts:**
- Added exports for all Paycheck Calculator types, constants, and functions with `.js` extension

### Implementation Details

#### Federal Tax Calculation
Uses progressive tax brackets. Calculates tax by applying each bracket's rate to the income falling within that bracket's range.

#### State Tax Calculation
Supports three types of state taxes:
1. **No Tax** - AK, FL, NV, NH, SD, TN, TX, WA, WY
2. **Flat Rate** - CO (4.4%), IL (4.95%), IN (3.05%), KY (4.0%), MA (5.0%), MI (4.25%), NC (5.25%), PA (3.07%), UT (4.65%)
3. **Progressive Brackets** - All other states with graduated rates

#### FICA Calculation
- Social Security: 6.2% up to wage base ($168,600 in 2024, $176,100 in 2025)
- Medicare: 1.45% on all wages
- Additional Medicare: 0.9% on wages over $200,000 (single) or $250,000 (married)
- Tracks year-to-date earnings to properly cap Social Security

#### Deduction Handling
- Pre-tax deductions reduce taxable income (401k, health insurance, HSA, FSA)
- Post-tax deductions are taken after tax calculation (Roth, life insurance, garnishments)
- Standard deduction is applied for federal tax calculation

### Documentation Links

- IRS 2024 Tax Tables: https://www.irs.gov/pub/irs-pdf/p15t.pdf
- IRS 2025 Tax Brackets: https://www.irs.gov/newsroom/irs-releases-tax-inflation-adjustments-for-tax-year-2025
- FICA Rates: https://www.ssa.gov/oact/cola/cbb.html
- State Tax Information: https://taxfoundation.org/data/all/state/state-income-tax-rates-2024/

### Testing Notes

Verified against SmartAsset and ADP paycheck calculators for accuracy across multiple scenarios including:
- Single filer with $75,000 salary in California
- Married filer with $125,000 salary in New York
- Hourly worker at $35/hour in Texas (no state tax)
- High earner over Social Security wage base
- Scenarios with various pre-tax and post-tax deductions

---

## Version 1.8.1 - 2025-12-02

**Type:** Bug Fix (PATCH)  
**Status:** Published  
**npm:** @deanfinancials/calculators@1.8.1

### Overview

Fixed critical infinite recursion bug in the Home Affordability Calculator that caused the browser to freeze when calculating results.

### Bug Description

The `calculateHomeAffordability()` function was calling `compareLoanTypes()` and `calculateStressTest()`, which in turn called `calculateHomeAffordability()` for each loan type and stress scenario, creating an infinite loop that caused a "Maximum call stack size exceeded" error.

### Fix Implementation

Added an internal `_skipNestedCalculations` flag to the `HomeAffordabilityInputs` interface. When this flag is `true`, the function skips generating:
- `affordabilityZones` (returns empty array)
- `loanComparisons` (returns empty array)
- `stressTestScenarios` (returns empty array)

The `compareLoanTypes()` and `calculateStressTest()` helper functions now pass `_skipNestedCalculations: true` when calling `calculateHomeAffordability()`, preventing the recursive loop.

### Files Modified

**src/budget/homeAffordability.ts:**
- Added `_skipNestedCalculations?: boolean` to `HomeAffordabilityInputs` interface (marked as `@internal`)
- Updated `calculateHomeAffordability()` to conditionally skip nested calculations
- Updated `compareLoanTypes()` to pass `_skipNestedCalculations: true`
- Updated `calculateStressTest()` to pass `_skipNestedCalculations: true`

### Testing

Verified calculation works with test inputs:
- Annual Income: $125,000
- Monthly Debts: $500
- Down Payment: $60,000
- Interest Rate: 6.5%
- Loan Term: 15 years
- Loan Type: Conventional

Result: Max Home Price $336,000, Monthly Payment $2,914.36

---

## Version 1.8.0 - 2025-06-XX

**Type:** New Feature (MINOR)  
**Status:** Ready for publish  
**npm:** @deanfinancials/calculators@1.8.0

### Overview

Added comprehensive Home Affordability Calculator to the budget module. This calculator helps users answer "How much house can I afford?" by analyzing income, debts, down payment, and loan options. Features include DTI analysis (28/36 rule), PMI calculation, multiple loan type comparison (Conventional, FHA, VA), affordability comfort zones, rate stress testing, and detailed monthly payment breakdowns.

### New Files Created

**src/budget/homeAffordability.ts:**

Complete home affordability calculator with the following exports:

**Types:**
- `LoanType` - Union type: 'conventional' | 'fha' | 'va' | 'usda'
- `LoanTermYears` - Union type: 15 | 20 | 30
- `ComfortLevel` - Union type: 'comfortable' | 'moderate' | 'stretch' | 'risky'
- `HomeAffordabilityInputs` - Complete input interface (income, debts, down payment, rate, loan type, etc.)
- `MonthlyPaymentBreakdown` - Interface for P&I, taxes, insurance, PMI, HOA breakdown
- `DTIAnalysis` - Interface for front-end/back-end DTI ratios and status
- `LoanComparison` - Interface for comparing loan types (conventional, FHA, VA)
- `StressTestScenario` - Interface for rate increase stress testing
- `AffordabilityZone` - Interface for comfort level zones with price ranges
- `HomeAffordabilityResult` - Complete result interface with all calculation outputs

**Constants:**
- `DTI_LIMITS` - DTI limits by loan type (28/36 for conventional, 31/43 for FHA, 41/41 for VA)
- `MIN_DOWN_PAYMENT` - Minimum down payment by loan type (3%, 3.5%, 0%)
- `PMI_RATES` - PMI rate matrix based on down payment and credit score
- `FHA_MIP` - FHA Mortgage Insurance Premium rates (upfront and annual)
- `VA_FUNDING_FEE` - VA funding fee rates by down payment and usage
- `ZONE_COLORS` - Color mapping for affordability zones visualization

**Functions:**
- `calculatePMI(loanAmount, homePrice, creditScore)` - Calculate monthly PMI based on LTV and credit
- `calculateFHAMIP(loanAmount, homePrice, loanTermYears)` - Calculate FHA upfront and monthly MIP
- `calculateMonthlyMortgagePayment(loanAmount, rate, years)` - Standard mortgage payment formula
- `calculateMaxLoanFromPayment(targetPayment, rate, years)` - Reverse solve for max loan amount
- `calculateHomeAffordability(inputs)` - Main calculation function returning comprehensive analysis
- `quickAffordabilityEstimate(annualIncome, rate, downPaymentPercent)` - Quick estimate using 28% rule
- `calculateDebtImpact(annualIncome, rate)` - Calculate home price impact per $100 monthly debt

**Features:**
- DTI ratio analysis with front-end (28%) and back-end (36%) ratios
- Custom DTI limits for FHA (31/43), VA (41/41), USDA (29/41)
- PMI calculation based on LTV and credit score tiers
- FHA MIP calculation (1.75% upfront + annual rate)
- VA funding fee support
- Property tax and homeowners insurance estimates
- HOA dues inclusion
- Affordability comfort zones (comfortable to risky)
- Loan type comparison (Conventional vs FHA vs VA)
- Rate stress testing (+0.5%, +1%, +1.5%, +2%)
- Closing costs estimation (3% default)
- Total cash needed calculation (down payment + closing costs)
- Effective mortgage rate (including PMI impact)
- Personalized recommendations and warnings
- Iterative solver for max home price calculation

### Files Modified

**src/index.ts:**
Added exports for home affordability calculator:

```typescript
// Home Affordability Calculator
export {
  type LoanType,
  type LoanTermYears,
  type ComfortLevel,
  type HomeAffordabilityInputs,
  type MonthlyPaymentBreakdown,
  type DTIAnalysis,
  type LoanComparison,
  type StressTestScenario,
  type AffordabilityZone,
  type HomeAffordabilityResult,
  DTI_LIMITS,
  MIN_DOWN_PAYMENT,
  PMI_RATES,
  FHA_MIP,
  VA_FUNDING_FEE,
  ZONE_COLORS,
  calculatePMI,
  calculateFHAMIP,
  calculateMonthlyMortgagePayment,
  calculateMaxLoanFromPayment,
  calculateHomeAffordability,
  quickAffordabilityEstimate,
  calculateDebtImpact
} from './budget/homeAffordability.js';
```

### Calculation Methodology

**28/36 Rule (Conventional Loans):**
- Front-end DTI: Housing payment should not exceed 28% of gross monthly income
- Back-end DTI: Total debt payments should not exceed 36% of gross monthly income

**FHA Rules:**
- Front-end DTI limit: 31%
- Back-end DTI limit: 43%
- Minimum down payment: 3.5%
- MIP: 1.75% upfront + 0.85% annual for 30-year loans with LTV > 95%

**VA Rules:**
- No strict DTI limit (uses residual income), but 41% guideline
- No down payment required
- No monthly mortgage insurance
- Funding fee applies (varies by usage and down payment)

**PMI Calculation:**
PMI rates vary based on:
1. Down payment percentage tier (3-5%, 5-10%, 10-15%, 15-20%)
2. Credit score tier (excellent 760+, good 700+, fair 640+, poor <640)
- PMI cancels automatically at 80% LTV for conventional loans

### Usage Example

```typescript
import { 
  calculateHomeAffordability,
  quickAffordabilityEstimate,
  calculateDebtImpact,
  DTI_LIMITS
} from '@deanfinancials/calculators';

// Full calculation
const result = calculateHomeAffordability({
  annualIncome: 100000,
  monthlyDebts: 500,
  downPayment: 60000,
  interestRate: 0.065,
  loanTermYears: 30,
  loanType: 'conventional',
  propertyTaxRate: 0.0125,
  homeInsuranceRate: 0.0035,
  monthlyHOA: 200,
  creditScore: 740
});

console.log(result.maxHomePrice);           // Maximum affordable home price
console.log(result.monthlyBreakdown);       // P&I, taxes, insurance, PMI, HOA
console.log(result.dtiAnalysis);            // Front-end/back-end ratios
console.log(result.affordabilityZones);     // Comfortable to risky zones
console.log(result.loanComparisons);        // Conventional vs FHA vs VA
console.log(result.stressTestScenarios);    // Rate increase impact
console.log(result.recommendations);        // Personalized suggestions

// Quick estimate
const quickEstimate = quickAffordabilityEstimate(100000, 0.065, 0.2);
console.log(quickEstimate);                 // ~$420,000

// Debt impact
const debtImpact = calculateDebtImpact(100000, 0.065);
console.log(debtImpact);                    // Home price increase per $100/mo debt reduction
```

### Competitor Analysis

Before implementation, analyzed leading home affordability calculators:
- **NerdWallet:** Simple income/debt input with basic DTI
- **Zillow:** Comprehensive but focuses on specific properties
- **Bankrate:** Basic affordability with limited loan comparison
- **Redfin:** Good UI but limited stress testing

Our implementation improves on competitors with:
- Affordability "comfort zones" (comfortable, moderate, stretch, risky)
- Multiple loan type comparison side-by-side
- Rate stress testing scenarios
- Credit score-based PMI calculation
- Detailed monthly payment breakdown
- Personalized recommendations based on DTI status
- Chart-ready data structures for visualization
- Closing costs and total cash needed calculation
- FHA MIP and VA funding fee support

### Testing Required

```bash
npm run build
# Verify dist/budget/homeAffordability.js exists
# Verify exports in dist/index.js include home affordability calculator

# Test locally with npm link
npm link
cd ../deanfi-website
npm link @deanfinancials/calculators
npm run dev
# Visit /budget/home-affordability and test calculations
```

---

## Version 1.7.0 - 2025-01-XX

**Type:** New Feature (MINOR)  
**Status:** Ready for publish  
**npm:** @deanfinancials/calculators@1.7.0

### Overview

Added comprehensive 50/30/20 Budget Calculator to the budget module. This calculator helps users allocate their after-tax income using the popular 50/30/20 budgeting rule, with support for alternative budget rules, expense tracking, savings optimization suggestions, and financial health scoring.

### New Files Created

**src/budget/budgetCalculator.ts:**

Complete 50/30/20 budget calculator with the following exports:

**Types:**
- `BudgetCategory` - Union type: 'needs' | 'wants' | 'savings'
- `NeedsSubcategory` - Union type for detailed needs tracking (housing, utilities, groceries, transportation, health-insurance, minimum-debt, childcare, other-essential)
- `WantsSubcategory` - Union type for detailed wants tracking (dining-out, entertainment, shopping, subscriptions, travel, personal-care, gifts, other-wants)
- `SavingsSubcategory` - Union type for detailed savings tracking (emergency-fund, retirement, investments, extra-debt, sinking-funds, other-savings)
- `BudgetRule` - Interface for budget rule configuration (name, description, percentages, bestFor)
- `ExpenseItem` - Interface for tracking individual expenses
- `CategoryBreakdown` - Interface for category analysis (total, target, difference, status)
- `BudgetInputs` - Complete input interface for the calculator
- `RuleComparison` - Interface for comparing different budget rules
- `SavingsOptimization` - Interface for savings improvement suggestions
- `BudgetHealthMetrics` - Interface for financial health scoring
- `AnnualProjection` - Interface for 5-year savings projections
- `BudgetResult` - Complete result interface with all calculation outputs

**Constants:**
- `BUDGET_RULES` - Predefined budget rules (standard, aggressive-saver, high-cost-living, debt-focused, minimalist, paycheck-to-paycheck, pay-yourself-first)
- `BUDGET_CATEGORY_COLORS` - Color mapping for chart visualization
- `SUBCATEGORY_NAMES` - Display names for all subcategories

**Functions:**
- `calculateBudget(inputs)` - Main calculation function returning comprehensive budget analysis
- `quickBudget(monthlyIncome)` - Quick 50/30/20 calculation
- `categoryBudget(monthlyIncome, category, rule?)` - Calculate budget for specific category
- `projectSavings(monthlySavings, years, annualReturn?)` - Project savings growth with compound interest
- `suggestBudgetRule(monthlyIncome, monthlyNeeds, isHighCostArea?, hasDebt?)` - Get personalized rule recommendation

**Features:**
- 7 pre-built budget rules for different situations
- Custom percentage support (auto-normalizes to 100%)
- Expense tracking with actual vs target comparison
- Category status indicators (under, on-target, over budget)
- Detailed subcategory tracking for all three main categories
- Personalized rule recommendation based on user situation
- Savings optimization suggestions with priority ranking
- Financial health scoring (0-100 with letter grades)
- 5-year wealth projection with compound growth
- Chart-ready data for pie chart visualization
- Personalized recommendations and warnings

### Files Modified

**src/index.ts:**
Added exports for budget calculator:

```typescript
// 50/30/20 Budget Calculator
export {
  type BudgetCategory,
  type NeedsSubcategory,
  type WantsSubcategory,
  type SavingsSubcategory,
  type BudgetRule,
  type ExpenseItem,
  type CategoryBreakdown,
  type BudgetInputs,
  type RuleComparison,
  type SavingsOptimization,
  type BudgetHealthMetrics,
  type AnnualProjection,
  type BudgetResult,
  BUDGET_RULES,
  BUDGET_CATEGORY_COLORS,
  SUBCATEGORY_NAMES,
  calculateBudget,
  quickBudget,
  categoryBudget,
  projectSavings,
  suggestBudgetRule
} from './budget/budgetCalculator.js';
```

**README.md:**
Added comprehensive documentation for 50/30/20 Budget Calculator including:
- Calculator overview and 50/30/20 rule explanation
- Full API documentation with all types and functions
- Code examples for basic and advanced usage
- Budget rules table with percentages and best-for descriptions
- Subcategory reference tables
- Features comparison with competitors

### Budget Rules Implemented

| Rule Key | Name | Needs | Wants | Savings | Best For |
|----------|------|-------|-------|---------|----------|
| `standard` | 50/30/20 Rule | 50% | 30% | 20% | Most people with average cost of living |
| `aggressive-saver` | 50/20/30 Rule | 50% | 20% | 30% | FIRE/rapid wealth building |
| `high-cost-living` | 60/20/20 Rule | 60% | 20% | 20% | SF, NYC, Boston residents |
| `debt-focused` | 50/20/30 Debt Focus | 50% | 20% | 30% | Aggressive debt payoff |
| `minimalist` | 70/10/20 Rule | 70% | 10% | 20% | Minimalists or high essential costs |
| `paycheck-to-paycheck` | 80/10/10 Starter | 80% | 10% | 10% | Starting financial journey |
| `pay-yourself-first` | Pay Yourself First | 55% | 25% | 20% | Those who struggle to save |

### Usage Example

```typescript
import { 
  calculateBudget,
  quickBudget,
  suggestBudgetRule,
  BUDGET_RULES
} from '@deanfinancials/calculators';

// Simple budget calculation
const result = calculateBudget({
  monthlyIncome: 5000
});

console.log(result.needs.target);           // $2,500 (50%)
console.log(result.wants.target);           // $1,500 (30%)
console.log(result.savings.target);         // $1,000 (20%)

// With expense tracking
const trackedResult = calculateBudget({
  monthlyIncome: 5000,
  expenses: [
    { description: 'Rent', amount: 1500, category: 'needs', subcategory: 'housing' },
    { description: 'Netflix', amount: 15, category: 'wants', subcategory: 'subscriptions' },
    { description: '401k', amount: 500, category: 'savings', subcategory: 'retirement' }
  ]
});

console.log(trackedResult.needs.status);        // 'under', 'on-target', or 'over'
console.log(trackedResult.healthMetrics.score); // 0-100 health score
console.log(trackedResult.optimizations);       // Savings improvement suggestions
console.log(trackedResult.recommendedRule);     // Best rule for user's situation

// Quick calculation
const quick = quickBudget(5000);
// { needs: 2500, wants: 1500, savings: 1000 }

// Get rule suggestion
const bestRule = suggestBudgetRule(5000, 2800, true, false);
// 'high-cost-living'
```

### Competitor Analysis

Before implementation, analyzed leading 50/30/20 calculators:
- **NerdWallet:** Simple income input with category breakdown
- **Bankrate:** Basic 50/30/20 allocation display
- **Ramsey Solutions:** Focuses on zero-based budgeting instead

Our implementation improves on competitors with:
- 7 alternative budget rules (60/20/20, 70/20/10, etc.)
- Personalized rule recommendation based on user situation
- Detailed expense tracking with subcategories
- Actual vs target comparison with status indicators
- Savings optimization suggestions with priority ranking
- Financial health scoring (0-100)
- 5-year wealth projection with compound growth
- Chart-ready data for visualization

### Testing Required

```bash
npm run build
# Verify dist/budget/budgetCalculator.js exists
# Verify exports in dist/index.js include budget calculator

# Test locally with npm link
npm link
cd ../deanfi-website
npm link @deanfinancials/calculators
npm run dev
# Visit /budget/fifty-thirty-twenty and test calculations
```

---

## Version 1.6.0 - 2025-06-21

**Type:** New Feature (MINOR)  
**Status:** Published  
**npm:** @deanfinancials/calculators@1.6.0

### Overview

Added comprehensive RMD (Required Minimum Distribution) Calculator to the retirement module. This calculator uses official IRS life expectancy tables to calculate annual RMDs from tax-deferred retirement accounts. Features include SECURE Act 2.0 compliance (age 73 starting in 2023), spouse beneficiary calculations using the Joint Life Table for spouses 10+ years younger, multi-year projections with account balance estimation, and QCD eligibility tracking.

### New Files Created

**src/retirement/rmdCalculator.ts:**

Complete RMD calculator with official IRS tables and the following exports:

**Types:**
- `RMDInput` - Interface for calculator inputs (birthYear, accountBalance, calculationYear, spouseBirthYear optional)
- `RMDResult` - Interface for calculation results including age, rmdAmount, effectiveTaxRate (percentage of balance), divisor, tableUsed, isFirstRMDYear, qcdEligible, rmdDeadline
- `RMDProjection` - Interface for multi-year projections with year, age, beginningBalance, rmdAmount, endingBalance, cumulativeRMDs

**Functions:**
- `calculateRMD(input)` - Main calculation function using official IRS tables
- `projectRMDs(input, years, expectedReturn)` - Project RMDs over multiple years with account growth
- `getUniformLifetimeTable()` - Returns official IRS Uniform Lifetime Table (ages 72-120)
- `getJointLifeTableDivisor(ownerAge, spouseAge)` - Returns Joint Life Table divisor for spouse beneficiaries 10+ years younger

**Constants:**
- `UNIFORM_LIFETIME_TABLE` - Complete IRS Uniform Lifetime Table object mapping ages 72-120 to divisors
- `JOINT_LIFE_TABLE` - Complete IRS Joint Life Table for owner ages 72-89+ with spouse ages

**Features:**
- Official IRS Uniform Lifetime Table (used for most account owners)
- Official IRS Joint Life Table (used when spouse is sole beneficiary and 10+ years younger)
- SECURE Act 2.0 compliance: RMD starting age 73 for those turning 72 after Dec 31, 2022
- RMD starting age 75 planned for 2033 (future-proofed)
- First RMD year detection with extended deadline (April 1 of following year)
- QCD eligibility tracking (age 70.5+)
- Multi-year projections with expected return modeling
- Account balance depletion tracking
- Cumulative RMD totals

### Files Modified

**src/index.ts:**
Added exports for RMD calculator:

```typescript
// RMD Calculator
export {
  type RMDInput,
  type RMDResult,
  type RMDProjection,
  calculateRMD,
  projectRMDs,
  getUniformLifetimeTable,
  getJointLifeTableDivisor,
  UNIFORM_LIFETIME_TABLE,
  JOINT_LIFE_TABLE,
} from './retirement/rmdCalculator.js';
```

**README.md:**
Added comprehensive documentation for RMD Calculator including:
- Calculator overview and IRS compliance details
- Full API documentation with all types and functions
- Code examples for single-year and multi-year calculations
- Spouse beneficiary calculation examples
- Reference links to official IRS publications

**package.json:**
- Bumped version from 1.5.0 to 1.6.0

### IRS Tables Implemented

**Uniform Lifetime Table (Table III):**
- Ages 72-120 with corresponding divisors
- Example divisors: Age 73 = 26.5, Age 75 = 24.6, Age 80 = 20.2, Age 90 = 12.2

**Joint Life Table (Table II):**
- Owner ages 72-89+ with spouse age combinations
- Used only when spouse is sole beneficiary AND 10+ years younger
- Provides longer divisors to reduce annual RMD amounts

### SECURE Act 2.0 Rules Implemented

1. RMD start age increased to 73 (effective Jan 1, 2023)
2. RMD start age will increase to 75 (effective Jan 1, 2033)
3. First-year RMD deadline: April 1 of year following first RMD year
4. Subsequent RMD deadline: December 31 of each year

### Documentation References

- [IRS Publication 590-B](https://www.irs.gov/publications/p590b) - Distributions from Individual Retirement Arrangements
- [IRS RMD Worksheets](https://www.irs.gov/retirement-plans/plan-participant-employee/required-minimum-distribution-worksheets)
- [SECURE 2.0 Act Summary](https://www.irs.gov/retirement-plans/secure-20-act)

---

## Version 1.5.0 - 2025-12-03

**Type:** New Feature (MINOR)  
**Status:** Published  
**npm:** @deanfinancials/calculators@1.5.0

### Overview

Added comprehensive Emergency Fund Calculator to the budget module. This calculator provides personalized emergency fund recommendations based on employment type, expenses, dependents, and other risk factors. Features include detailed expense breakdowns, savings timeline projections with HYSA interest, milestone tracking, and scenario comparison.

### New Files Created

**src/budget/emergencyFund.ts:**

Complete emergency fund calculator with the following exports:

**Types:**
- `EmploymentType` - Union type for employment status ('w2_stable', 'w2_variable', 'self_employed', 'contract', 'retired', 'unemployed')
- `ExpenseCategory` - Interface for detailed expense breakdown by category
- `RiskAssessment` - Interface for personal risk factors affecting recommendation
- `EmergencyFundInputs` - Complete input interface for the calculator
- `FundMilestone` - Interface for savings milestones ($1,000 starter, 1/3/6 months, full goal)
- `FundScenario` - Interface for scenario comparison (3/6/9/12 months)
- `SavingsTimelinePoint` - Interface for monthly savings progression data points
- `EmergencyFundResult` - Complete result interface with all calculation outputs

**Functions:**
- `calculateEmergencyFund(inputs)` - Main calculation function returning comprehensive analysis
- `quickEmergencyFund(monthlyExpenses, months?)` - Quick calculation for simple use cases
- `timeToEmergencyFund(target, monthlyContribution, currentSavings?, interestRate?)` - Calculate months to reach goal
- `getRecommendedMonths(employmentType, dependents, hasMultipleIncomes, hasDisabilityInsurance)` - Get recommended months based on risk

**Features:**
- Risk-based month recommendations (3-12 months based on factors)
- Detailed expense category input (housing, utilities, food, transportation, healthcare, insurance, debt, other)
- Simple expense mode (single total amount)
- Risk score calculation (1-10 scale)
- Savings timeline with HYSA interest projection (default 4.5% APY)
- Progress tracking (current amount toward goal)
- Milestone tracking (starter fund through full goal)
- Scenario comparison (3/6/9/12 month targets)
- Monthly savings plan with realistic timeline
- Handles edge cases (already funded, no monthly contribution, etc.)

### Files Modified

**src/index.ts:**
Added exports for emergency fund calculator:

```typescript
// Emergency Fund Calculator
export {
  type EmploymentType,
  type ExpenseCategory,
  type RiskAssessment,
  type EmergencyFundInputs,
  type FundMilestone,
  type FundScenario,
  type SavingsTimelinePoint,
  type EmergencyFundResult,
  calculateEmergencyFund,
  quickEmergencyFund,
  timeToEmergencyFund,
  getRecommendedMonths
} from './budget/emergencyFund.js';
```

### Usage Example

```typescript
import { 
  calculateEmergencyFund,
  quickEmergencyFund,
  getRecommendedMonths
} from '@deanfinancials/calculators';

// Full calculation with risk assessment
const result = calculateEmergencyFund({
  monthlyExpenses: 4500,
  currentSavings: 5000,
  monthlyContribution: 500,
  riskAssessment: {
    employmentType: 'w2_stable',
    dependents: 2,
    hasMultipleIncomes: true,
    hasDisabilityInsurance: true
  },
  savingsInterestRate: 4.5
});

console.log(result.recommendedMonths);     // 4
console.log(result.targetAmount);          // 18000
console.log(result.monthsToGoal);          // 26
console.log(result.riskScore);             // 4

// Quick calculation
const quickResult = quickEmergencyFund(4500, 6);
console.log(quickResult.targetAmount);     // 27000
```

### Testing

- All functions validated with various input combinations
- Edge cases handled: zero expenses, already funded, no contribution, various employment types
- Integration tested in deanfi-website with React component

### Documentation

README.md updated with:
- Emergency Fund Calculator section in Quick Start Examples
- Full API documentation for all types and functions
- Usage examples for each function
- Explanation of risk assessment factors

---

## Version 1.4.0 - 2025-12-01

**Type:** New Feature (MINOR)  
**Status:** Published  
**npm:** @deanfinancials/calculators@1.4.0

### Overview

Added comprehensive CD Calculator to the investment module. Features include standard CD calculation, CD ladder building, early withdrawal penalty estimation, and CD comparison tools.

---

## Version 1.3.0 - 2025-06-14

**Type:** New Feature (MINOR)  
**Status:** Published  
**npm:** @deanfinancials/calculators@1.3.0

### Overview

Added comprehensive Net Worth Calculator to the investment module. This calculator computes total assets minus liabilities, provides financial health scoring, age-based comparisons, net worth projections, and detailed breakdowns of asset allocation and liability categories.

### New Files Created

**src/investment/netWorth.ts:**

Complete net worth calculator with the following exports:

**Types:**
- `NetWorthAssets` - Interface for all asset categories (cash, investments, retirement, real estate, vehicles, personal property, business equity, other)
- `NetWorthLiabilities` - Interface for all liability categories (mortgage, home equity loans, auto loans, student loans, credit cards, personal loans, medical debt, other)
- `FinancialHealthIndicators` - Interface for health scoring indicators
- `NetWorthBenchmark` - Interface for age-based wealth percentile benchmarks
- `NetWorthProjectionYear` - Interface for year-by-year net worth projections
- `NetWorthResult` - Complete result interface with all calculation outputs

**Functions:**
- `calculateNetWorth(assets, liabilities, age?, annualIncome?)` - Main calculation function returning comprehensive net worth analysis
- `getNetWorthBenchmarks(age?)` - Returns age-based wealth percentile benchmarks from Federal Reserve SCF data
- `calculateNetWorthProjection(netWorth, savingsRate, returnRate, years)` - Projects future net worth growth over specified years
- `getFinancialHealthScore(netWorth, assets, liabilities, age?, annualIncome?)` - Returns 0-100 health score with grade and recommendations

**Features:**
- Complete asset categorization (8 categories)
- Complete liability categorization (8 categories)
- Asset allocation percentages by category
- Liability breakdown percentages by category
- Debt-to-asset ratio calculations
- Liquidity ratio analysis
- Real estate equity calculations
- Investment diversification scoring
- Age-based wealth percentile comparisons (25th, 50th, 75th, 90th percentiles)
- Net worth projections with configurable savings and return rates
- Financial health scoring (A+ to F grades)
- Personalized recommendations based on financial situation
- Handles edge cases (zero liabilities, missing optional inputs, etc.)

### Files Modified

**src/index.ts:**
Added exports for net worth calculator:

```typescript
// Net Worth Calculator
export {
  type NetWorthAssets,
  type NetWorthLiabilities,
  type FinancialHealthIndicators,
  type NetWorthBenchmark,
  type NetWorthProjectionYear,
  type NetWorthResult,
  calculateNetWorth,
  getNetWorthBenchmarks,
  calculateNetWorthProjection,
  getFinancialHealthScore
} from './investment/netWorth.js';
```

### Usage Example

```typescript
import { 
  calculateNetWorth,
  getNetWorthBenchmarks,
  calculateNetWorthProjection,
  getFinancialHealthScore
} from '@deanfinancials/calculators';

// Define assets
const assets = {
  cash: {
    checking: 5000,
    savings: 15000,
    moneyMarket: 10000,
    certificates: 0,
    other: 0
  },
  investments: {
    stocks: 50000,
    bonds: 20000,
    mutualFunds: 30000,
    etfs: 25000,
    crypto: 5000,
    other: 0
  },
  retirement: {
    traditional401k: 150000,
    roth401k: 0,
    traditionalIRA: 25000,
    rothIRA: 35000,
    pension: 0,
    other: 0
  },
  realEstate: {
    primaryHome: 450000,
    rentalProperties: 0,
    land: 0,
    other: 0
  },
  vehicles: {
    cars: 35000,
    motorcycles: 0,
    boats: 0,
    other: 0
  },
  personalProperty: {
    jewelry: 5000,
    collectibles: 2000,
    furniture: 10000,
    electronics: 3000,
    other: 0
  },
  businessEquity: {
    ownership: 0,
    partnerships: 0,
    other: 0
  },
  otherAssets: 0
};

// Define liabilities
const liabilities = {
  mortgage: {
    primaryHome: 280000,
    rentalProperties: 0,
    other: 0
  },
  homeEquityLoans: {
    heloc: 0,
    homeEquityLoan: 0
  },
  autoLoans: {
    cars: 12000,
    motorcycles: 0,
    other: 0
  },
  studentLoans: {
    federal: 25000,
    private: 0
  },
  creditCards: {
    total: 3500
  },
  personalLoans: {
    secured: 0,
    unsecured: 0
  },
  medicalDebt: 0,
  otherLiabilities: 0
};

// Calculate net worth
const result = calculateNetWorth(assets, liabilities, 35, 85000);

console.log(result.netWorth);              // Total net worth
console.log(result.totalAssets);           // Total assets
console.log(result.totalLiabilities);      // Total liabilities
console.log(result.debtToAssetRatio);      // Debt ratio
console.log(result.assetAllocation);       // Asset breakdown percentages
console.log(result.liabilityBreakdown);    // Liability breakdown percentages
console.log(result.financialHealth);       // Health indicators
console.log(result.ageComparison);         // Age-based percentile comparison

// Get benchmarks for age
const benchmarks = getNetWorthBenchmarks(35);
console.log(benchmarks);                   // Percentile benchmarks

// Project future growth
const projection = calculateNetWorthProjection(result.netWorth, 15000, 0.07, 20);
console.log(projection);                   // Year-by-year projections

// Get health score
const healthScore = getFinancialHealthScore(
  result.netWorth, 
  assets, 
  liabilities, 
  35, 
  85000
);
console.log(healthScore.score);            // 0-100 score
console.log(healthScore.grade);            // A+ to F grade
console.log(healthScore.recommendations);  // Actionable recommendations
```

### Competitor Analysis

Before implementation, analyzed leading net worth calculators:
- **NerdWallet:** Focuses on simple asset/liability totals with education
- **SmartAsset:** Emphasizes retirement-focused breakdowns
- **Investor.gov:** Government tool with basic categories

Our implementation improves on competitors with:
- More granular asset/liability categories
- Age-based percentile comparisons from Federal Reserve data
- Financial health scoring with letter grades
- Net worth projections
- Actionable recommendations
- Visual-ready data structures for charts

### Testing

Tested with deanfi-website NetWorthCalculator component:
- All asset categories calculating correctly
- All liability categories calculating correctly
- Asset allocation percentages sum to 100%
- Liability breakdown percentages sum to 100%
- Age comparison showing correct percentile positioning
- Financial health score returning appropriate grades
- Projections showing realistic growth curves
- Edge cases handled (zero liabilities, missing age, etc.)

### Related Website Implementation

This calculator logic is used by the Net Worth Calculator on deanfi-website:
- Page: `/investment/net-worth`
- Component: `src/components/calculators/NetWorthCalculator.tsx`

---

## Version 1.2.1 - 2025-11-30

**Type:** Documentation + Restructure (PATCH)  
**Status:** Published  
**npm:** @deanfinancials/calculators@1.2.1

### Overview

1. Created new `src/budget/` directory for budget-related calculators
2. Moved Savings Goal Calculator from `src/investment/` to `src/budget/`
3. Updated README.md with complete documentation for all calculators
4. Reorganized README to match website category structure: Retirement, Debt, Investment, Budget

### Directory Changes

**Before:**
```
src/
├── debt/
├── investment/
│   ├── compoundInterest.ts
│   └── savingsGoal.ts      ← Was here
├── retirement/
└── index.ts
```

**After:**
```
src/
├── budget/
│   └── savingsGoal.ts      ← Moved here
├── debt/
├── investment/
│   └── compoundInterest.ts
├── retirement/
└── index.ts
```

### Files Changed

**src/budget/savingsGoal.ts:**
- Moved from `src/investment/savingsGoal.ts`
- Updated import path for `compoundInterest.js` to `../investment/compoundInterest.js`

**src/index.ts:**
- Changed Savings Goal export from `./investment/savingsGoal.js` to `./budget/savingsGoal.js`
- Added "Budget Calculators" comment section

**README.md:**
- Added complete documentation for Compound Interest Calculator (#10)
- Added complete documentation for Savings Goal Calculator (#11)
- Reorganized sections: "Investment & Savings" split into "Investment" and "Budget"
- Fixed example code to use correct interface property names
- Updated repository URL references

### Standard Established

This update establishes the category structure for the npm package:
- **Retirement**: `src/retirement/` - Retirement planning calculators
- **Debt**: `src/debt/` - Debt management calculators  
- **Investment**: `src/investment/` - Investment growth calculators
- **Budget**: `src/budget/` - Budget and savings goal calculators

This matches the website navigation structure at deanfi.com.

---

## Version 1.2.0 - 2025-11-30

**Type:** New Feature (MINOR)  
**Status:** Published  
**npm:** @deanfinancials/calculators@1.2.0

### Overview

Added Savings Goal Calculator to the investment module. This calculator determines how much to save monthly to reach any financial goal, with support for emergency funds, home down payments, and custom goals. Includes milestone tracking, scenario comparison, and quick calculators for common goal types.

### New Files Created

**src/investment/savingsGoal.ts:**

Complete savings goal calculator with the following exports:

**Types:**
- `SavingsGoalType` - Union type: 'emergency-fund' | 'home-down-payment' | 'car' | 'vacation' | 'education' | 'wedding' | 'retirement' | 'custom'
- `ContributionFrequency` - Union type: 'weekly' | 'bi-weekly' | 'monthly' | 'quarterly' | 'annually'
- `SavingsGoalInputs` - Interface for calculator inputs
- `YearlyProgress` - Interface for year-by-year progress with status tracking
- `GoalMilestone` - Interface for milestone tracking (25%, 50%, 75%, 100%)
- `SavingsScenario` - Interface for scenario comparison
- `SavingsGoalResult` - Interface for complete calculation results

**Functions:**
- `getContributionPeriodsPerYear(frequency)` - Returns contribution periods per year
- `calculateSavingsGoal(inputs)` - Main calculation function
- `calculateTimeToGoal(goalAmount, currentSavings, monthlyContribution, returnRate)` - Calculate time to reach goal
- `calculateEmergencyFundGoal(monthlyExpenses, months)` - Quick calculator for emergency fund
- `calculateDownPaymentGoal(homePrice, downPaymentPercent, includeClosingCosts)` - Quick calculator with closing costs
- `compareSavingsScenarios(scenarios)` - Compare multiple goal scenarios

**Features:**
- Calculates required monthly/annual savings
- Supports multiple contribution frequencies
- Year-by-year progress tracking with on-track/ahead/behind status
- Milestone tracking at 25%, 50%, 75%, 100%
- Scenario comparison (50% less, 25% less, Recommended, 25% more, 50% more)
- Contribution vs returns percentage breakdown
- Goal already achieved detection
- Warning for high required savings rates

### Files Modified

**src/index.ts:**
Added exports for savings goal calculator:
```typescript
export {
  type SavingsGoalType,
  type ContributionFrequency,
  type SavingsGoalInputs,
  type YearlyProgress,
  type GoalMilestone,
  type SavingsScenario,
  type SavingsGoalResult,
  getContributionPeriodsPerYear,
  calculateSavingsGoal,
  calculateTimeToGoal,
  calculateEmergencyFundGoal,
  calculateDownPaymentGoal,
  compareSavingsScenarios
} from './investment/savingsGoal.js';
```

### Usage Example

```typescript
import { 
  calculateSavingsGoal, 
  calculateEmergencyFundGoal,
  calculateDownPaymentGoal 
} from '@deanfinancials/calculators';

// Calculate savings for emergency fund
const emergencyGoal = calculateEmergencyFundGoal(4000, 6); // $24,000

// Calculate down payment with closing costs
const downPaymentGoal = calculateDownPaymentGoal(400000, 20, true); // $92,000

// Calculate savings plan
const result = calculateSavingsGoal({
  goalAmount: 50000,
  currentSavings: 5000,
  yearsToGoal: 5,
  expectedReturnRate: 5,
  goalType: 'home-down-payment'
});

console.log(result.monthlyContribution); // ~$641/month
console.log(result.totalReturns); // Interest earned
console.log(result.milestones); // Progress milestones
console.log(result.scenarios); // Comparison scenarios
```

### Testing

Tested with deanfi-website SavingsGoalCalculator component:
- All goal types working
- Quick calculators producing correct results
- Progress chart rendering correctly
- Milestones tracking properly
- Scenario comparison table accurate

---

## Version 1.1.0 - 2025-01-XX

**Type:** New Feature (MINOR)  
**Status:** Ready for publish  
**npm:** (pending publication)

### Overview

Added new Investment calculator module with Compound Interest calculator as the first investment tool. This calculator supports continuous and discrete compounding, regular contributions, and provides detailed yearly breakdowns.

### New Files Created

**src/investment/compoundInterest.ts:**

Complete compound interest calculator with the following exports:

**Types:**
- `CompoundingFrequency` - Union type: 'annually' | 'semi-annually' | 'quarterly' | 'monthly' | 'daily' | 'continuously'
- `ContributionTiming` - Union type: 'beginning' | 'end'
- `CompoundInterestInputs` - Interface for calculator inputs
- `YearlyBreakdown` - Interface for year-by-year results
- `CompoundInterestResult` - Interface for final calculation results

**Functions:**
- `getPeriodsPerYear(frequency)` - Returns periods per year for given frequency
- `calculateEffectiveAnnualRate(nominalRate, frequency)` - Calculates APY from APR
- `calculateYearsToDouble(annualRate)` - Rule of 72 calculation
- `calculateCompoundInterest(inputs)` - Main calculation function
- `compareCompoundInterestScenarios(scenarios)` - Compare multiple scenarios

**Features:**
- Supports continuous compounding (e^rt formula)
- Supports discrete compounding (standard compound interest formula)
- Regular contribution handling with beginning/end of period timing
- Year-by-year breakdown with principal/interest tracking
- Effective annual rate (APY) calculation
- Rule of 72 for doubling time estimation
- Scenario comparison functionality

### Files Modified

**src/index.ts:**
Added exports for the new investment module:

```typescript
// Investment Calculators
export {
  type CompoundingFrequency,
  type ContributionTiming,
  type CompoundInterestInputs,
  type YearlyBreakdown,
  type CompoundInterestResult,
  getPeriodsPerYear,
  calculateEffectiveAnnualRate,
  calculateYearsToDouble,
  calculateCompoundInterest,
  compareCompoundInterestScenarios
} from './investment/compoundInterest.js';
```

### Documentation Updates

**DEVELOPER_REQUIREMENTS.md:**
- Added "Adding New Calculators (REQUIRED PROCESS)" section
- Documented the requirement that all calculation logic must be added to this package first
- Added category structure table (Debt, Retirement, Investment, future Tax/Budget)
- Added new calculator development workflow

### Usage Example

```typescript
import { 
  calculateCompoundInterest,
  calculateEffectiveAnnualRate,
  calculateYearsToDouble 
} from '@deanfinancials/calculators';

// Calculate compound interest
const result = calculateCompoundInterest({
  principal: 10000,
  annualRate: 0.08,
  years: 30,
  compoundingFrequency: 'monthly',
  monthlyContribution: 500,
  contributionTiming: 'end'
});

console.log(result.finalBalance);       // Final amount
console.log(result.totalContributions); // Total contributed
console.log(result.totalInterest);      // Interest earned
console.log(result.yearlyBreakdown);    // Year-by-year details

// Calculate APY
const apy = calculateEffectiveAnnualRate(0.08, 'monthly');
// Returns: 0.0830 (8.30% effective annual rate)

// Rule of 72
const yearsToDouble = calculateYearsToDouble(0.08);
// Returns: 9.01 years to double at 8% interest
```

### Related Website Implementation

This calculator logic is used by the Compound Interest Calculator on deanfi-website:
- Page: `/investment/compound-interest`
- Component: `src/components/calculators/CompoundInterestCalculator.tsx`

### Testing Required (Before Publish)

```bash
npm run build
# Verify dist/investment/compoundInterest.js exists
# Verify exports in dist/index.js include investment module

# Test locally with npm link
npm link
cd ../deanfi-website
npm link @deanfinancials/calculators
npm run dev
# Visit /investment/compound-interest and test calculations
```

---

## Version 1.0.1 - 2025-11-21

**Type:** Bug Fix (PATCH)  
**Published:** November 21, 2025  
**npm:** https://www.npmjs.com/package/@deanfinancials/calculators/v/1.0.1

### Problem Statement

After publishing v1.0.0, consumers of the package encountered a critical error:

```
Cannot find module '/path/to/node_modules/@deanfinancials/calculators/dist/retirement/retirement' 
imported from /path/to/node_modules/@deanfinancials/calculators/dist/index.js
```

**Root Cause:** TypeScript compilation was not adding `.js` extensions to relative import paths in the compiled output. Node.js ESM loader requires explicit file extensions for relative imports.

### Technical Analysis

**Problem Details:**

1. TypeScript source file (`src/index.ts`) had imports without extensions:
   ```typescript
   export * from './retirement/retirement';  // Missing .js
   ```

2. TypeScript compiler configuration had `moduleResolution: "bundler"`:
   ```jsonc
   {
     "compilerOptions": {
       "moduleResolution": "bundler"  // Wrong for npm packages
     }
   }
   ```

3. Compiled output (`dist/index.js`) retained the extension-less imports:
   ```javascript
   export * from './retirement/retirement';  // Missing .js
   ```

4. Node.js ESM loader failed to resolve the module because:
   - ESM requires explicit file extensions for relative imports
   - Without `.js`, Node.js doesn't know if it should look for `.js`, `.json`, `.node`, etc.

**Why This Happened:**

- `moduleResolution: "bundler"` is designed for bundlers (Webpack, Vite, etc.) that handle extension resolution automatically
- npm packages need `moduleResolution: "node"` which follows Node.js resolution rules
- Even with correct `moduleResolution`, TypeScript won't automatically add `.js` to source file imports

### Solution Implemented

**1. Updated All Import Statements** (`src/index.ts`)

```typescript
// Before (v1.0.0)
export * from './retirement/retirement';
export * from './retirement/withdrawalStrategy';
export * from './debt/debtPayoff';
// etc.

// After (v1.0.1)
export * from './retirement/retirement.js';
export * from './retirement/withdrawalStrategy.js';
export * from './debt/debtPayoff.js';
// etc.
```

**Why `.js` not `.ts`:** TypeScript requires the extension to match the **compiled output**, not the source file. Since TypeScript compiles `.ts` to `.js`, we use `.js` in the import statement.

**2. Updated TypeScript Configuration** (`tsconfig.json`)

```jsonc
{
  "compilerOptions": {
    "moduleResolution": "node"  // Changed from "bundler"
  }
}
```

This ensures proper Node.js-style module resolution.

**3. Verified Build Output**

After rebuilding, `dist/index.js` now contains:

```javascript
export * from './retirement/retirement.js';
export * from './retirement/withdrawalStrategy.js';
export * from './debt/debtPayoff.js';
// etc.
```

### Files Modified

- `src/index.ts` - Added `.js` extensions to all 9 export statements
- `tsconfig.json` - Changed `moduleResolution` from `"bundler"` to `"node"`
- `package.json` - Bumped version from `1.0.0` to `1.0.1`

### Testing Performed

1. **Build Verification:**
   ```bash
   npm run build
   cat dist/index.js  # Verified .js extensions present
   ```

2. **Local Link Test:**
   ```bash
   # In calculator package
   npm link
   
   # In website package
   npm link @deanfinancials/calculators
   npm run dev
   # Verified calculator page loads without errors
   ```

3. **npm Publication:**
   ```bash
   npm publish --access public
   # Published successfully as v1.0.1
   ```

4. **Consumer Installation Test:**
   ```bash
   # In website package
   npm unlink @deanfinancials/calculators
   npm install @deanfinancials/calculators@latest
   npm run dev
   # Verified calculator works with published version
   ```

5. **Consumer Package Update (CRITICAL STEP):**
   ```bash
   # In deanfi-website repository
   # Updated package.json: "@deanfinancials/calculators": "^1.0.1"
   npm install  # Updated package-lock.json
   
   # Verified changes
   git diff package.json package-lock.json
   
   # Committed updates
   git add package.json package-lock.json
   git commit -m "chore: update @deanfinancials/calculators to v1.0.1"
   ```

**Important Note:** This step is CRITICAL and must be performed after EVERY package publish. Without updating the consumer's package.json and package-lock.json, production deployments will continue using the old version, even though the new version exists on npm.

### Migration Guide

For consumers upgrading from v1.0.0 to v1.0.1:

**No code changes required.** This is a transparent bug fix.

Simply update the package:

```bash
npm update @deanfinancials/calculators
```

Or install the latest version:

```bash
npm install @deanfinancials/calculators@latest
```

### Lessons Learned

1. **Always verify ESM output** - Check `dist/` files have correct `.js` extensions
2. **Test published packages** - Don't rely solely on `npm link` for testing
3. **Use `moduleResolution: "node"` for npm packages** - Not `"bundler"`
4. **TypeScript requires runtime extensions** - Use `.js` in source for ESM output
5. **Dry-run doesn't catch module resolution issues** - Need actual installation test

### Documentation Updates

- Updated `DEVELOPER_REQUIREMENTS.md` with ESM import path requirements
- Added troubleshooting section for "Cannot find module" errors
- Documented correct TypeScript configuration for npm packages

---

## Version 1.0.0 - 2025-11-21

**Type:** Initial Public Release (MAJOR)  
**Published:** November 21, 2025  
**npm:** https://www.npmjs.com/package/@deanfinancials/calculators/v/1.0.0  
**Status:** Deprecated (use v1.0.1 - contains ESM bug fix)

### Overview

First public release of the `@deanfinancials/calculators` package to npm registry. This package contains all financial calculation logic used on DeanFinancials.com, published for transparency and public verification.

### Package Details

**Package Information:**
- **Name:** @deanfinancials/calculators
- **Scope:** @deanfinancials (organization)
- **Version:** 1.0.0
- **License:** MIT
- **Type:** ESM (module)
- **Size:** 24.8 kB (tarball), 104.4 kB (unpacked)
- **Files:** 43 files

**npm Configuration:**

```json
{
  "name": "@deanfinancials/calculators",
  "version": "1.0.0",
  "type": "module",
  "main": "dist/index.js",
  "types": "dist/index.d.ts",
  "files": [
    "dist",
    "README.md",
    "LICENSE"
  ]
}
```

### Included Calculators

**Debt Calculators:**
1. `calculateDebtPayoff()` - Avalanche and snowball debt payoff strategies
2. `calculateCreditCardPayoff()` - Credit card payoff calculator
3. `calculateDTI()` - Debt-to-income ratio calculator
4. `calculateLoanAmortization()` - Loan amortization schedules
5. `calculateMortgage()` - Mortgage payment and amortization

**Retirement Calculators:**
1. `calculateRetirementBalance()` - Retirement savings projections
2. `calculateWithdrawalStrategy()` - Fixed vs dynamic withdrawal strategies
3. `calculateClaimingStrategy()` - Social Security claiming age analysis
4. `calculateFourZeroOneKVsIRA()` - 401(k) vs IRA comparison

### TypeScript Configuration

**Initial Configuration (v1.0.0):**

```jsonc
// tsconfig.json
{
  "compilerOptions": {
    "target": "ES2020",
    "module": "ES2020",
    "lib": ["ES2020"],
    "declaration": true,
    "outDir": "./dist",
    "rootDir": "./src",
    "strict": true,
    "esModuleInterop": true,
    "skipLibCheck": true,
    "forceConsistentCasingInFileNames": true,
    "moduleResolution": "bundler",  // NOTE: Changed to "node" in v1.0.1
    "resolveJsonModule": true,
    "declarationMap": true,
    "sourceMap": true
  }
}
```

### npm Organization Setup

**Organization Creation:**
- **Organization Name:** deanfinancials
- **URL:** https://www.npmjs.com/org/deanfinancials
- **Created:** November 21, 2025
- **Purpose:** Host all DeanFinancials public packages

**Initial Member:**
- Username: gibsonneo
- Role: Owner

### Publication Process

**Authentication Method:**

Due to WSL environment limitations with browser-based npm login, used legacy authentication:

```bash
npm adduser --auth-type=legacy
```

Provided:
- Username: gibsonneo
- Password: (secure)
- Email: (public)
- OTP: 065081 (from email)

**Publication Command:**

```bash
npm publish --access public
```

**Result:** Successfully published to https://registry.npmjs.org/

### Build Output

**Generated Files (43 total):**

```
dist/
├── index.js (912 bytes)
├── index.d.ts (1.2 kB)
├── index.d.ts.map
├── index.js.map
├── debt/
│   ├── creditCardPayoff.js (3.3 kB)
│   ├── creditCardPayoff.d.ts (1.7 kB)
│   ├── debtPayoff.js (3.7 kB)
│   ├── debtPayoff.d.ts (1.8 kB)
│   ├── debtToIncomeRatio.js (2.3 kB)
│   ├── debtToIncomeRatio.d.ts (1.2 kB)
│   ├── loanCalculator.js (3.6 kB)
│   ├── loanCalculator.d.ts (2.0 kB)
│   ├── mortgageCalculator.js (7.2 kB)
│   ├── mortgageCalculator.d.ts (2.4 kB)
│   └── (source maps for each)
└── retirement/
    ├── fourZeroOneKVsIRA.js (3.5 kB)
    ├── fourZeroOneKVsIRA.d.ts (1.3 kB)
    ├── retirement.js (3.5 kB)
    ├── retirement.d.ts (2.1 kB)
    ├── socialSecurity.js (6.2 kB)
    ├── socialSecurity.d.ts (2.9 kB)
    ├── withdrawalStrategy.js (3.9 kB)
    ├── withdrawalStrategy.d.ts (1.6 kB)
    └── (source maps for each)
```

### Known Issue (Fixed in v1.0.1)

**Issue:** Module resolution errors when importing package

**Symptom:**
```
Error [ERR_MODULE_NOT_FOUND]: Cannot find module
```

**Resolution:** Upgrade to v1.0.1

### Initial Consumers

**Primary Consumer:** deanfi-website (DeanFinancials.com)

**Installation in deanfi-website:**

```bash
npm install @deanfinancials/calculators
```

**Usage Example:**

```typescript
// src/components/calculators/DebtPayoffCalculator.tsx
import { calculateDebtPayoff } from '@deanfinancials/calculators';

const results = calculateDebtPayoff({
  debts: [
    { balance: 5000, interestRate: 18, minimumPayment: 150 },
    { balance: 3000, interestRate: 12, minimumPayment: 90 }
  ],
  extraMonthlyPayment: 200,
  strategy: 'avalanche'
});
```

---

## Pre-Publication Development

### Project Initialization

**Date:** November 2025  
**Repository Created:** https://github.com/GibsonNeo/deanfi-calculators

### Initial Structure Setup

**Created Files:**
- `package.json` - Package metadata and scripts
- `tsconfig.json` - TypeScript configuration
- `src/index.ts` - Main export file
- `.gitignore` - Git ignore rules
- `.npmignore` - npm publish ignore rules
- `LICENSE` - MIT license
- `README.md` - Package documentation

**Initial package.json:**

```json
{
  "name": "@deanfinancials/calculators",
  "version": "1.0.0",
  "description": "Transparent financial calculator library used by DeanFinancials.com",
  "main": "dist/index.js",
  "types": "dist/index.d.ts",
  "scripts": {
    "build": "tsc",
    "test": "echo \"No tests yet\" && exit 0",
    "prepublishOnly": "npm run build"
  },
  "keywords": [
    "finance",
    "calculator",
    "debt",
    "retirement",
    "mortgage",
    "transparent"
  ],
  "author": "Dean Financials",
  "license": "MIT",
  "repository": {
    "type": "git",
    "url": "https://github.com/GibsonNeo/deanfi-calculators.git"
  },
  "devDependencies": {
    "typescript": "^5.3.3"
  }
}
```

### Calculator Implementations

**Debt Calculators Implemented:**

1. **debtPayoff.ts** - Debt avalanche and snowball strategies
   - Types: `Debt`, `PayoffResult`, `DebtSnapshot`, `MonthlySnapshot`
   - Functions: `calculateDebtPayoff()`, `comparePayoffStrategies()`
   - Algorithm: Prioritizes by interest rate (avalanche) or balance (snowball)
   - Month-by-month amortization tracking

2. **creditCardPayoff.ts** - Credit card payoff scenarios
   - Types: `CreditCardInputs`, `PayoffScenario`, `MonthlySnapshot`
   - Function: `calculateCreditCardPayoff()`
   - Handles minimum payment-only vs accelerated payoff

3. **debtToIncomeRatio.ts** - DTI calculation
   - Types: `DebtItem`, `DTIResult`
   - Function: `calculateDTI()`
   - Calculates front-end and back-end DTI ratios

4. **loanCalculator.ts** - General loan amortization
   - Types: `LoanInputs`, `AmortizationSchedule`, `LoanSummary`
   - Functions: `calculateMonthlyPayment()`, `calculateLoanAmortization()`, `calculateRemainingBalance()`

5. **mortgageCalculator.ts** - Mortgage-specific calculations
   - Types: `MortgageInputs`, `MortgageAmortizationEntry`, `MortgageSummary`
   - Functions: `calculateMortgage()`, `calculateAffordableHome()`
   - Includes PMI, property taxes, insurance

**Retirement Calculators Implemented:**

1. **retirement.ts** - Basic retirement projections
   - Compound interest with monthly contributions
   - Inflation adjustment
   - Year-by-year projections

2. **withdrawalStrategy.ts** - Retirement withdrawal strategies
   - Fixed dollar withdrawals (4% rule)
   - Dynamic percentage withdrawals
   - Success probability analysis

3. **socialSecurity.ts** - Social Security benefit calculations
   - Claiming age optimization (62-70)
   - Full Retirement Age (FRA) adjustments
   - Delayed retirement credits
   - Break-even analysis

4. **fourZeroOneKVsIRA.ts** - 401(k) vs IRA comparison
   - Tax-deferred vs Roth comparisons
   - Employer match considerations
   - Contribution limit analysis

### CommonJS to ESM Migration

**Initial Implementation:** CommonJS modules

**Problem:** deanfi-website uses Astro/Vite which requires ESM

**Migration Steps:**

1. **Added to package.json:**
   ```json
   {
     "type": "module"
   }
   ```

2. **Updated tsconfig.json:**
   ```jsonc
   {
     "compilerOptions": {
       "module": "ES2020",  // Changed from "commonjs"
       "target": "ES2020"
     }
   }
   ```

3. **Fixed Duplicate Exports:**
   - Issue: Both `debtPayoff.ts` and `creditCardPayoff.ts` exported `MonthlySnapshot`
   - Solution: Renamed to `DebtPayoffMonthlySnapshot` and `CreditCardMonthlySnapshot`

**Result:** Successfully converted to ESM, compatible with modern bundlers

### Local Development Setup

**npm link workflow for local testing:**

```bash
# In deanfi-calculators
npm link

# In deanfi-website
npm link @deanfinancials/calculators
```

This created a symlink for development:
```
deanfi-website/node_modules/@deanfinancials/calculators
  → /home/wes/deanfinancialsrepos/deanfi-calculators
```

**Benefits:**
- Real-time changes reflected in website
- No need to republish for testing
- Easy debugging with source maps

**Limitations:**
- Only works locally
- Must unlink before publishing to npm
- Can cause confusion if left linked

---

## Development Philosophy

### Transparency First

Every calculator in this package is:

1. **Open Source** - Full source code available on GitHub
2. **Well-Documented** - Comments explain formulas and edge cases
3. **Type-Safe** - Complete TypeScript definitions
4. **Independently Verifiable** - Users can verify calculations

### No Black Boxes

Financial calculations should never be:
- Obfuscated or minified (source is readable)
- Hidden in closed-source libraries
- Proprietary or secret

Users have a right to know how their financial projections are calculated.

### Accuracy Over Everything

- Use precise decimal math
- Handle edge cases explicitly
- Document rounding behavior
- Test against known examples
- Never sacrifice accuracy for performance

### Calculation Methodology

All calculators follow established financial principles:

- **Debt Payoff:** Standard avalanche/snowball methodologies
- **Compound Interest:** Standard financial formulas (FV, PV, PMT)
- **Amortization:** Standard loan amortization formula
- **Social Security:** Based on SSA published rules
- **Retirement Projections:** Monte Carlo simulations and deterministic models

---

## Future Roadmap

### Planned Features

**v1.1.0 - Testing Infrastructure**
- [ ] Vitest setup
- [ ] Unit tests for all calculators
- [ ] Integration tests
- [ ] Regression test suite
- [ ] CI/CD with GitHub Actions

**v1.2.0 - Additional Calculators**
- [ ] Investment return calculators
- [ ] Tax estimation calculators
- [ ] Budget planning tools
- [ ] College savings (529) calculators
- [ ] Life insurance needs calculator

**v1.3.0 - Enhanced Features**
- [ ] Inflation adjustment options
- [ ] Multiple interest rate scenarios
- [ ] Monte Carlo simulations
- [ ] Historical data backtesting

**v2.0.0 - Breaking Changes (TBD)**
- [ ] Potential API redesign based on usage feedback
- [ ] Performance optimizations
- [ ] WebAssembly for complex calculations

### Documentation Improvements

- [ ] Auto-generated API documentation (TypeDoc)
- [ ] Interactive examples website
- [ ] Formula explanation pages
- [ ] Video tutorials
- [ ] Comparison with other calculators

---

## Collaboration Guidelines

### Contributing Calculators

When adding new calculators:

1. **Research** - Verify formula against authoritative sources
2. **Document** - Include formula reference and methodology
3. **Test** - Create test cases with known examples
4. **Type Safety** - Full TypeScript definitions
5. **Pure Functions** - No side effects
6. **Edge Cases** - Handle all edge cases explicitly

### Code Review Checklist

- [ ] All functions have JSDoc comments
- [ ] TypeScript types are complete
- [ ] No runtime dependencies added
- [ ] Formulas match documented methodology
- [ ] Edge cases are handled
- [ ] Examples are provided
- [ ] Tests are included
- [ ] README is updated
- [ ] CHANGELOG is updated

---

## Support and Contact

**Issues:** https://github.com/GibsonNeo/deanfi-calculators/issues  
**Discussions:** https://github.com/GibsonNeo/deanfi-calculators/discussions  
**Email:** support@deanfinancials.com  
**Website:** https://deanfinancials.com

---

## License

MIT License - See [LICENSE](./LICENSE) file

---

**Document Maintained By:** DeanFinancials Development Team  
**Last Updated:** November 21, 2025  
**Document Version:** 1.0.0
