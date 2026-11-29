/**
 * RMD (Required Minimum Distribution) Calculator
 *
 * Calculates required minimum distributions from retirement accounts
 * based on IRS life expectancy tables and current regulations.
 *
 * Key Rules (SECURE Act 2.0):
 * - Age 73: RMD starting age for those born 1951-1959
 * - Age 75: RMD starting age for those born 1960 or later (effective 2033)
 * - First RMD: Due by April 1 of the year after reaching RMD age
 * - Subsequent RMDs: Due by December 31 of each year
 * - Penalty: 25% excise tax on amounts not withdrawn (10% if corrected within 2 years)
 *
 * Affected Accounts:
 * - Traditional IRA, SEP IRA, SIMPLE IRA
 * - 401(k), 403(b), 457(b)
 * - Roth 401(k) (prior to 2024, now exempt)
 * - NOT Roth IRAs (unless inherited)
 *
 * @module retirement/rmdCalculator
 */

// ============================================================================
// IRS LIFE EXPECTANCY TABLES (Publication 590-B)
// ============================================================================

/**
 * IRS Uniform Lifetime Table (Table III)
 * Used by most IRA owners to calculate RMDs
 * Based on joint life expectancy with hypothetical beneficiary 10 years younger
 * Updated for 2022+ per IRS final regulations
 */
export const UNIFORM_LIFETIME_TABLE: Record<number, number> = {
  72: 27.4,
  73: 26.5,
  74: 25.5,
  75: 24.6,
  76: 23.7,
  77: 22.9,
  78: 22.0,
  79: 21.1,
  80: 20.2,
  81: 19.4,
  82: 18.5,
  83: 17.7,
  84: 16.8,
  85: 16.0,
  86: 15.2,
  87: 14.4,
  88: 13.7,
  89: 12.9,
  90: 12.2,
  91: 11.5,
  92: 10.8,
  93: 10.1,
  94: 9.5,
  95: 8.9,
  96: 8.4,
  97: 7.8,
  98: 7.3,
  99: 6.8,
  100: 6.4,
  101: 6.0,
  102: 5.6,
  103: 5.2,
  104: 4.9,
  105: 4.6,
  106: 4.3,
  107: 4.1,
  108: 3.9,
  109: 3.7,
  110: 3.5,
  111: 3.4,
  112: 3.3,
  113: 3.1,
  114: 3.0,
  115: 2.9,
  116: 2.8,
  117: 2.7,
  118: 2.5,
  119: 2.3,
  120: 2.0,
};

/**
 * IRS Joint Life and Last Survivor Expectancy Table (Table II), 2022+ version
 * (Treas. Reg. 1.401(a)(9)-9(d), reproduced in Publication 590-B, Appendix B).
 * Used when spouse is sole beneficiary AND more than 10 years younger.
 *
 * Rows cover owner ages 72-120; each row lists beneficiary ages 20 through
 * (owner age - 11), i.e. every combination where the Joint table applies.
 * Spouse ages under 20 fall back to the Uniform Lifetime Table.
 */
