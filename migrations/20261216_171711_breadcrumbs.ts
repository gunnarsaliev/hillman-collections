import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TABLE "breadcrumbs" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"name" varchar NOT NULL,
  	"name_en" varchar,
  	"store_id" integer NOT NULL,
  	"parent_id" integer,
  	"collection_id" integer,
  	"order" numeric DEFAULT 0 NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  ALTER TABLE "payload_mcp_api_keys" ADD COLUMN "breadcrumbs_find" boolean DEFAULT false;
  ALTER TABLE "payload_mcp_api_keys" ADD COLUMN "breadcrumbs_create" boolean DEFAULT false;
  ALTER TABLE "payload_mcp_api_keys" ADD COLUMN "breadcrumbs_update" boolean DEFAULT false;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "breadcrumbs_id" integer;
  ALTER TABLE "breadcrumbs" ADD CONSTRAINT "breadcrumbs_store_id_stores_id_fk" FOREIGN KEY ("store_id") REFERENCES "public"."stores"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "breadcrumbs" ADD CONSTRAINT "breadcrumbs_parent_id_breadcrumbs_id_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."breadcrumbs"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "breadcrumbs" ADD CONSTRAINT "breadcrumbs_collection_id_shopify_collections_id_fk" FOREIGN KEY ("collection_id") REFERENCES "public"."shopify_collections"("id") ON DELETE set null ON UPDATE no action;
  CREATE INDEX "breadcrumbs_store_idx" ON "breadcrumbs" USING btree ("store_id");
  CREATE INDEX "breadcrumbs_parent_idx" ON "breadcrumbs" USING btree ("parent_id");
  CREATE UNIQUE INDEX "breadcrumbs_collection_idx" ON "breadcrumbs" USING btree ("collection_id");
  CREATE INDEX "breadcrumbs_updated_at_idx" ON "breadcrumbs" USING btree ("updated_at");
  CREATE INDEX "breadcrumbs_created_at_idx" ON "breadcrumbs" USING btree ("created_at");
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_breadcrumbs_fk" FOREIGN KEY ("breadcrumbs_id") REFERENCES "public"."breadcrumbs"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "payload_locked_documents_rels_breadcrumbs_id_idx" ON "payload_locked_documents_rels" USING btree ("breadcrumbs_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "breadcrumbs" DISABLE ROW LEVEL SECURITY;
  DROP TABLE "breadcrumbs" CASCADE;
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_breadcrumbs_fk";
  
  DROP INDEX "payload_locked_documents_rels_breadcrumbs_id_idx";
  ALTER TABLE "payload_mcp_api_keys" DROP COLUMN "breadcrumbs_find";
  ALTER TABLE "payload_mcp_api_keys" DROP COLUMN "breadcrumbs_create";
  ALTER TABLE "payload_mcp_api_keys" DROP COLUMN "breadcrumbs_update";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "breadcrumbs_id";`)
}
