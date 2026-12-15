import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

/**
 * Categories used to be shared by all stores, with one name per language. This gives
 * every store its own copy of the categories it shows, named in the store's language.
 * Runs in one transaction, so a failure leaves the database as it was.
 */
export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
  DROP INDEX "categories_key_idx";
  DROP INDEX "main_categories_key_idx";
  ALTER TABLE "categories" ALTER COLUMN "key" DROP NOT NULL;
  ALTER TABLE "main_categories" ALTER COLUMN "key" DROP NOT NULL;
  ALTER TABLE "categories" ADD COLUMN "name" varchar;
  ALTER TABLE "categories" ADD COLUMN "name_en" varchar;
  ALTER TABLE "categories" ADD COLUMN "old_id" integer;
  ALTER TABLE "main_categories" ADD COLUMN "name" varchar;
  ALTER TABLE "main_categories" ADD COLUMN "name_en" varchar;
  ALTER TABLE "main_categories" ADD COLUMN "store_id" integer;
  ALTER TABLE "main_categories" ADD COLUMN "old_id" integer;

  -- Main categories that have collections in the store
  INSERT INTO "main_categories" ("name", "name_en", "store_id", "order", "old_id")
  SELECT coalesce(nullif(l."name", ''), en."name"), en."name", s."id", m."order", m."id"
  FROM "stores" s
  CROSS JOIN "main_categories" m
  LEFT JOIN "main_categories_locales" l ON l."_parent_id" = m."id" AND l."_locale"::text = s."language"::text
  LEFT JOIN "main_categories_locales" en ON en."_parent_id" = m."id" AND en."_locale" = 'en'
  WHERE EXISTS (
    SELECT 1 FROM "shopify_collections" x JOIN "categories" c ON c."id" = x."category_id"
    WHERE x."store_id" = s."id" AND c."main_category_id" = m."id"
  )
  ORDER BY s."order", m."order";

  -- Their categories: those with collections in the store, plus the "All …" entries
  INSERT INTO "categories" ("name", "name_en", "main_category_id", "is_all", "in_menu", "menu_handle", "order", "old_id")
  SELECT coalesce(nullif(l."name", ''), en."name"), en."name", m."id", c."is_all", c."in_menu", c."menu_handle", c."order", c."id"
  FROM "main_categories" m
  JOIN "stores" s ON s."id" = m."store_id"
  JOIN "categories" c ON c."main_category_id" = m."old_id"
  LEFT JOIN "categories_locales" l ON l."_parent_id" = c."id" AND l."_locale"::text = s."language"::text
  LEFT JOIN "categories_locales" en ON en."_parent_id" = c."id" AND en."_locale" = 'en'
  WHERE c."is_all" OR EXISTS (
    SELECT 1 FROM "shopify_collections" x
    WHERE x."store_id" = s."id" AND x."category_id" = c."id"
  )
  ORDER BY m."id", c."order";

  UPDATE "shopify_collections" x
  SET "category_id" = c."id"
  FROM "categories" c
  JOIN "main_categories" m ON m."id" = c."main_category_id"
  WHERE c."old_id" = x."category_id" AND m."store_id" = x."store_id";

  DO $$ BEGIN
    IF EXISTS (
      SELECT 1 FROM "shopify_collections" x JOIN "categories" c ON c."id" = x."category_id"
      WHERE c."old_id" IS NULL
    ) THEN RAISE EXCEPTION 'Some collections were not moved to a category of their store';
    END IF;
  END $$;

  -- Remove the shared originals
  DELETE FROM "categories" WHERE "old_id" IS NULL;
  DELETE FROM "main_categories" WHERE "old_id" IS NULL;
  DROP TABLE "categories_locales" CASCADE;
  DROP TABLE "main_categories_locales" CASCADE;
  DROP TYPE "public"."_locales";
  ALTER TABLE "categories" DROP COLUMN "key", DROP COLUMN "old_id";
  ALTER TABLE "main_categories" DROP COLUMN "key", DROP COLUMN "old_id";
  ALTER TABLE "categories" ALTER COLUMN "name" SET NOT NULL;
  ALTER TABLE "main_categories" ALTER COLUMN "name" SET NOT NULL;
  ALTER TABLE "main_categories" ALTER COLUMN "store_id" SET NOT NULL;
  ALTER TABLE "main_categories" ADD CONSTRAINT "main_categories_store_id_stores_id_fk" FOREIGN KEY ("store_id") REFERENCES "public"."stores"("id") ON DELETE set null ON UPDATE no action;
  CREATE INDEX "main_categories_store_idx" ON "main_categories" USING btree ("store_id");`)
}

export async function down({}: MigrateDownArgs): Promise<void> {
  throw new Error(
    'This migration cannot be undone: each store now has its own categories. Restore a database backup instead.',
  )
}
