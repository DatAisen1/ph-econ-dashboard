// Shared commodity constants used by CommodityBreakdownChart, the
// personal-inflation calculator, and the commodity trend chart.
// Single source of truth so a category shows the same label and color
// everywhere it appears.

export const COMMODITY_LABELS: Record<string, string> = {
  "0 - ALL ITEMS": "All items",
  "01 - FOOD AND NON-ALCOHOLIC BEVERAGES": "Food",
  "02 - ALCOHOLIC BEVERAGES AND TOBACCO": "Alcohol & tobacco",
  "03 - CLOTHING AND FOOTWEAR": "Clothing",
  "04 - HOUSING, WATER, ELECTRICITY, GAS, AND OTHER FUELS": "Housing & utilities",
  "05 - FURNISHINGS, HOUSEHOLD EQUIPMENT AND ROUTINE HOUSEHOLD MAINTENANCE": "Household",
  "06 - HEALTH": "Health",
  "07 - TRANSPORT": "Transport",
  "08 - INFORMATION AND COMMUNICATION": "Information & communication",
  "09 - RECREATION, SPORT AND CULTURE": "Recreation & culture",
  "10 - EDUCATION SERVICES": "Education",
  "11 - RESTAURANTS AND ACCOMMODATION SERVICES": "Restaurants & accommodation",
  "12 - FINANCIAL SERVICES": "Financial services",
  "13 - PERSONAL CARE, AND MISCELLANEOUS GOODS AND SERVICES": "Personal care & misc.",
};

// The 13 top-level COICOP divisions (excludes "0 - ALL ITEMS" which is
// the aggregate, not a division). Used by the calculator and anywhere
// the per-division breakdown is needed.
export const DIVISION_KEYS = [
  "01 - FOOD AND NON-ALCOHOLIC BEVERAGES",
  "02 - ALCOHOLIC BEVERAGES AND TOBACCO",
  "03 - CLOTHING AND FOOTWEAR",
  "04 - HOUSING, WATER, ELECTRICITY, GAS, AND OTHER FUELS",
  "05 - FURNISHINGS, HOUSEHOLD EQUIPMENT AND ROUTINE HOUSEHOLD MAINTENANCE",
  "06 - HEALTH",
  "07 - TRANSPORT",
  "08 - INFORMATION AND COMMUNICATION",
  "09 - RECREATION, SPORT AND CULTURE",
  "10 - EDUCATION SERVICES",
  "11 - RESTAURANTS AND ACCOMMODATION SERVICES",
  "12 - FINANCIAL SERVICES",
  "13 - PERSONAL CARE, AND MISCELLANEOUS GOODS AND SERVICES",
] as const;

export type DivisionKey = (typeof DIVISION_KEYS)[number];

// Shortened labels for narrow charts (mobile Y-axis). The full labels
// stay in the table and tooltips; these only affect axis ticks where
// horizontal space is scarce.
export const COMMODITY_SHORT_LABELS: Record<DivisionKey, string> = {
  "01 - FOOD AND NON-ALCOHOLIC BEVERAGES": "Food",
  "02 - ALCOHOLIC BEVERAGES AND TOBACCO": "Alcohol & tob.",
  "03 - CLOTHING AND FOOTWEAR": "Clothing",
  "04 - HOUSING, WATER, ELECTRICITY, GAS, AND OTHER FUELS": "Housing",
  "05 - FURNISHINGS, HOUSEHOLD EQUIPMENT AND ROUTINE HOUSEHOLD MAINTENANCE": "Household",
  "06 - HEALTH": "Health",
  "07 - TRANSPORT": "Transport",
  "08 - INFORMATION AND COMMUNICATION": "Info & comms",
  "09 - RECREATION, SPORT AND CULTURE": "Recreation",
  "10 - EDUCATION SERVICES": "Education",
  "11 - RESTAURANTS AND ACCOMMODATION SERVICES": "Restaurants",
  "12 - FINANCIAL SERVICES": "Financial svcs",
  "13 - PERSONAL CARE, AND MISCELLANEOUS GOODS AND SERVICES": "Personal care",
};

// Fixed color per division so "Food" looks the same on every chart.
// Palette is designed to be distinguishable for 13 categories while
// staying in the institutional-but-warm tone of the site. Values are
// OKLCH-ish approximations written as hex for broad compatibility;
// they intentionally span hue families rather than being one gradient,
// since categories are nominal, not ordinal.
export const DIVISION_COLORS: Record<DivisionKey, string> = {
  "01 - FOOD AND NON-ALCOHOLIC BEVERAGES": "#C08A2E", // signal amber
  "02 - ALCOHOLIC BEVERAGES AND TOBACCO": "#8B4A6B", // muted plum
  "03 - CLOTHING AND FOOTWEAR": "#5B8FA8", // dusty blue
  "04 - HOUSING, WATER, ELECTRICITY, GAS, AND OTHER FUELS": "#1B3A5C", // institutional navy
  "05 - FURNISHINGS, HOUSEHOLD EQUIPMENT AND ROUTINE HOUSEHOLD MAINTENANCE": "#9C7B5A", // warm taupe
  "06 - HEALTH": "#B0432F", // alert red
  "07 - TRANSPORT": "#4A7A5C", // muted green
  "08 - INFORMATION AND COMMUNICATION": "#6B7280", // neutral gray
  "09 - RECREATION, SPORT AND CULTURE": "#7A9B4F", // olive
  "10 - EDUCATION SERVICES": "#B57B9E", // orchid
  "11 - RESTAURANTS AND ACCOMMODATION SERVICES": "#D9A441", // gold
  "12 - FINANCIAL SERVICES": "#3E6E8E", // steel blue
  "13 - PERSONAL CARE, AND MISCELLANEOUS GOODS AND SERVICES": "#8F6E4A", // brown
};