const JOINT_LIFE_TABLE_MIN_SPOUSE_AGE = 20;
const JOINT_LIFE_TABLE_ROWS: Record<number, number[]> = {
  72: [65.1, 64.2, 63.2, 62.2, 61.3, 60.3, 59.3, 58.4, 57.4, 56.5, 55.5, 54.5, 53.6, 52.6, 51.7, 50.8, 49.8, 48.9, 47.9, 47.0, 46.0, 45.1, 44.2, 43.2, 42.3, 41.4, 40.5, 39.6, 38.7, 37.8, 36.9, 36.0, 35.2, 34.3, 33.5, 32.7, 31.9, 31.1, 30.3, 29.5, 28.8, 28.1],
  73: [65.1, 64.2, 63.2, 62.2, 61.2, 60.3, 59.3, 58.4, 57.4, 56.4, 55.5, 54.5, 53.6, 52.6, 51.7, 50.7, 49.8, 48.8, 47.9, 46.9, 46.0, 45.1, 44.1, 43.2, 42.3, 41.4, 40.4, 39.5, 38.6, 37.7, 36.8, 36.0, 35.1, 34.2, 33.4, 32.6, 31.7, 30.9, 30.1, 29.4, 28.6, 27.9, 27.2],
  74: [65.1, 64.1, 63.2, 62.2, 61.2, 60.3, 59.3, 58.3, 57.4, 56.4, 55.5, 54.5, 53.6, 52.6, 51.7, 50.7, 49.8, 48.8, 47.9, 46.9, 46.0, 45.0, 44.1, 43.2, 42.2, 41.3, 40.4, 39.5, 38.6, 37.7, 36.8, 35.9, 35.0, 34.1, 33.3, 32.4, 31.6, 30.8, 30.0, 29.2, 28.4, 27.7, 27.0, 26.2],
  75: [65.1, 64.1, 63.2, 62.2, 61.2, 60.3, 59.3, 58.3, 57.4, 56.4, 55.5, 54.5, 53.5, 52.6, 51.6, 50.7, 49.7, 48.8, 47.8, 46.9, 45.9, 45.0, 44.1, 43.1, 42.2, 41.3, 40.3, 39.4, 38.5, 37.6, 36.7, 35.8, 34.9, 34.1, 33.2, 32.4, 31.5, 30.7, 29.9, 29.1, 28.3, 27.5, 26.8, 26.1, 25.3],
  76: [65.1, 64.1, 63.2, 62.2, 61.2, 60.2, 59.3, 58.3, 57.4, 56.4, 55.4, 54.5, 53.5, 52.6, 51.6, 50.7, 49.7, 48.8, 47.8, 46.9, 45.9, 45.0, 44.0, 43.1, 42.2, 41.2, 40.3, 39.4, 38.5, 37.5, 36.6, 35.7, 34.9, 34.0, 33.1, 32.3, 31.4, 30.6, 29.8, 29.0, 28.2, 27.4, 26.6, 25.9, 25.2, 24.4],
  77: [65.1, 64.1, 63.1, 62.2, 61.2, 60.2, 59.3, 58.3, 57.3, 56.4, 55.4, 54.5, 53.5, 52.6, 51.6, 50.7, 49.7, 48.8, 47.8, 46.9, 45.9, 45.0, 44.0, 43.1, 42.1, 41.2, 40.3, 39.3, 38.4, 37.5, 36.6, 35.7, 34.8, 33.9, 33.0, 32.2, 31.3, 30.5, 29.7, 28.8, 28.0, 27.3, 26.5, 25.7, 25.0, 24.3, 23.5],
  78: [65.1, 64.1, 63.1, 62.2, 61.2, 60.2, 59.3, 58.3, 57.3, 56.4, 55.4, 54.5, 53.5, 52.6, 51.6, 50.6, 49.7, 48.7, 47.8, 46.8, 45.9, 44.9, 44.0, 43.0, 42.1, 41.2, 40.2, 39.3, 38.4, 37.5, 36.5, 35.6, 34.7, 33.9, 33.0, 32.1, 31.2, 30.4, 29.6, 28.7, 27.9, 27.1, 26.4, 25.6, 24.8, 24.1, 23.4, 22.7],
  79: [65.1, 64.1, 63.1, 62.2, 61.2, 60.2, 59.3, 58.3, 57.3, 56.4, 55.4, 54.5, 53.5, 52.5, 51.6, 50.6, 49.7, 48.7, 47.8, 46.8, 45.9, 44.9, 44.0, 43.0, 42.1, 41.1, 40.2, 39.3, 38.3, 37.4, 36.5, 35.6, 34.7, 33.8, 32.9, 32.0, 31.2, 30.3, 29.5, 28.7, 27.8, 27.0, 26.2, 25.5, 24.7, 23.9, 23.2, 22.5, 21.8],
  80: [65.1, 64.1, 63.1, 62.1, 61.2, 60.2, 59.2, 58.3, 57.3, 56.4, 55.4, 54.4, 53.5, 52.5, 51.6, 50.6, 49.7, 48.7, 47.8, 46.8, 45.9, 44.9, 43.9, 43.0, 42.1, 41.1, 40.2, 39.2, 38.3, 37.4, 36.5, 35.5, 34.6, 33.7, 32.9, 32.0, 31.1, 30.3, 29.4, 28.6, 27.8, 26.9, 26.1, 25.3, 24.6, 23.8, 23.1, 22.3, 21.6, 20.9],
  81: [65.1, 64.1, 63.1, 62.1, 61.2, 60.2, 59.2, 58.3, 57.3, 56.4, 55.4, 54.4, 53.5, 52.5, 51.6, 50.6, 49.7, 48.7, 47.7, 46.8, 45.8, 44.9, 43.9, 43.0, 42.0, 41.1, 40.1, 39.2, 38.3, 37.3, 36.4, 35.5, 34.6, 33.7, 32.8, 31.9, 31.1, 30.2, 29.3, 28.5, 27.7, 26.9, 26.0, 25.2, 24.5, 23.7, 22.9, 22.2, 21.5, 20.7, 20.0],
  82: [65.1, 64.1, 63.1, 62.1, 61.2, 60.2, 59.2, 58.3, 57.3, 56.3, 55.4, 54.4, 53.5, 52.5, 51.6, 50.6, 49.7, 48.7, 47.7, 46.8, 45.8, 44.9, 43.9, 43.0, 42.0, 41.1, 40.1, 39.2, 38.3, 37.3, 36.4, 35.5, 34.6, 33.7, 32.8, 31.9, 31.0, 30.1, 29.3, 28.4, 27.6, 26.8, 26.0, 25.2, 24.4, 23.6, 22.8, 22.1, 21.3, 20.6, 19.9, 19.2],
  83: [65.1, 64.1, 63.1, 62.1, 61.2, 60.2, 59.2, 58.3, 57.3, 56.3, 55.4, 54.4, 53.5, 52.5, 51.6, 50.6, 49.6, 48.7, 47.7, 46.8, 45.8, 44.9, 43.9, 43.0, 42.0, 41.1, 40.1, 39.2, 38.2, 37.3, 36.4, 35.4, 34.5, 33.6, 32.7, 31.8, 31.0, 30.1, 29.2, 28.4, 27.5, 26.7, 25.9, 25.1, 24.3, 23.5, 22.7, 22.0, 21.2, 20.5, 19.7, 19.0, 18.3],
  84: [65.1, 64.1, 63.1, 62.1, 61.2, 60.2, 59.2, 58.3, 57.3, 56.3, 55.4, 54.4, 53.5, 52.5, 51.5, 50.6, 49.6, 48.7, 47.7, 46.8, 45.8, 44.9, 43.9, 42.9, 42.0, 41.0, 40.1, 39.2, 38.2, 37.3, 36.3, 35.4, 34.5, 33.6, 32.7, 31.8, 30.9, 30.0, 29.2, 28.3, 27.5, 26.7, 25.8, 25.0, 24.2, 23.4, 22.6, 21.9, 21.1, 20.4, 19.6, 18.9, 18.2, 17.5],
  85: [65.1, 64.1, 63.1, 62.1, 61.2, 60.2, 59.2, 58.3, 57.3, 56.3, 55.4, 54.4, 53.5, 52.5, 51.5, 50.6, 49.6, 48.7, 47.7, 46.8, 45.8, 44.8, 43.9, 42.9, 42.0, 41.0, 40.1, 39.1, 38.2, 37.3, 36.3, 35.4, 34.5, 33.6, 32.7, 31.8, 30.9, 30.0, 29.1, 28.3, 27.4, 26.6, 25.8, 25.0, 24.1, 23.3, 22.6, 21.8, 21.0, 20.3, 19.5, 18.8, 18.1, 17.4, 16.7],
  86: [65.1, 64.1, 63.1, 62.1, 61.1, 60.2, 59.2, 58.2, 57.3, 56.3, 55.4, 54.4, 53.5, 52.5, 51.5, 50.6, 49.6, 48.7, 47.7, 46.7, 45.8, 44.8, 43.9, 42.9, 42.0, 41.0, 40.1, 39.1, 38.2, 37.2, 36.3, 35.4, 34.5, 33.5, 32.6, 31.7, 30.9, 30.0, 29.1, 28.2, 27.4, 26.6, 25.7, 24.9, 24.1, 23.3, 22.5, 21.7, 20.9, 20.2, 19.4, 18.7, 17.9, 17.2, 16.5, 15.9],
  87: [65.0, 64.1, 63.1, 62.1, 61.1, 60.2, 59.2, 58.2, 57.3, 56.3, 55.4, 54.4, 53.4, 52.5, 51.5, 50.6, 49.6, 48.7, 47.7, 46.7, 45.8, 44.8, 43.9, 42.9, 42.0, 41.0, 40.1, 39.1, 38.2, 37.2, 36.3, 35.4, 34.4, 33.5, 32.6, 31.7, 30.8, 29.9, 29.1, 28.2, 27.4, 26.5, 25.7, 24.9, 24.0, 23.2, 22.4, 21.6, 20.9, 20.1, 19.3, 18.6, 17.8, 17.1, 16.4, 15.7, 15.1],
  88: [65.0, 64.1, 63.1, 62.1, 61.1, 60.2, 59.2, 58.2, 57.3, 56.3, 55.4, 54.4, 53.4, 52.5, 51.5, 50.6, 49.6, 48.7, 47.7, 46.7, 45.8, 44.8, 43.9, 42.9, 42.0, 41.0, 40.0, 39.1, 38.2, 37.2, 36.3, 35.3, 34.4, 33.5, 32.6, 31.7, 30.8, 29.9, 29.0, 28.2, 27.3, 26.5, 25.6, 24.8, 24.0, 23.2, 22.4, 21.6, 20.8, 20.0, 19.2, 18.5, 17.7, 17.0, 16.3, 15.6, 14.9, 14.3],
  89: [65.0, 64.1, 63.1, 62.1, 61.1, 60.2, 59.2, 58.2, 57.3, 56.3, 55.4, 54.4, 53.4, 52.5, 51.5, 50.6, 49.6, 48.7, 47.7, 46.7, 45.8, 44.8, 43.9, 42.9, 41.9, 41.0, 40.0, 39.1, 38.1, 37.2, 36.3, 35.3, 34.4, 33.5, 32.6, 31.7, 30.8, 29.9, 29.0, 28.2, 27.3, 26.4, 25.6, 24.8, 24.0, 23.1, 22.3, 21.5, 20.7, 20.0, 19.2, 18.4, 17.7, 16.9, 16.2, 15.5, 14.8, 14.2, 13.5],
  90: [65.0, 64.1, 63.1, 62.1, 61.1, 60.2, 59.2, 58.2, 57.3, 56.3, 55.4, 54.4, 53.4, 52.5, 51.5, 50.6, 49.6, 48.6, 47.7, 46.7, 45.8, 44.8, 43.9, 42.9, 41.9, 41.0, 40.0, 39.1, 38.1, 37.2, 36.3, 35.3, 34.4, 33.5, 32.6, 31.7, 30.8, 29.9, 29.0, 28.1, 27.3, 26.4, 25.6, 24.7, 23.9, 23.1, 22.3, 21.5, 20.7, 19.9, 19.1, 18.4, 17.6, 16.9, 16.1, 15.4, 14.7, 14.1, 13.4, 12.8],
  91: [65.0, 64.1, 63.1, 62.1, 61.1, 60.2, 59.2, 58.2, 57.3, 56.3, 55.3, 54.4, 53.4, 52.5, 51.5, 50.6, 49.6, 48.6, 47.7, 46.7, 45.8, 44.8, 43.9, 42.9, 41.9, 41.0, 40.0, 39.1, 38.1, 37.2, 36.2, 35.3, 34.4, 33.5, 32.5, 31.6, 30.7, 29.9, 29.0, 28.1, 27.3, 26.4, 25.6, 24.7, 23.9, 23.1, 22.3, 21.5, 20.7, 19.9, 19.1, 18.3, 17.5, 16.8, 16.1, 15.3, 14.6, 14.0, 13.3, 12.7, 12.1],
  92: [65.0, 64.1, 63.1, 62.1, 61.1, 60.2, 59.2, 58.2, 57.3, 56.3, 55.3, 54.4, 53.4, 52.5, 51.5, 50.6, 49.6, 48.6, 47.7, 46.7, 45.8, 44.8, 43.8, 42.9, 41.9, 41.0, 40.0, 39.1, 38.1, 37.2, 36.2, 35.3, 34.4, 33.5, 32.5, 31.6, 30.7, 29.8, 29.0, 28.1, 27.2, 26.4, 25.5, 24.7, 23.9, 23.0, 22.2, 21.4, 20.6, 19.8, 19.0, 18.3, 17.5, 16.7, 16.0, 15.3, 14.6, 13.9, 13.2, 12.6, 11.9, 11.4],
  93: [65.0, 64.1, 63.1, 62.1, 61.1, 60.2, 59.2, 58.2, 57.3, 56.3, 55.3, 54.4, 53.4, 52.5, 51.5, 50.6, 49.6, 48.6, 47.7, 46.7, 45.8, 44.8, 43.8, 42.9, 41.9, 41.0, 40.0, 39.1, 38.1, 37.2, 36.2, 35.3, 34.4, 33.4, 32.5, 31.6, 30.7, 29.8, 29.0, 28.1, 27.2, 26.4, 25.5, 24.7, 23.8, 23.0, 22.2, 21.4, 20.6, 19.8, 19.0, 18.2, 17.4, 16.7, 15.9, 15.2, 14.5, 13.8, 13.1, 12.5, 11.9, 11.3, 10.7],
  94: [65.0, 64.1, 63.1, 62.1, 61.1, 60.2, 59.2, 58.2, 57.3, 56.3, 55.3, 54.4, 53.4, 52.5, 51.5, 50.6, 49.6, 48.6, 47.7, 46.7, 45.8, 44.8, 43.8, 42.9, 41.9, 41.0, 40.0, 39.1, 38.1, 37.2, 36.2, 35.3, 34.4, 33.4, 32.5, 31.6, 30.7, 29.8, 28.9, 28.1, 27.2, 26.3, 25.5, 24.7, 23.8, 23.0, 22.2, 21.4, 20.6, 19.8, 19.0, 18.2, 17.4, 16.6, 15.9, 15.2, 14.4, 13.7, 13.1, 12.4, 11.8, 11.2, 10.6, 10.0],
  95: [65.0, 64.1, 63.1, 62.1, 61.1, 60.2, 59.2, 58.2, 57.3, 56.3, 55.3, 54.4, 53.4, 52.5, 51.5, 50.6, 49.6, 48.6, 47.7, 46.7, 45.8, 44.8, 43.8, 42.9, 41.9, 41.0, 40.0, 39.1, 38.1, 37.2, 36.2, 35.3, 34.4, 33.4, 32.5, 31.6, 30.7, 29.8, 28.9, 28.1, 27.2, 26.3, 25.5, 24.6, 23.8, 23.0, 22.2, 21.4, 20.6, 19.7, 18.9, 18.2, 17.4, 16.6, 15.9, 15.1, 14.4, 13.7, 13.0, 12.3, 11.7, 11.1, 10.5, 9.9, 9.4],
  96: [65.0, 64.1, 63.1, 62.1, 61.1, 60.2, 59.2, 58.2, 57.3, 56.3, 55.3, 54.4, 53.4, 52.5, 51.5, 50.6, 49.6, 48.6, 47.7, 46.7, 45.8, 44.8, 43.8, 42.9, 41.9, 41.0, 40.0, 39.1, 38.1, 37.2, 36.2, 35.3, 34.3, 33.4, 32.5, 31.6, 30.7, 29.8, 28.9, 28.0, 27.2, 26.3, 25.5, 24.6, 23.8, 23.0, 22.2, 21.3, 20.5, 19.7, 18.9, 18.1, 17.4, 16.6, 15.8, 15.1, 14.3, 13.6, 12.9, 12.3, 11.6, 11.0, 10.4, 9.9, 9.3, 8.8],
  97: [65.0, 64.1, 63.1, 62.1, 61.1, 60.2, 59.2, 58.2, 57.3, 56.3, 55.3, 54.4, 53.4, 52.5, 51.5, 50.6, 49.6, 48.6, 47.7, 46.7, 45.8, 44.8, 43.8, 42.9, 41.9, 41.0, 40.0, 39.1, 38.1, 37.2, 36.2, 35.3, 34.3, 33.4, 32.5, 31.6, 30.7, 29.8, 28.9, 28.0, 27.2, 26.3, 25.5, 24.6, 23.8, 23.0, 22.1, 21.3, 20.5, 19.7, 18.9, 18.1, 17.3, 16.6, 15.8, 15.0, 14.3, 13.6, 12.9, 12.2, 11.6, 11.0, 10.4, 9.8, 9.2, 8.7, 8.3],
  98: [65.0, 64.1, 63.1, 62.1, 61.1, 60.2, 59.2, 58.2, 57.3, 56.3, 55.3, 54.4, 53.4, 52.5, 51.5, 50.6, 49.6, 48.6, 47.7, 46.7, 45.8, 44.8, 43.8, 42.9, 41.9, 41.0, 40.0, 39.1, 38.1, 37.2, 36.2, 35.3, 34.3, 33.4, 32.5, 31.6, 30.7, 29.8, 28.9, 28.0, 27.2, 26.3, 25.5, 24.6, 23.8, 22.9, 22.1, 21.3, 20.5, 19.7, 18.9, 18.1, 17.3, 16.5, 15.8, 15.0, 14.3, 13.6, 12.9, 12.2, 11.5, 10.9, 10.3, 9.7, 9.2, 8.7, 8.2, 7.7],
  99: [65.0, 64.1, 63.1, 62.1, 61.1, 60.2, 59.2, 58.2, 57.3, 56.3, 55.3, 54.4, 53.4, 52.5, 51.5, 50.6, 49.6, 48.6, 47.7, 46.7, 45.8, 44.8, 43.8, 42.9, 41.9, 41.0, 40.0, 39.1, 38.1, 37.2, 36.2, 35.3, 34.3, 33.4, 32.5, 31.6, 30.7, 29.8, 28.9, 28.0, 27.2, 26.3, 25.4, 24.6, 23.8, 22.9, 22.1, 21.3, 20.5, 19.7, 18.9, 18.1, 17.3, 16.5, 15.7, 15.0, 14.3, 13.5, 12.8, 12.2, 11.5, 10.9, 10.2, 9.7, 9.1, 8.6, 8.1, 7.6, 7.2],
  100: [65.0, 64.1, 63.1, 62.1, 61.1, 60.2, 59.2, 58.2, 57.3, 56.3, 55.3, 54.4, 53.4, 52.5, 51.5, 50.6, 49.6, 48.6, 47.7, 46.7, 45.8, 44.8, 43.8, 42.9, 41.9, 41.0, 40.0, 39.0, 38.1, 37.1, 36.2, 35.3, 34.3, 33.4, 32.5, 31.6, 30.7, 29.8, 28.9, 28.0, 27.1, 26.3, 25.4, 24.6, 23.8, 22.9, 22.1, 21.3, 20.5, 19.7, 18.9, 18.1, 17.3, 16.5, 15.7, 15.0, 14.2, 13.5, 12.8, 12.1, 11.5, 10.8, 10.2, 9.6, 9.1, 8.5, 8.0, 7.6, 7.2, 6.8],
  101: [65.0, 64.1, 63.1, 62.1, 61.1, 60.2, 59.2, 58.2, 57.3, 56.3, 55.3, 54.4, 53.4, 52.5, 51.5, 50.6, 49.6, 48.6, 47.7, 46.7, 45.8, 44.8, 43.8, 42.9, 41.9, 41.0, 40.0, 39.0, 38.1, 37.1, 36.2, 35.3, 34.3, 33.4, 32.5, 31.6, 30.7, 29.8, 28.9, 28.0, 27.1, 26.3, 25.4, 24.6, 23.8, 22.9, 22.1, 21.3, 20.5, 19.7, 18.9, 18.1, 17.3, 16.5, 15.7, 15.0, 14.2, 13.5, 12.8, 12.1, 11.4, 10.8, 10.2, 9.6, 9.0, 8.5, 8.0, 7.5, 7.1, 6.7, 6.3],
  102: [65.0, 64.1, 63.1, 62.1, 61.1, 60.2, 59.2, 58.2, 57.3, 56.3, 55.3, 54.4, 53.4, 52.5, 51.5, 50.6, 49.6, 48.6, 47.7, 46.7, 45.8, 44.8, 43.8, 42.9, 41.9, 41.0, 40.0, 39.0, 38.1, 37.1, 36.2, 35.3, 34.3, 33.4, 32.5, 31.6, 30.7, 29.8, 28.9, 28.0, 27.1, 26.3, 25.4, 24.6, 23.7, 22.9, 22.1, 21.3, 20.5, 19.7, 18.8, 18.0, 17.3, 16.5, 15.7, 14.9, 14.2, 13.5, 12.8, 12.1, 11.4, 10.8, 10.1, 9.6, 9.0, 8.5, 8.0, 7.5, 7.0, 6.6, 6.3, 5.9],
  103: [65.0, 64.1, 63.1, 62.1, 61.1, 60.2, 59.2, 58.2, 57.3, 56.3, 55.3, 54.4, 53.4, 52.5, 51.5, 50.5, 49.6, 48.6, 47.7, 46.7, 45.8, 44.8, 43.8, 42.9, 41.9, 41.0, 40.0, 39.0, 38.1, 37.1, 36.2, 35.3, 34.3, 33.4, 32.5, 31.6, 30.7, 29.8, 28.9, 28.0, 27.1, 26.3, 25.4, 24.6, 23.7, 22.9, 22.1, 21.3, 20.5, 19.6, 18.8, 18.0, 17.3, 16.5, 15.7, 14.9, 14.2, 13.5, 12.8, 12.1, 11.4, 10.7, 10.1, 9.5, 9.0, 8.4, 7.9, 7.4, 7.0, 6.6, 6.2, 5.9, 5.5],
  104: [65.0, 64.1, 63.1, 62.1, 61.1, 60.2, 59.2, 58.2, 57.3, 56.3, 55.3, 54.4, 53.4, 52.5, 51.5, 50.5, 49.6, 48.6, 47.7, 46.7, 45.8, 44.8, 43.8, 42.9, 41.9, 41.0, 40.0, 39.0, 38.1, 37.1, 36.2, 35.3, 34.3, 33.4, 32.5, 31.6, 30.7, 29.8, 28.9, 28.0, 27.1, 26.3, 25.4, 24.6, 23.7, 22.9, 22.1, 21.3, 20.5, 19.6, 18.8, 18.0, 17.2, 16.5, 15.7, 14.9, 14.2, 13.5, 12.7, 12.0, 11.4, 10.7, 10.1, 9.5, 8.9, 8.4, 7.9, 7.4, 7.0, 6.6, 6.2, 5.8, 5.5, 5.2],
  105: [65.0, 64.1, 63.1, 62.1, 61.1, 60.2, 59.2, 58.2, 57.3, 56.3, 55.3, 54.4, 53.4, 52.5, 51.5, 50.5, 49.6, 48.6, 47.7, 46.7, 45.7, 44.8, 43.8, 42.9, 41.9, 41.0, 40.0, 39.0, 38.1, 37.1, 36.2, 35.3, 34.3, 33.4, 32.5, 31.6, 30.7, 29.8, 28.9, 28.0, 27.1, 26.3, 25.4, 24.6, 23.7, 22.9, 22.1, 21.3, 20.5, 19.6, 18.8, 18.0, 17.2, 16.5, 15.7, 14.9, 14.2, 13.4, 12.7, 12.0, 11.4, 10.7, 10.1, 9.5, 8.9, 8.4, 7.9, 7.4, 6.9, 6.5, 6.1, 5.8, 5.4, 5.1, 4.9],
  106: [65.0, 64.1, 63.1, 62.1, 61.1, 60.2, 59.2, 58.2, 57.3, 56.3, 55.3, 54.4, 53.4, 52.5, 51.5, 50.5, 49.6, 48.6, 47.7, 46.7, 45.7, 44.8, 43.8, 42.9, 41.9, 41.0, 40.0, 39.0, 38.1, 37.1, 36.2, 35.3, 34.3, 33.4, 32.5, 31.6, 30.7, 29.8, 28.9, 28.0, 27.1, 26.3, 25.4, 24.6, 23.7, 22.9, 22.1, 21.3, 20.5, 19.6, 18.8, 18.0, 17.2, 16.5, 15.7, 14.9, 14.2, 13.4, 12.7, 12.0, 11.4, 10.7, 10.1, 9.5, 8.9, 8.4, 7.9, 7.4, 6.9, 6.5, 6.1, 5.8, 5.4, 5.1, 4.8, 4.6],
  107: [65.0, 64.1, 63.1, 62.1, 61.1, 60.2, 59.2, 58.2, 57.3, 56.3, 55.3, 54.4, 53.4, 52.5, 51.5, 50.5, 49.6, 48.6, 47.7, 46.7, 45.7, 44.8, 43.8, 42.9, 41.9, 41.0, 40.0, 39.0, 38.1, 37.1, 36.2, 35.3, 34.3, 33.4, 32.5, 31.6, 30.7, 29.8, 28.9, 28.0, 27.1, 26.3, 25.4, 24.6, 23.7, 22.9, 22.1, 21.3, 20.5, 19.6, 18.8, 18.0, 17.2, 16.5, 15.7, 14.9, 14.2, 13.4, 12.7, 12.0, 11.4, 10.7, 10.1, 9.5, 8.9, 8.4, 7.9, 7.4, 6.9, 6.5, 6.1, 5.8, 5.4, 5.1, 4.8, 4.6, 4.3],
  108: [65.0, 64.1, 63.1, 62.1, 61.1, 60.2, 59.2, 58.2, 57.3, 56.3, 55.3, 54.4, 53.4, 52.5, 51.5, 50.5, 49.6, 48.6, 47.7, 46.7, 45.7, 44.8, 43.8, 42.9, 41.9, 41.0, 40.0, 39.0, 38.1, 37.1, 36.2, 35.3, 34.3, 33.4, 32.5, 31.6, 30.7, 29.8, 28.9, 28.0, 27.1, 26.3, 25.4, 24.6, 23.7, 22.9, 22.1, 21.3, 20.5, 19.6, 18.8, 18.0, 17.2, 16.5, 15.7, 14.9, 14.2, 13.4, 12.7, 12.0, 11.4, 10.7, 10.1, 9.5, 8.9, 8.4, 7.8, 7.4, 6.9, 6.5, 6.1, 5.7, 5.4, 5.1, 4.8, 4.5, 4.3, 4.1],
  109: [65.0, 64.1, 63.1, 62.1, 61.1, 60.2, 59.2, 58.2, 57.3, 56.3, 55.3, 54.4, 53.4, 52.5, 51.5, 50.5, 49.6, 48.6, 47.7, 46.7, 45.7, 44.8, 43.8, 42.9, 41.9, 41.0, 40.0, 39.0, 38.1, 37.1, 36.2, 35.3, 34.3, 33.4, 32.5, 31.6, 30.7, 29.8, 28.9, 28.0, 27.1, 26.3, 25.4, 24.6, 23.7, 22.9, 22.1, 21.3, 20.4, 19.6, 18.8, 18.0, 17.2, 16.4, 15.7, 14.9, 14.2, 13.4, 12.7, 12.0, 11.3, 10.7, 10.1, 9.5, 8.9, 8.4, 7.8, 7.4, 6.9, 6.5, 6.1, 5.7, 5.4, 5.1, 4.8, 4.5, 4.3, 4.1, 3.9],
  110: [65.0, 64.1, 63.1, 62.1, 61.1, 60.2, 59.2, 58.2, 57.3, 56.3, 55.3, 54.4, 53.4, 52.5, 51.5, 50.5, 49.6, 48.6, 47.7, 46.7, 45.7, 44.8, 43.8, 42.9, 41.9, 41.0, 40.0, 39.0, 38.1, 37.1, 36.2, 35.3, 34.3, 33.4, 32.5, 31.6, 30.7, 29.8, 28.9, 28.0, 27.1, 26.3, 25.4, 24.6, 23.7, 22.9, 22.1, 21.3, 20.4, 19.6, 18.8, 18.0, 17.2, 16.4, 15.7, 14.9, 14.2, 13.4, 12.7, 12.0, 11.3, 10.7, 10.1, 9.5, 8.9, 8.3, 7.8, 7.4, 6.9, 6.5, 6.1, 5.7, 5.4, 5.1, 4.8, 4.5, 4.3, 4.1, 3.9, 3.7],
  111: [65.0, 64.1, 63.1, 62.1, 61.1, 60.2, 59.2, 58.2, 57.3, 56.3, 55.3, 54.4, 53.4, 52.5, 51.5, 50.5, 49.6, 48.6, 47.7, 46.7, 45.7, 44.8, 43.8, 42.9, 41.9, 41.0, 40.0, 39.0, 38.1, 37.1, 36.2, 35.3, 34.3, 33.4, 32.5, 31.6, 30.7, 29.8, 28.9, 28.0, 27.1, 26.3, 25.4, 24.6, 23.7, 22.9, 22.1, 21.3, 20.4, 19.6, 18.8, 18.0, 17.2, 16.4, 15.7, 14.9, 14.2, 13.4, 12.7, 12.0, 11.3, 10.7, 10.1, 9.5, 8.9, 8.3, 7.8, 7.3, 6.9, 6.5, 6.1, 5.7, 5.4, 5.1, 4.8, 4.5, 4.3, 4.1, 3.9, 3.7, 3.5],
  112: [65.0, 64.1, 63.1, 62.1, 61.1, 60.2, 59.2, 58.2, 57.3, 56.3, 55.3, 54.4, 53.4, 52.5, 51.5, 50.5, 49.6, 48.6, 47.7, 46.7, 45.7, 44.8, 43.8, 42.9, 41.9, 41.0, 40.0, 39.0, 38.1, 37.1, 36.2, 35.3, 34.3, 33.4, 32.5, 31.6, 30.7, 29.8, 28.9, 28.0, 27.1, 26.3, 25.4, 24.6, 23.7, 22.9, 22.1, 21.3, 20.4, 19.6, 18.8, 18.0, 17.2, 16.4, 15.7, 14.9, 14.2, 13.4, 12.7, 12.0, 11.3, 10.7, 10.1, 9.5, 8.9, 8.3, 7.8, 7.3, 6.9, 6.5, 6.1, 5.7, 5.4, 5.1, 4.8, 4.5, 4.3, 4.0, 3.8, 3.7, 3.5, 3.4],
  113: [65.0, 64.1, 63.1, 62.1, 61.1, 60.2, 59.2, 58.2, 57.3, 56.3, 55.3, 54.4, 53.4, 52.5, 51.5, 50.5, 49.6, 48.6, 47.7, 46.7, 45.7, 44.8, 43.8, 42.9, 41.9, 41.0, 40.0, 39.0, 38.1, 37.1, 36.2, 35.3, 34.3, 33.4, 32.5, 31.6, 30.7, 29.8, 28.9, 28.0, 27.1, 26.3, 25.4, 24.6, 23.7, 22.9, 22.1, 21.3, 20.4, 19.6, 18.8, 18.0, 17.2, 16.4, 15.7, 14.9, 14.2, 13.4, 12.7, 12.0, 11.3, 10.7, 10.0, 9.4, 8.9, 8.3, 7.8, 7.3, 6.9, 6.4, 6.1, 5.7, 5.3, 5.0, 4.7, 4.5, 4.2, 4.0, 3.8, 3.6, 3.5, 3.4, 3.2],
  114: [65.0, 64.1, 63.1, 62.1, 61.1, 60.2, 59.2, 58.2, 57.3, 56.3, 55.3, 54.4, 53.4, 52.5, 51.5, 50.5, 49.6, 48.6, 47.7, 46.7, 45.7, 44.8, 43.8, 42.9, 41.9, 41.0, 40.0, 39.0, 38.1, 37.1, 36.2, 35.3, 34.3, 33.4, 32.5, 31.6, 30.7, 29.8, 28.9, 28.0, 27.1, 26.3, 25.4, 24.6, 23.7, 22.9, 22.1, 21.3, 20.4, 19.6, 18.8, 18.0, 17.2, 16.4, 15.7, 14.9, 14.1, 13.4, 12.7, 12.0, 11.3, 10.7, 10.0, 9.4, 8.9, 8.3, 7.8, 7.3, 6.9, 6.4, 6.0, 5.7, 5.3, 5.0, 4.7, 4.4, 4.2, 4.0, 3.8, 3.6, 3.5, 3.3, 3.2, 3.1],
  115: [65.0, 64.1, 63.1, 62.1, 61.1, 60.2, 59.2, 58.2, 57.3, 56.3, 55.3, 54.4, 53.4, 52.5, 51.5, 50.5, 49.6, 48.6, 47.7, 46.7, 45.7, 44.8, 43.8, 42.9, 41.9, 41.0, 40.0, 39.0, 38.1, 37.1, 36.2, 35.3, 34.3, 33.4, 32.5, 31.6, 30.7, 29.8, 28.9, 28.0, 27.1, 26.3, 25.4, 24.6, 23.7, 22.9, 22.1, 21.3, 20.4, 19.6, 18.8, 18.0, 17.2, 16.4, 15.7, 14.9, 14.1, 13.4, 12.7, 12.0, 11.3, 10.7, 10.0, 9.4, 8.8, 8.3, 7.8, 7.3, 6.8, 6.4, 6.0, 5.6, 5.3, 5.0, 4.7, 4.4, 4.2, 4.0, 3.8, 3.6, 3.4, 3.3, 3.2, 3.1, 3.0],
  116: [65.0, 64.1, 63.1, 62.1, 61.1, 60.2, 59.2, 58.2, 57.3, 56.3, 55.3, 54.4, 53.4, 52.5, 51.5, 50.5, 49.6, 48.6, 47.7, 46.7, 45.7, 44.8, 43.8, 42.9, 41.9, 41.0, 40.0, 39.0, 38.1, 37.1, 36.2, 35.3, 34.3, 33.4, 32.5, 31.6, 30.7, 29.8, 28.9, 28.0, 27.1, 26.3, 25.4, 24.6, 23.7, 22.9, 22.1, 21.3, 20.4, 19.6, 18.8, 18.0, 17.2, 16.4, 15.6, 14.9, 14.1, 13.4, 12.7, 12.0, 11.3, 10.6, 10.0, 9.4, 8.8, 8.3, 7.7, 7.3, 6.8, 6.4, 6.0, 5.6, 5.2, 4.9, 4.6, 4.4, 4.1, 3.9, 3.7, 3.5, 3.3, 3.2, 3.1, 3.0, 2.9, 2.8],
  117: [65.0, 64.1, 63.1, 62.1, 61.1, 60.2, 59.2, 58.2, 57.3, 56.3, 55.3, 54.4, 53.4, 52.5, 51.5, 50.5, 49.6, 48.6, 47.7, 46.7, 45.7, 44.8, 43.8, 42.9, 41.9, 41.0, 40.0, 39.0, 38.1, 37.1, 36.2, 35.3, 34.3, 33.4, 32.5, 31.6, 30.7, 29.8, 28.9, 28.0, 27.1, 26.3, 25.4, 24.6, 23.7, 22.9, 22.1, 21.2, 20.4, 19.6, 18.8, 18.0, 17.2, 16.4, 15.6, 14.9, 14.1, 13.4, 12.7, 12.0, 11.3, 10.6, 10.0, 9.4, 8.8, 8.2, 7.7, 7.2, 6.8, 6.3, 5.9, 5.5, 5.2, 4.9, 4.6, 4.3, 4.0, 3.8, 3.6, 3.4, 3.3, 3.1, 3.0, 2.9, 2.8, 2.7, 2.7],
  118: [65.0, 64.1, 63.1, 62.1, 61.1, 60.2, 59.2, 58.2, 57.3, 56.3, 55.3, 54.4, 53.4, 52.5, 51.5, 50.5, 49.6, 48.6, 47.7, 46.7, 45.7, 44.8, 43.8, 42.9, 41.9, 41.0, 40.0, 39.0, 38.1, 37.1, 36.2, 35.3, 34.3, 33.4, 32.5, 31.6, 30.7, 29.8, 28.9, 28.0, 27.1, 26.3, 25.4, 24.5, 23.7, 22.9, 22.1, 21.2, 20.4, 19.6, 18.8, 18.0, 17.2, 16.4, 15.6, 14.9, 14.1, 13.4, 12.6, 11.9, 11.3, 10.6, 10.0, 9.3, 8.8, 8.2, 7.7, 7.2, 6.7, 6.3, 5.8, 5.5, 5.1, 4.8, 4.5, 4.2, 3.9, 3.7, 3.5, 3.3, 3.1, 3.0, 2.8, 2.7, 2.6, 2.6, 2.5, 2.5],
  119: [65.0, 64.1, 63.1, 62.1, 61.1, 60.2, 59.2, 58.2, 57.3, 56.3, 55.3, 54.4, 53.4, 52.5, 51.5, 50.5, 49.6, 48.6, 47.7, 46.7, 45.7, 44.8, 43.8, 42.9, 41.9, 41.0, 40.0, 39.0, 38.1, 37.1, 36.2, 35.3, 34.3, 33.4, 32.5, 31.6, 30.7, 29.8, 28.9, 28.0, 27.1, 26.2, 25.4, 24.5, 23.7, 22.9, 22.1, 21.2, 20.4, 19.6, 18.8, 18.0, 17.2, 16.4, 15.6, 14.8, 14.1, 13.4, 12.6, 11.9, 11.2, 10.6, 9.9, 9.3, 8.7, 8.2, 7.6, 7.1, 6.6, 6.2, 5.8, 5.4, 5.0, 4.7, 4.4, 4.1, 3.8, 3.6, 3.3, 3.1, 2.9, 2.8, 2.6, 2.5, 2.4, 2.4, 2.3, 2.3, 2.3],
  120: [65.0, 64.1, 63.1, 62.1, 61.1, 60.2, 59.2, 58.2, 57.3, 56.3, 55.3, 54.4, 53.4, 52.5, 51.5, 50.5, 49.6, 48.6, 47.7, 46.7, 45.7, 44.8, 43.8, 42.9, 41.9, 41.0, 40.0, 39.0, 38.1, 37.1, 36.2, 35.3, 34.3, 33.4, 32.5, 31.6, 30.6, 29.8, 28.9, 28.0, 27.1, 26.2, 25.4, 24.5, 23.7, 22.9, 22.0, 21.2, 20.4, 19.6, 18.8, 18.0, 17.2, 16.4, 15.6, 14.8, 14.1, 13.3, 12.6, 11.9, 11.2, 10.5, 9.9, 9.3, 8.7, 8.1, 7.6, 7.1, 6.6, 6.1, 5.7, 5.3, 4.9, 4.6, 4.3, 4.0, 3.7, 3.4, 3.2, 3.0, 2.8, 2.6, 2.5, 2.3, 2.2, 2.1, 2.1, 2.1, 2.0, 2.0],
};

