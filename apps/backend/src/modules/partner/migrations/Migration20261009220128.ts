import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261009220128 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`create table if not exists "stock_movement" ("id" text not null, "inventory_item_id" text not null, "stock_location_id" text not null, "kind" text check ("kind" in ('entry', 'adjustment', 'transfer_out', 'transfer_in', 'import', 'sale')) not null, "quantity_delta" integer not null, "quantity_after" integer not null, "reference" text null, "note" text null, "actor_id" text null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "stock_movement_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_stock_movement_deleted_at" ON "stock_movement" ("deleted_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_stock_movement_stock_location_id" ON "stock_movement" ("stock_location_id") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_stock_movement_inventory_item_id" ON "stock_movement" ("inventory_item_id") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_stock_movement_reference" ON "stock_movement" ("reference") WHERE deleted_at IS NULL;`);

    this.addSql(`create table if not exists "stock_threshold" ("id" text not null, "inventory_item_id" text not null, "stock_location_id" text null, "min_quantity" integer not null, "target_quantity" integer not null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "stock_threshold_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_stock_threshold_deleted_at" ON "stock_threshold" ("deleted_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_stock_threshold_inventory_item_id" ON "stock_threshold" ("inventory_item_id") WHERE deleted_at IS NULL;`);
  }

  override async down(): Promise<void> {
    this.addSql(`drop table if exists "stock_movement" cascade;`);

    this.addSql(`drop table if exists "stock_threshold" cascade;`);
  }

}
