import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "shopify_collections" ADD COLUMN "breadcrumb_id" integer;
  ALTER TABLE "shopify_collections" ADD COLUMN "under_home" boolean DEFAULT false;
  ALTER TABLE "breadcrumbs" ADD COLUMN "collection_pages_only" boolean DEFAULT false;
  ALTER TABLE "shopify_collections" ADD CONSTRAINT "shopify_collections_breadcrumb_id_breadcrumbs_id_fk" FOREIGN KEY ("breadcrumb_id") REFERENCES "public"."breadcrumbs"("id") ON DELETE set null ON UPDATE no action;
  CREATE INDEX "shopify_collections_breadcrumb_idx" ON "shopify_collections" USING btree ("breadcrumb_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "shopify_collections" DROP CONSTRAINT "shopify_collections_breadcrumb_id_breadcrumbs_id_fk";
  
  DROP INDEX "shopify_collections_breadcrumb_idx";
  ALTER TABLE "shopify_collections" DROP COLUMN "breadcrumb_id";
  ALTER TABLE "shopify_collections" DROP COLUMN "under_home";
  ALTER TABLE "breadcrumbs" DROP COLUMN "collection_pages_only";`)
}