/**
 * Format: JOINT_LIFE_TABLE[ownerAge][beneficiaryAge] = distribution period
 */
export const JOINT_LIFE_TABLE: Record<number, Record<number, number>> =
  Object.fromEntries(
    Object.entries(JOINT_LIFE_TABLE_ROWS).map(([ownerAge, periods]) => [
      Number(ownerAge),
      Object.fromEntries(
        periods.map((period, i) => [JOINT_LIFE_TABLE_MIN_SPOUSE_AGE + i, period])
      ),
    ])
  );

// ============================================================================
// TYPE DEFINITIONS
// ============================================================================

/**
 * Supported retirement account types
 */
export type RetirementAccountType =
  | 'traditional_ira'
  | 'sep_ira'
  | 'simple_ira'
  | '401k'
  | '403b'
  | '457b'
  | 'roth_401k'
  | 'inherited_ira'
  | 'inherited_roth_ira';

/**
 * Accounts that require RMDs
 */
export const RMD_REQUIRED_ACCOUNTS: RetirementAccountType[] = [
  'traditional_ira',
  'sep_ira',
  'simple_ira',
  '401k',
  '403b',
  '457b',
  'inherited_ira',
  'inherited_roth_ira',
];

/**
 * Accounts exempt from RMDs (Roth 401k now exempt starting 2024)
 */
