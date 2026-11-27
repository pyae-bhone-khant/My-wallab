export const INITIAL_ACCOUNTS = [
  {
    name: "Cash",
    type: "CASH",
    balanceField: "cashBalance",
  },
  {
    name: "KBZPay",
    type: "MOBILE_WALLET",
    balanceField: "kbzPayBalance",
  },
  {
    name: "AYA Pay",
    type: "MOBILE_WALLET",
    balanceField: "ayaPayBalance",
  },
] as const;

export const DEFAULT_CATEGORIES = [
  { name: "Salary", type: "INCOME" },
  { name: "Freelance", type: "INCOME" },
  { name: "Business", type: "INCOME" },
  { name: "Gift", type: "INCOME" },
  { name: "Other", type: "INCOME" },
  { name: "Food", type: "EXPENSE" },
  { name: "Transportation", type: "EXPENSE" },
  { name: "Shopping", type: "EXPENSE" },
  { name: "Bills", type: "EXPENSE" },
  { name: "Education", type: "EXPENSE" },
  { name: "Health", type: "EXPENSE" },
  { name: "Other", type: "EXPENSE" },
] as const;

export const APP_TIME_ZONE = "Asia/Yangon";
export const APP_CURRENCY = "MMK";
