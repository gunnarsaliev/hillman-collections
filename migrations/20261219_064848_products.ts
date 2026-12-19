import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TABLE "products" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"title" varchar NOT NULL,
  	"handle" varchar NOT NULL,
  	"shopify_id" varchar NOT NULL,
  	"product_type" varchar,
  	"store_id" integer NOT NULL,
  	"breadcrumb_id" integer,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  ALTER TABLE "payload_mcp_api_keys" ADD COLUMN "products_find" boolean DEFAULT false;
  ALTER TABLE "payload_mcp_api_keys" ADD COLUMN "products_create" boolean DEFAULT false;
  ALTER TABLE "payload_mcp_api_keys" ADD COLUMN "products_update" boolean DEFAULT false;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "products_id" integer;
  ALTER TABLE "products" ADD CONSTRAINT "products_store_id_stores_id_fk" FOREIGN KEY ("store_id") REFERENCES "public"."stores"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "products" ADD CONSTRAINT "products_breadcrumb_id_breadcrumbs_id_fk" FOREIGN KEY ("breadcrumb_id") REFERENCES "public"."breadcrumbs"("id") ON DELETE set null ON UPDATE no action;
  CREATE UNIQUE INDEX "products_shopify_id_idx" ON "products" USING btree ("shopify_id");
  CREATE INDEX "products_store_idx" ON "products" USING btree ("store_id");
  CREATE INDEX "products_breadcrumb_idx" ON "products" USING btree ("breadcrumb_id");
  CREATE INDEX "products_updated_at_idx" ON "products" USING btree ("updated_at");
  CREATE INDEX "products_created_at_idx" ON "products" USING btree ("created_at");
  CREATE UNIQUE INDEX "store_handle_1_idx" ON "products" USING btree ("store_id","handle");
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_products_fk" FOREIGN KEY ("products_id") REFERENCES "public"."products"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "payload_locked_documents_rels_products_id_idx" ON "payload_locked_documents_rels" USING btree ("products_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "products" DISABLE ROW LEVEL SECURITY;
  DROP TABLE "products" CASCADE;
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_products_fk";
  
  DROP INDEX "payload_locked_documents_rels_products_id_idx";
  ALTER TABLE "payload_mcp_api_keys" DROP COLUMN "products_find";
  ALTER TABLE "payload_mcp_api_keys" DROP COLUMN "products_create";
  ALTER TABLE "payload_mcp_api_keys" DROP COLUMN "products_update";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "products_id";`)
}