export const RMD_EXEMPT_ACCOUNTS: RetirementAccountType[] = ['roth_401k'];

/**
 * Input parameters for RMD calculation
 */
export interface RMDInputs {
  /** Account holder's birth year (e.g., 1955) */
  birthYear: number;
  /** Account balance as of December 31 of the prior year */
  accountBalance: number;
  /** Spouse's birth year (optional - for sole beneficiary calculation) */
  spouseBirthYear?: number;
  /** Whether spouse is the sole beneficiary */
  spouseIsSoleBeneficiary?: boolean;
  /** Expected annual rate of return (decimal, e.g., 0.06 for 6%) */
  expectedReturnRate?: number;
  /** Number of years to project forward */
  projectionYears?: number;
  /** Type of retirement account */
  accountType?: RetirementAccountType;
  /** Current year for calculations (defaults to current year) */
  calculationYear?: number;
}

/**
 * Single year projection in RMD schedule
 */
export interface YearlyRMDProjection {
  /** Calendar year */
  year: number;
  /** Age at end of year */
  age: number;
  /** Account balance at start of year (Dec 31 prior year) */
  startBalance: number;
  /** Required minimum distribution for the year */
  rmd: number;
  /** Distribution period (life expectancy factor) used */
  distributionPeriod: number;
  /** RMD as percentage of starting balance */
  rmdPercentage: number;
  /** Account balance at end of year (after RMD, with growth) */
  endBalance: number;
  /** Investment growth for the year */
  growth: number;
  /** Whether this is the first RMD year */
  isFirstRMDYear: boolean;
  /** Deadline for this RMD */
  deadline: string;
}

