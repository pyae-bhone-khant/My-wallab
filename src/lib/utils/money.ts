type DecimalLike = {
  toNumber(): number;
};

function isDecimalLike(value: unknown): value is DecimalLike {
  return (
    typeof value === "object" &&
    value !== null &&
    "toNumber" in value &&
    typeof value.toNumber === "function"
  );
}

/**
 * Format a Decimal or number as Myanmar Kyat (no symbol, with commas).
 * Example: 1234567.89 → "1,234,568"
 */
export function formatMMK(
  amount: DecimalLike | number | string,
  decimals = 0,
): string {
  const num = isDecimalLike(amount)
    ? amount.toNumber()
    : typeof amount === "string"
      ? parseFloat(amount)
      : amount;

  if (Number.isNaN(num)) return "0";

  return num.toLocaleString("en-US", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

/**
 * Format with MMK suffix: "1,234,568 MMK"
 */
export function formatMMKWithUnit(
  amount: DecimalLike | number | string,
  decimals = 0,
): string {
  return `${formatMMK(amount, decimals)} MMK`;
}
