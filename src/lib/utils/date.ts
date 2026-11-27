import { APP_TIME_ZONE } from "@/lib/constants/finance";

const APP_UTC_OFFSET = "+06:30";

export type YearMonth = {
  year: number;
  month: number;
};

export function getYearMonthInAppTimeZone(date = new Date()): YearMonth {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: APP_TIME_ZONE,
    year: "numeric",
    month: "numeric",
  }).formatToParts(date);

  const year = Number(parts.find((part) => part.type === "year")?.value);
  const month = Number(parts.find((part) => part.type === "month")?.value);

  if (!Number.isInteger(year) || !Number.isInteger(month)) {
    throw new Error("Unable to determine the current financial period.");
  }

  return { year, month };
}

export function formatAppDate(date: Date): string {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: APP_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const year = parts.find((part) => part.type === "year")?.value;
  const month = parts.find((part) => part.type === "month")?.value;
  const day = parts.find((part) => part.type === "day")?.value;

  if (!year || !month || !day) {
    throw new Error("Unable to format the financial date.");
  }

  return `${year}-${month}-${day}`;
}

export function parseAppDate(value: string): Date {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    throw new Error("Date must use YYYY-MM-DD format.");
  }

  const date = new Date(`${value}T00:00:00${APP_UTC_OFFSET}`);

  if (Number.isNaN(date.getTime()) || formatAppDate(date) !== value) {
    throw new Error("Date is invalid.");
  }

  return date;
}

export function getExclusiveDateEnd(value: string): Date {
  const start = parseAppDate(value);
  return new Date(start.getTime() + 24 * 60 * 60 * 1000);
}
