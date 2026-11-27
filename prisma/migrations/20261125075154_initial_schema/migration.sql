-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateEnum
CREATE TYPE "MoneyAccountType" AS ENUM ('CASH', 'MOBILE_WALLET', 'BANK_ACCOUNT', 'OTHER');

-- CreateEnum
CREATE TYPE "TransactionType" AS ENUM ('INCOME', 'EXPENSE');

-- CreateEnum
CREATE TYPE "MonthlyPeriodStatus" AS ENUM ('OPEN', 'PENDING_REVIEW', 'CONFIRMED');

-- CreateTable
CREATE TABLE "users" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "emailVerified" BOOLEAN NOT NULL DEFAULT false,
    "image" TEXT,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sessions" (
    "id" TEXT NOT NULL,
    "expiresAt" TIMESTAMPTZ(3) NOT NULL,
    "token" TEXT NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,
    "ipAddress" TEXT,
    "userAgent" TEXT,
    "userId" TEXT NOT NULL,

    CONSTRAINT "sessions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "auth_accounts" (
    "id" TEXT NOT NULL,
    "accountId" TEXT NOT NULL,
    "providerId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "accessToken" TEXT,
    "refreshToken" TEXT,
    "idToken" TEXT,
    "accessTokenExpiresAt" TIMESTAMPTZ(3),
    "refreshTokenExpiresAt" TIMESTAMPTZ(3),
    "scope" TEXT,
    "password" TEXT,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "auth_accounts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "verifications" (
    "id" TEXT NOT NULL,
    "identifier" TEXT NOT NULL,
    "value" TEXT NOT NULL,
    "expiresAt" TIMESTAMPTZ(3) NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "verifications_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "money_accounts" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "type" "MoneyAccountType" NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "money_accounts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "categories" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "type" "TransactionType" NOT NULL,
    "isDefault" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "categories_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "transactions" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "accountId" TEXT NOT NULL,
    "categoryId" TEXT NOT NULL,
    "periodId" TEXT NOT NULL,
    "type" "TransactionType" NOT NULL,
    "amount" DECIMAL(20,2) NOT NULL,
    "reason" TEXT NOT NULL,
    "date" TIMESTAMPTZ(3) NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "transactions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "transfers" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "fromAccountId" TEXT NOT NULL,
    "toAccountId" TEXT NOT NULL,
    "periodId" TEXT NOT NULL,
    "amount" DECIMAL(20,2) NOT NULL,
    "note" TEXT,
    "date" TIMESTAMPTZ(3) NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "transfers_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "monthly_periods" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "year" INTEGER NOT NULL,
    "month" INTEGER NOT NULL,
    "status" "MonthlyPeriodStatus" NOT NULL DEFAULT 'OPEN',
    "confirmedAt" TIMESTAMPTZ(3),
    "reopenedAt" TIMESTAMPTZ(3),
    "reopenReason" TEXT,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "monthly_periods_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "monthly_account_balances" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "periodId" TEXT NOT NULL,
    "accountId" TEXT NOT NULL,
    "openingBalance" DECIMAL(20,2) NOT NULL,
    "calculatedClosingBalance" DECIMAL(20,2) NOT NULL,
    "confirmedClosingBalance" DECIMAL(20,2),
    "adjustmentDifference" DECIMAL(20,2),
    "needsReview" BOOLEAN NOT NULL DEFAULT false,
    "confirmedAt" TIMESTAMPTZ(3),
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "monthly_account_balances_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "users_email_key" ON "users"("email");

-- CreateIndex
CREATE UNIQUE INDEX "sessions_token_key" ON "sessions"("token");

-- CreateIndex
CREATE INDEX "sessions_userId_idx" ON "sessions"("userId");

-- CreateIndex
CREATE INDEX "sessions_expiresAt_idx" ON "sessions"("expiresAt");