/**
 * Result of RMD calculation
 */
export interface RMDResult {
  /** Current year's RMD amount */
  currentRMD: number;
  /** Distribution period (life expectancy factor) */
  distributionPeriod: number;
  /** Account holder's current age */
  currentAge: number;
  /** Age when RMDs begin */
  rmdStartAge: number;
  /** Year when RMDs begin */
  rmdStartYear: number;
  /** Whether RMDs are currently required */
  rmdRequired: boolean;
  /** Years until RMDs begin (0 if already required) */
  yearsUntilRMD: number;
  /** Whether using Joint Life table (spouse >10 years younger) */
  usingJointLifeTable: boolean;
  /** Yearly RMD projections */
  projections: YearlyRMDProjection[];
  /** Total projected RMDs over projection period */
  totalProjectedRMDs: number;
  /** Total projected growth over projection period */
  totalProjectedGrowth: number;
  /** Final projected balance */
  finalProjectedBalance: number;
  /** First RMD deadline */
  firstRMDDeadline: string;
  /** Penalty rate for missed RMDs */
  penaltyRate: number;
  /** Account type being calculated */
  accountType: RetirementAccountType;
  /** Whether this account type requires RMDs */
  accountRequiresRMD: boolean;
  /** RMD as percentage of account balance */
  rmdPercentage: number;
  /** Warnings or important notices */
  warnings: string[];
}

