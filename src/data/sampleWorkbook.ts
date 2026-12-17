import { ColumnMapping, LoadedWorkbookMeta } from '../types/expense';

export const SAMPLE_COLUMN_MAPPING: ColumnMapping = {
  serialNo: 'Serial No.',
  note: 'Note',
  amountInr: 'Amount in INR',
  category: 'Category',
  account: 'Account',
  currency: 'Currency',
  date: 'Date',
  event: 'Event',
  excludeReport: 'Exclude Report',
};

export function buildSampleWorkbook(): LoadedWorkbookMeta {
  const rows: Record<string, unknown>[] = [];
  let serial = 1;

  const push = (
    date: string,
    category: string,
    amountInr: number,
    note: string,
    account = 'HDFC Savings',
    event = '',
    excludeReport: boolean | string = false,
    currency = 'INR'
  ) => {
    rows.push({
      'Serial No.': serial++,
      Note: note,
      'Amount in INR': amountInr,
      Category: category,
      Account: account,
      Currency: currency,
      Date: date,
      Event: event,
      'Exclude Report': excludeReport,
    });
  };

  // Multi-year dataset (2023 - 2026) demonstrating every requirement
  const years = [2023, 2024, 2025, 2026];
  const foodSamples = [
    ['Zomato order #4412', -485],
    ['ZOMATO*HYD Dinner', -620],
    ['Swiggy Lunch Bowl', -390],
    ['LeanCrust Pizza - Farmhouse', -540],
    ['BOX8 Desi Meals', -365],
    ['Mojo Pizza Double Cheese', -610],
    ['Starbucks Cold Brew', -415],
    ['Dominos Pizza Mania', -495],
    ['McDonalds McSpicy Combo', -340],
    ['Biryani Blues Family Pack', -790],
    ['Local Udupi Darshini', -180],
    ['Chai Point Evening Tea', -145],
  ] as const;

  const grocerySamples = [
    ['Blinkit Milk & Bread', -420],
    ['Zepto 10min Fresh Produce', -680],
    ['Swiggy Instamart Snacks & Oil', -950],
    ['BigBasket Monthly Staples', -2450],
    ['DMart Household & Pulses', -3120],
    ['Local Kirana Rice & Spices', -560],
  ] as const;

  years.forEach((year, yIdx) => {
    const scale = 1 + yIdx * 0.08;
    const maxMonth = 12;

    for (let m = 1; m <= maxMonth; m++) {
      const mm = String(m).padStart(2, '0');
      // Rent & Utilities
      push(`${year}-${mm}-01`, 'Rent', -Math.round(24000 * (1 + yIdx * 0.05)), 'Monthly Apartment Rent', 'HDFC Savings');
      push(`${year}-${mm}-05`, 'Utilities', -Math.round((1850 + (m % 4) * 280) * scale), 'BESCOM Electricity & Fiber', 'HDFC Regalia CC');

      // Food orders (with deliberate spike in Oct for 2x anomaly)
      const f1 = foodSamples[(m + yIdx) % foodSamples.length];
      const f2 = foodSamples[(m * 2 + yIdx + 3) % foodSamples.length];
      const f3 = foodSamples[(m + 5) % foodSamples.length];
      push(`${year}-${mm}-04`, 'Food ', Math.round(f1[1] * scale), f1[0], 'HDFC Regalia CC');
      push(`${year}-${mm}-11`, 'FOOD', Math.round(f2[1] * scale), f2[0], 'ICICI Amazon Pay');
      push(`${year}-${mm}-18`, 'food', Math.round(f3[1] * scale), f3[0], 'UPI Lite');

      // Put a Blinkit item inside raw Food category to show automatic brand->GROCERY placement
      if (m % 2 === 0) {
        push(`${year}-${mm}-14`, 'Food', -Math.round(520 * scale), 'Blinkit Quick Groceries & Eggs', 'UPI Lite');
      }

      // Grocery orders
      const g1 = grocerySamples[(m + yIdx) % grocerySamples.length];
      const g2 = grocerySamples[(m + 3) % grocerySamples.length];
      push(`${year}-${mm}-07`, 'Grocery', Math.round(g1[1] * scale), g1[0], 'HDFC Regalia CC');
      push(`${year}-${mm}-20`, 'Groceries ', Math.round(g2[1] * scale), g2[0], 'HDFC Savings');

      // Transport
      push(`${year}-${mm}-09`, 'Transport', -Math.round((1250 + (m % 3) * 320) * scale), 'Uber / Metro Commute', 'UPI Lite');

      // Cafe & Stationery normalization examples ('Caf', 'Stationary', 'Stationery')
      if (m % 3 === 0) {
        push(`${year}-${mm}-16`, 'Caf', -Math.round(460 * scale), 'Third Wave Coffee Roasters', 'HDFC Regalia CC');
        push(`${year}-${mm}-22`, m % 2 === 0 ? 'Stationary' : 'Stationery ', -Math.round(380 * scale), 'Notebooks & Pilot Pens', 'UPI Lite');
      }

      // Credit / Refund examples
      if (m === 4 || m === 9) {
        push(`${year}-${mm}-24`, 'FOOD', 240, 'Zomato Partial Order Refund', 'HDFC Regalia CC');
      }
      if (m === 6) {
        push(`${year}-${mm}-26`, 'Shopping', 1450, 'Amazon Return Refund', 'ICICI Amazon Pay');
      }

      // Credit Card Payments recorded under Expenses category (counted in expense totals)
      push(`${year}-${mm}-25`, 'Expenses', -18500, 'HDFC Credit Card Bill Payment', 'HDFC Savings');
      if (m % 4 === 0) {
        push(`${year}-${mm}-27`, 'Savings', -15000, 'Monthly Transfer to Savings', 'Transfer to Savings');
      }
      // Monthly Income categories
      push(`${year}-${mm}-01`, 'Salary', 92000, 'Monthly Salary Credit', 'HDFC Savings');
      if (m % 3 === 0) {
        push(`${year}-${mm}-28`, 'Interest Money', 1850, 'Quarterly Savings Interest', 'HDFC Savings');
        push(`${year}-${mm}-15`, 'Cashback', 420, 'Credit Card & UPI Cashback', 'ICICI Amazon Pay');
      }
    }

    // Exclude Report = TRUE examples
    push(`${year}-08-12`, 'Travel', -14200, 'Reimbursed Office Client Travel', 'HDFC Regalia CC', 'Work Travel', true);
    push(`${year}-11-03`, 'Health', -6800, 'Insurance Claimable Lab Tests', 'HDFC Savings', '', 'TRUE');

    push(`${year}-03-20`, 'Award', 15000, 'Annual Performance Bonus Award', 'HDFC Savings');
    push(`${year}-07-12`, 'Selling', 6500, 'Sold Old Monitor & Desk Accessories', 'HDFC Savings');
    push(`${year}-09-05`, 'Refund', 1900, 'Utility Security Deposit Refund', 'HDFC Savings');
    push(`${year}-11-14`, 'Gifts', 5100, 'Diwali Family Cash Gift Received', 'HDFC Savings');
    push(`${year}-12-02`, 'Other Income', 3200, 'Freelance Advisory Payout', 'HDFC Savings');

    // 2x Monthly Anomaly: October Shopping / Travel spike
    push(`${year}-10-15`, 'Shopping', -Math.round(18500 * scale), 'Diwali Electronics & Wardrobe', 'HDFC Regalia CC', 'Diwali Shopping');
    push(`${year}-10-21`, 'Shopping', -Math.round(9400 * scale), 'Festive Home Decor & Gifts', 'ICICI Amazon Pay', 'Diwali Shopping');
  });

  // Event-specific trips & celebrations (using DD/MM/YYYY and DD-MM-YYYY date formats)
  push('14/02/2025', 'Travel', -16400, 'IndiGo Flights BLR-UDR', 'HDFC Regalia CC', 'Udaipur Trip');
  push('16-02-2025', 'FOOD', -4850, 'Lake Pichola & Ambrai Dinner', 'HDFC Regalia CC', 'Udaipur Trip');
  push('17/02/2025', 'Transport', -3100, 'City Palace Cab & Boat Ride', 'UPI Lite', 'Udaipur Trip');
  push('19-02-2025', 'Travel', 2200, 'Udaipur Flight Cashback Credit (Excluded from Event Total)', 'HDFC Regalia CC', 'Udaipur Trip');

  push('08/05/2026', 'Gifts', -24000, 'Wedding Gold Coin & Shagun Gift', 'HDFC Savings', 'Jaipur Wedding');
  push('10-05-2026', 'Shopping', -15800, 'Sherwani & Wedding Attire', 'ICICI Amazon Pay', 'Jaipur Wedding');
  push('12/05/2026', 'Travel', -9200, 'Jaipur Hotel & Airport Transfers', 'HDFC Regalia CC', 'Jaipur Wedding');

  // 3 Upcoming entries (after 2026-12-17 snapshot)
  push('2026-12-20', 'Travel', -8400, 'Year-End Train & Cab Booking (Upcoming)', 'HDFC Regalia CC', 'New Year Break');
  push('2026-12-24', 'FOOD', -2200, 'Christmas Eve Group Dinner Pre-Booking (Upcoming)', 'HDFC Regalia CC', 'New Year Break');
  push('2026-12-28', 'Gifts', -3500, 'Secret Santa & Family Gifts (Upcoming)', 'ICICI Amazon Pay', 'New Year Break');

  // Flagged invalid date row for demonstration
  push('Invalid-Date-Row', 'Utilities', -999, 'Pending Broadband Mandate (Check Date)', 'HDFC Savings');

  return {
    fileName: 'Sample_MoneyLover-17Dec26.xlsx',
    sheetNames: ['MoneyLover-17Dec26'],
    activeSheet: 'MoneyLover-17Dec26',
    headers: Object.keys(rows[0]),
    columnMapping: SAMPLE_COLUMN_MAPPING,
    rawSheetRows: rows,
    isSample: true,
  };
}