-- CreateIndex
CREATE INDEX "auth_accounts_userId_idx" ON "auth_accounts"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "auth_accounts_providerId_accountId_key" ON "auth_accounts"("providerId", "accountId");

-- CreateIndex
CREATE INDEX "verifications_identifier_idx" ON "verifications"("identifier");

-- CreateIndex
CREATE INDEX "verifications_expiresAt_idx" ON "verifications"("expiresAt");

-- CreateIndex
CREATE INDEX "money_accounts_userId_isActive_idx" ON "money_accounts"("userId", "isActive");

-- CreateIndex
CREATE INDEX "money_accounts_userId_type_idx" ON "money_accounts"("userId", "type");

-- CreateIndex
CREATE UNIQUE INDEX "money_accounts_id_userId_key" ON "money_accounts"("id", "userId");

-- CreateIndex
CREATE UNIQUE INDEX "money_accounts_userId_name_key" ON "money_accounts"("userId", "name");

-- CreateIndex
CREATE INDEX "categories_userId_type_idx" ON "categories"("userId", "type");

-- CreateIndex
CREATE UNIQUE INDEX "categories_id_userId_type_key" ON "categories"("id", "userId", "type");

-- CreateIndex
CREATE UNIQUE INDEX "categories_userId_type_name_key" ON "categories"("userId", "type", "name");

-- CreateIndex
CREATE INDEX "transactions_userId_date_idx" ON "transactions"("userId", "date");

-- CreateIndex
CREATE INDEX "transactions_userId_type_date_idx" ON "transactions"("userId", "type", "date");

-- CreateIndex
CREATE INDEX "transactions_accountId_date_idx" ON "transactions"("accountId", "date");

-- CreateIndex
CREATE INDEX "transactions_categoryId_date_idx" ON "transactions"("categoryId", "date");

-- CreateIndex
CREATE INDEX "transactions_periodId_type_idx" ON "transactions"("periodId", "type");

-- CreateIndex
CREATE INDEX "transfers_userId_date_idx" ON "transfers"("userId", "date");

-- CreateIndex
CREATE INDEX "transfers_fromAccountId_date_idx" ON "transfers"("fromAccountId", "date");

-- CreateIndex
CREATE INDEX "transfers_toAccountId_date_idx" ON "transfers"("toAccountId", "date");

-- CreateIndex
CREATE INDEX "transfers_periodId_date_idx" ON "transfers"("periodId", "date");

-- CreateIndex
CREATE INDEX "monthly_periods_userId_status_idx" ON "monthly_periods"("userId", "status");

-- CreateIndex
CREATE INDEX "monthly_periods_userId_year_month_idx" ON "monthly_periods"("userId", "year", "month");

-- CreateIndex
CREATE UNIQUE INDEX "monthly_periods_id_userId_key" ON "monthly_periods"("id", "userId");

-- CreateIndex
CREATE UNIQUE INDEX "monthly_periods_userId_year_month_key" ON "monthly_periods"("userId", "year", "month");

-- CreateIndex
CREATE INDEX "monthly_account_balances_userId_periodId_idx" ON "monthly_account_balances"("userId", "periodId");

-- CreateIndex
CREATE INDEX "monthly_account_balances_accountId_periodId_idx" ON "monthly_account_balances"("accountId", "periodId");

-- CreateIndex
CREATE INDEX "monthly_account_balances_userId_needsReview_idx" ON "monthly_account_balances"("userId", "needsReview");

-- CreateIndex
CREATE UNIQUE INDEX "monthly_account_balances_periodId_accountId_key" ON "monthly_account_balances"("periodId", "accountId");