// ============================================================================
// HELPER FUNCTIONS
// ============================================================================

/**
 * Calculate age based on birth year and reference year
 */
export function calculateAge(birthYear: number, referenceYear: number): number {
  return referenceYear - birthYear;
}

/**
 * Determine RMD starting age based on birth year (SECURE Act 2.0)
 */
export function getRMDStartAge(birthYear: number): number {
  if (birthYear <= 1950) {
    return 72; // Pre-SECURE Act
  } else if (birthYear >= 1951 && birthYear <= 1959) {
    return 73; // SECURE Act 2.0 (2023+)
  } else {
    return 75; // SECURE Act 2.0 (2033+)
  }
}

/**
 * Get the first RMD year
 */
export function getFirstRMDYear(birthYear: number): number {
  const rmdStartAge = getRMDStartAge(birthYear);
  return birthYear + rmdStartAge;
}

/**
 * Check if spouse qualifies for Joint Life table (more than 10 years younger)
 */
export function qualifiesForJointLifeTable(
  ownerBirthYear: number,
  spouseBirthYear: number | undefined,
  spouseIsSoleBeneficiary: boolean | undefined
): boolean {
  if (!spouseBirthYear || !spouseIsSoleBeneficiary) {
    return false;
  }
  const ageDifference = spouseBirthYear - ownerBirthYear;
  return ageDifference > 10;
}

/**
 * Get distribution period from appropriate IRS table
 */
export function getDistributionPeriod(
  ownerAge: number,
  spouseAge?: number,
  useJointLifeTable?: boolean
): number {
  // If using Joint Life table and we have spouse age
  if (useJointLifeTable && spouseAge !== undefined) {
    const ownerAgeTable = JOINT_LIFE_TABLE[ownerAge];
    if (ownerAgeTable && ownerAgeTable[spouseAge]) {
      return ownerAgeTable[spouseAge];
    }
    // If exact combination not in table, interpolate or use Uniform
  }

  // Use Uniform Lifetime Table (default)
  const period = UNIFORM_LIFETIME_TABLE[ownerAge];
  if (period !== undefined) {
    return period;
  }

  // For ages beyond table, use minimum
  if (ownerAge > 120) {
    return 2.0;
  }

  // For ages before 72 (shouldn't need RMD yet)
  return UNIFORM_LIFETIME_TABLE[72] || 27.4;
}

