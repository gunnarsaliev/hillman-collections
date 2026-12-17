import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_shopify_collections_status" AS ENUM('active', 'inactive');
  ALTER TABLE "shopify_collections" ADD COLUMN "status" "enum_shopify_collections_status";`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "shopify_collections" DROP COLUMN "status";
  DROP TYPE "public"."enum_shopify_collections_status";`)
}
