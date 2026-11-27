-- Category names are unique per user and type regardless of case or spaces.
CREATE UNIQUE INDEX "categories_userId_type_name_ci_key"
  ON "categories" ("userId", "type", lower(btrim("name")));