/**
 * Calculate single year RMD
 */
export function calculateSingleYearRMD(
  accountBalance: number,
  distributionPeriod: number
): number {
  if (accountBalance <= 0 || distributionPeriod <= 0) {
    return 0;
  }
  return accountBalance / distributionPeriod;
}

/**
 * Format deadline string based on whether it's the first RMD year
 */
export function formatRMDDeadline(year: number, isFirstYear: boolean): string {
  if (isFirstYear) {
    return `April 1, ${year + 1}`;
  }
  return `December 31, ${year}`;
}

// ============================================================================
// MAIN CALCULATION FUNCTION
// ============================================================================

/**
 * Calculate Required Minimum Distribution (RMD) and projections
 *
 * @param inputs - RMD calculation inputs
 * @returns Complete RMD calculation results including projections
 *
 * @example
 * ```typescript
 * const result = calculateRMD({
 *   birthYear: 1955,
 *   accountBalance: 500000,
 *   expectedReturnRate: 0.06,
 *   projectionYears: 15
 * });
 *
 * console.log(result.currentRMD); // Current year's RMD
 * console.log(result.projections); // Year-by-year RMD schedule
 * ```
 */
export function calculateRMD(inputs: RMDInputs): RMDResult {
  const {
    birthYear,
    accountBalance,
    spouseBirthYear,
    spouseIsSoleBeneficiary = false,
    expectedReturnRate = 0.06,
    projectionYears = 20,
    accountType = 'traditional_ira',
    calculationYear = new Date().getFullYear(),
  } = inputs;

  const warnings: string[] = [];

  // Validate inputs
  if (birthYear < 1900 || birthYear > calculationYear) {
    warnings.push('Birth year appears invalid');
  }

  if (accountBalance < 0) {
    warnings.push('Account balance cannot be negative');
  }

  // Check if account requires RMDs
  const accountRequiresRMD = RMD_REQUIRED_ACCOUNTS.includes(accountType);
  if (!accountRequiresRMD) {
    warnings.push(
      `${accountType.replace('_', ' ').toUpperCase()} accounts are now exempt from RMDs during owner's lifetime (SECURE Act 2.0)`
    );
  }

  // Calculate ages and RMD timing
  const currentAge = calculateAge(birthYear, calculationYear);
  const rmdStartAge = getRMDStartAge(birthYear);
  const rmdStartYear = getFirstRMDYear(birthYear);
  const yearsUntilRMD = Math.max(0, rmdStartYear - calculationYear);
  const rmdRequired = calculationYear >= rmdStartYear;

  // Determine if using Joint Life table
  const usingJointLifeTable = qualifiesForJointLifeTable(
    birthYear,
    spouseBirthYear,
    spouseIsSoleBeneficiary
  );

  if (usingJointLifeTable) {
    warnings.push(
      'Using Joint Life and Last Survivor Table because spouse is sole beneficiary and more than 10 years younger'
    );
  }

  // Calculate spouse age for Joint Life table
  const spouseAge = spouseBirthYear
    ? calculateAge(spouseBirthYear, calculationYear)
    : undefined;

  // Calculate current year's RMD
  let currentRMD = 0;
  let distributionPeriod = 0;

  if (rmdRequired && accountRequiresRMD) {
    distributionPeriod = getDistributionPeriod(
      currentAge,
      spouseAge,
      usingJointLifeTable
    );
    currentRMD = calculateSingleYearRMD(accountBalance, distributionPeriod);
  } else {
    // Get what the distribution period would be at RMD start age
    distributionPeriod = getDistributionPeriod(
      rmdStartAge,
      spouseAge ? spouseAge + yearsUntilRMD : undefined,
      usingJointLifeTable
    );
  }

  // First RMD deadline
  const firstRMDDeadline = formatRMDDeadline(rmdStartYear, true);

  // Generate projections
  const projections: YearlyRMDProjection[] = [];
  let runningBalance = accountBalance;
  let totalRMDs = 0;
  let totalGrowth = 0;

  // Before RMDs begin, the account just grows. accountBalance is the prior
  // Dec 31 balance, so it compounds for each year from calculationYear up to
  // (but not including) rmdStartYear before the first RMD is computed.
  // (Accounts exempt from lifetime RMDs have no schedule, so no projection.)
  for (let year = calculationYear; accountRequiresRMD && year < rmdStartYear; year++) {
    const growth = runningBalance * expectedReturnRate;
    runningBalance += growth;
    totalGrowth += growth;
  }

  // Project RMD years from the current year or RMD start year, whichever is later
  const projectionStartYear = Math.max(calculationYear, rmdStartYear);

  // Accounts exempt from lifetime RMDs have no RMD schedule to project
  const rmdProjectionYears = accountRequiresRMD ? projectionYears : 0;

  for (let i = 0; i < rmdProjectionYears; i++) {
    const projectionYear = projectionStartYear + i;
    const projectionAge = calculateAge(birthYear, projectionYear);
    const projectionSpouseAge = spouseBirthYear
      ? calculateAge(spouseBirthYear, projectionYear)
      : undefined;

    const isFirstRMDYear = projectionYear === rmdStartYear;
    const yearDistributionPeriod = getDistributionPeriod(
      projectionAge,
      projectionSpouseAge,
      usingJointLifeTable
    );
    const yearRMD = calculateSingleYearRMD(runningBalance, yearDistributionPeriod);
    const rmdPercentage = runningBalance > 0 ? (yearRMD / runningBalance) * 100 : 0;

    // Calculate end of year balance: (start - RMD) * (1 + return)
    const afterRMDBalance = runningBalance - yearRMD;
    const growth = afterRMDBalance * expectedReturnRate;
    const endBalance = afterRMDBalance + growth;

    projections.push({
      year: projectionYear,
      age: projectionAge,
      startBalance: runningBalance,
      rmd: yearRMD,
      distributionPeriod: yearDistributionPeriod,
      rmdPercentage,
      endBalance: Math.max(0, endBalance),
      growth,
      isFirstRMDYear,
      deadline: formatRMDDeadline(projectionYear, isFirstRMDYear),
    });

    totalRMDs += yearRMD;
    totalGrowth += growth;
    runningBalance = Math.max(0, endBalance);

    // Stop if balance depleted
    if (runningBalance <= 0) {
      break;
    }
  }

  // Calculate RMD percentage
  const rmdPercentage =
    accountBalance > 0 && currentRMD > 0
      ? (currentRMD / accountBalance) * 100
      : 0;

  // Add warnings for special situations
  if (currentAge >= 73 && !rmdRequired) {
    warnings.push(
      'Please verify your RMD status with a tax professional'
    );
  }

  if (accountType === 'inherited_ira' || accountType === 'inherited_roth_ira') {
    warnings.push(
      'Inherited IRA rules differ. Most non-spouse beneficiaries must withdraw entire account within 10 years (SECURE Act).'
    );
  }

  return {
    currentRMD,
    distributionPeriod,
    currentAge,
    rmdStartAge,
    rmdStartYear,
    rmdRequired,
    yearsUntilRMD,
    usingJointLifeTable,
    projections,
    totalProjectedRMDs: totalRMDs,
    totalProjectedGrowth: totalGrowth,
    finalProjectedBalance: runningBalance,
    firstRMDDeadline,
    penaltyRate: 0.25, // 25% penalty (can be reduced to 10%)
    accountType,
    accountRequiresRMD,
    rmdPercentage,
    warnings,
  };
}

/**
 * Calculate RMDs for multiple accounts
 *
 * @param accounts - Array of account inputs
 * @returns Combined RMD calculation with per-account breakdown
 *
 * @example
 * ```typescript
 * const result = calculateMultipleAccountRMDs([
 *   { birthYear: 1955, accountBalance: 300000, accountType: 'traditional_ira' },
 *   { birthYear: 1955, accountBalance: 200000, accountType: '401k' }
 * ]);
 * ```
 */