-- AddForeignKey
ALTER TABLE "sessions" ADD CONSTRAINT "sessions_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "auth_accounts" ADD CONSTRAINT "auth_accounts_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "money_accounts" ADD CONSTRAINT "money_accounts_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "categories" ADD CONSTRAINT "categories_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "transactions" ADD CONSTRAINT "transactions_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "transactions" ADD CONSTRAINT "transactions_accountId_userId_fkey" FOREIGN KEY ("accountId", "userId") REFERENCES "money_accounts"("id", "userId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "transactions" ADD CONSTRAINT "transactions_categoryId_userId_type_fkey" FOREIGN KEY ("categoryId", "userId", "type") REFERENCES "categories"("id", "userId", "type") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "transactions" ADD CONSTRAINT "transactions_periodId_userId_fkey" FOREIGN KEY ("periodId", "userId") REFERENCES "monthly_periods"("id", "userId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "transfers" ADD CONSTRAINT "transfers_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "transfers" ADD CONSTRAINT "transfers_fromAccountId_userId_fkey" FOREIGN KEY ("fromAccountId", "userId") REFERENCES "money_accounts"("id", "userId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "transfers" ADD CONSTRAINT "transfers_toAccountId_userId_fkey" FOREIGN KEY ("toAccountId", "userId") REFERENCES "money_accounts"("id", "userId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "transfers" ADD CONSTRAINT "transfers_periodId_userId_fkey" FOREIGN KEY ("periodId", "userId") REFERENCES "monthly_periods"("id", "userId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "monthly_periods" ADD CONSTRAINT "monthly_periods_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "monthly_account_balances" ADD CONSTRAINT "monthly_account_balances_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "monthly_account_balances" ADD CONSTRAINT "monthly_account_balances_periodId_userId_fkey" FOREIGN KEY ("periodId", "userId") REFERENCES "monthly_periods"("id", "userId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "monthly_account_balances" ADD CONSTRAINT "monthly_account_balances_accountId_userId_fkey" FOREIGN KEY ("accountId", "userId") REFERENCES "money_accounts"("id", "userId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Financial and lifecycle invariants that Prisma cannot express in its schema.
ALTER TABLE "money_accounts"
  ADD CONSTRAINT "money_accounts_name_not_blank" CHECK (length(btrim("name")) > 0);

ALTER TABLE "categories"
  ADD CONSTRAINT "categories_name_not_blank" CHECK (length(btrim("name")) > 0);

ALTER TABLE "transactions"
  ADD CONSTRAINT "transactions_amount_positive" CHECK ("amount" > 0),
  ADD CONSTRAINT "transactions_reason_not_blank" CHECK (length(btrim("reason")) > 0);

ALTER TABLE "transfers"
  ADD CONSTRAINT "transfers_amount_positive" CHECK ("amount" > 0),
  ADD CONSTRAINT "transfers_accounts_different" CHECK ("fromAccountId" <> "toAccountId");

ALTER TABLE "monthly_periods"
  ADD CONSTRAINT "monthly_periods_month_valid" CHECK ("month" BETWEEN 1 AND 12),
  ADD CONSTRAINT "monthly_periods_year_valid" CHECK ("year" BETWEEN 1900 AND 9999),
  ADD CONSTRAINT "monthly_periods_confirmation_valid" CHECK ("status" <> 'CONFIRMED' OR "confirmedAt" IS NOT NULL),
  ADD CONSTRAINT "monthly_periods_reopen_valid" CHECK (
    ("reopenedAt" IS NULL AND "reopenReason" IS NULL)
    OR ("reopenedAt" IS NOT NULL AND length(btrim("reopenReason")) > 0)
  );

ALTER TABLE "monthly_account_balances"
  ADD CONSTRAINT "monthly_account_balances_confirmation_valid" CHECK (
    (
      "confirmedClosingBalance" IS NULL
      AND "adjustmentDifference" IS NULL
      AND "confirmedAt" IS NULL
    )
    OR (
      "confirmedClosingBalance" IS NOT NULL
      AND "adjustmentDifference" IS NOT NULL
      AND "confirmedAt" IS NOT NULL
      AND "adjustmentDifference" = "confirmedClosingBalance" - "calculatedClosingBalance"
    )
  );
