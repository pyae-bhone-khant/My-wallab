-- AlterTable
ALTER TABLE "money_accounts" ADD COLUMN     "isDefault" BOOLEAN NOT NULL DEFAULT false;

-- Account names are unique per user regardless of letter case or surrounding spaces.
CREATE UNIQUE INDEX "money_accounts_userId_name_ci_key"
  ON "money_accounts" ("userId", lower(btrim("name")));