export interface MultiAccountRMDResult {
  /** Total RMD across all accounts */
  totalRMD: number;
  /** Total balance across all accounts */
  totalBalance: number;
  /** Individual account results */
  accounts: Array<RMDResult & { accountLabel: string }>;
  /** Combined projections */
  combinedProjections: YearlyRMDProjection[];
  /** Warnings across all accounts */
  warnings: string[];
}

export function calculateMultipleAccountRMDs(
  accounts: Array<RMDInputs & { accountLabel?: string }>
): MultiAccountRMDResult {
  const results: Array<RMDResult & { accountLabel: string }> = [];
  let totalRMD = 0;
  let totalBalance = 0;
  const allWarnings: string[] = [];

  // Calculate each account
  accounts.forEach((account, index) => {
    const result = calculateRMD(account);
    const label =
      account.accountLabel ||
      `Account ${index + 1} (${account.accountType || 'traditional_ira'})`;

    results.push({
      ...result,
      accountLabel: label,
    });

    totalRMD += result.currentRMD;
    totalBalance += account.accountBalance;
    allWarnings.push(...result.warnings.map((w) => `${label}: ${w}`));
  });

  // Combine projections (simplified - sum all accounts)
  const maxProjectionLength = Math.max(
    ...results.map((r) => r.projections.length)
  );
  const combinedProjections: YearlyRMDProjection[] = [];

  for (let i = 0; i < maxProjectionLength; i++) {
    const yearProjections = results
      .map((r) => r.projections[i])
      .filter((p) => p !== undefined);

    if (yearProjections.length > 0) {
      combinedProjections.push({
        year: yearProjections[0].year,
        age: yearProjections[0].age,
        startBalance: yearProjections.reduce((sum, p) => sum + p.startBalance, 0),
        rmd: yearProjections.reduce((sum, p) => sum + p.rmd, 0),
        distributionPeriod: yearProjections[0].distributionPeriod,
        rmdPercentage:
          yearProjections.reduce((sum, p) => sum + p.rmd, 0) /
          yearProjections.reduce((sum, p) => sum + p.startBalance, 0) *
          100,
        endBalance: yearProjections.reduce((sum, p) => sum + p.endBalance, 0),
        growth: yearProjections.reduce((sum, p) => sum + p.growth, 0),
        isFirstRMDYear: yearProjections.some((p) => p.isFirstRMDYear),
        deadline: yearProjections[0].deadline,
      });
    }
  }

  // Add note about IRA aggregation
  const iraTypes: RetirementAccountType[] = [
    'traditional_ira',
    'sep_ira',
    'simple_ira',
  ];
  const hasMultipleIRAs =
    accounts.filter((a) => iraTypes.includes(a.accountType || 'traditional_ira'))
      .length > 1;

  if (hasMultipleIRAs) {
    allWarnings.push(
      'Note: RMDs for Traditional, SEP, and SIMPLE IRAs can be aggregated and taken from any one or combination of these accounts.'
    );
  }

  return {
    totalRMD,
    totalBalance,
    accounts: results,
    combinedProjections,
    warnings: allWarnings,
  };
}

/**
 * Estimate tax impact of RMD
 *
 * @param rmd - RMD amount
 * @param otherIncome - Other taxable income
 * @param filingStatus - Tax filing status
 * @returns Estimated tax impact
 */
export interface TaxImpactEstimate {
  /** Estimated federal tax on RMD */
  federalTax: number;
  /** Marginal tax bracket */
  marginalRate: number;
  /** Effective tax rate on RMD */
  effectiveRate: number;
  /** Note about state taxes */
  stateNote: string;
}

export function estimateRMDTaxImpact(
  rmd: number,
  otherIncome: number = 0,
  filingStatus: 'single' | 'married_joint' = 'single'
): TaxImpactEstimate {
  // 2026 federal tax brackets (Rev. Proc. 2025-32), applied to taxable income
  const brackets =
    filingStatus === 'single'
      ? [
          { min: 0, max: 12400, rate: 0.1 },
          { min: 12400, max: 50400, rate: 0.12 },
          { min: 50400, max: 105700, rate: 0.22 },
          { min: 105700, max: 201775, rate: 0.24 },
          { min: 201775, max: 256225, rate: 0.32 },
          { min: 256225, max: 640600, rate: 0.35 },
          { min: 640600, max: Infinity, rate: 0.37 },
        ]
      : [
          { min: 0, max: 24800, rate: 0.1 },
          { min: 24800, max: 100800, rate: 0.12 },
          { min: 100800, max: 211400, rate: 0.22 },
          { min: 211400, max: 403550, rate: 0.24 },
          { min: 403550, max: 512450, rate: 0.32 },
          { min: 512450, max: 768700, rate: 0.35 },
          { min: 768700, max: Infinity, rate: 0.37 },
        ];

  const totalIncome = otherIncome + rmd;
  let tax = 0;
  let marginalRate = 0.1;

  // Calculate tax on total income
  for (const bracket of brackets) {
    if (totalIncome > bracket.min) {
      const taxableInBracket = Math.min(
        totalIncome - bracket.min,
        bracket.max - bracket.min
      );
      tax += taxableInBracket * bracket.rate;
      marginalRate = bracket.rate;
    }
  }

  // Calculate tax without RMD
  let taxWithoutRMD = 0;
  for (const bracket of brackets) {
    if (otherIncome > bracket.min) {
      const taxableInBracket = Math.min(
        otherIncome - bracket.min,
        bracket.max - bracket.min
      );
      taxWithoutRMD += taxableInBracket * bracket.rate;
    }
  }

  const federalTax = tax - taxWithoutRMD;
  const effectiveRate = rmd > 0 ? federalTax / rmd : 0;

  return {
    federalTax,
    marginalRate,
    effectiveRate,
    stateNote:
      'State income taxes may also apply. Consult your tax advisor for a complete analysis.',
  };
}

/**
 * Calculate potential QCD (Qualified Charitable Distribution) benefits
 *
 * QCDs allow individuals 70½+ to donate up to $111,000 (2026) directly
 * from IRA to charity, satisfying RMD without counting as taxable income.
 */
export interface QCDAnalysis {
  /** Whether QCD is available (age 70.5+) */
  qcdAvailable: boolean;
  /** Whether this account type can make QCDs (true when no account type is given) */
  accountEligible: boolean;
  /** Maximum annual QCD amount (2026: $111,000) */
  maxQCDAmount: number;
  /** Amount of RMD that could be satisfied via QCD */
  rmdSatisfiedByQCD: number;
  /** Potential tax savings if full RMD done as QCD */
  potentialTaxSavings: number;
  /** Notes about QCD rules */
  notes: string[];
}

/**
 * Whether QCDs can be made from an account type. QCDs come only from IRAs:
 * not from employer plans or from SEP/SIMPLE IRAs that are still receiving
 * employer contributions (treated here as not eligible).
 */
export function isQCDEligibleAccount(accountType: RetirementAccountType): boolean {
  return accountType === 'traditional_ira' || accountType === 'inherited_ira';
}

export function analyzeQCDOpportunity(
  birthYear: number,
  rmd: number,
  marginalTaxRate: number = 0.22,
  calculationYear: number = new Date().getFullYear(),
  accountType?: RetirementAccountType
): QCDAnalysis {
  const age = calculateAge(birthYear, calculationYear);
  const ageInMonths = age * 12 + 6; // Approximate - assume mid-year birthday
  const qcdAvailable = ageInMonths >= 70.5 * 12;

  const maxQCDAmount = 111000; // 2026 limit (IRS Notice 2025-67)
  const accountEligible = accountType === undefined || isQCDEligibleAccount(accountType);
  const rmdSatisfiedByQCD = accountEligible ? Math.min(rmd, maxQCDAmount) : 0;
  const potentialTaxSavings = rmdSatisfiedByQCD * marginalTaxRate;

  const notes: string[] = [
    'QCD transfers must go directly from IRA to qualified charity.',
    'QCD does not apply to employer plans (401k, 403b) - only IRAs.',
    'QCD counts toward RMD but is not included in taxable income.',
    'QCD limit for 2026 is $111,000 per individual.',
  ];

  if (!qcdAvailable) {
    notes.unshift('You must be at least 70½ years old to make a QCD.');
  }

  return {
    qcdAvailable,
    accountEligible,
    maxQCDAmount,
    rmdSatisfiedByQCD,
    potentialTaxSavings,
    notes,
  };
}
