import * as migration_20261215_111041_initial from './20261215_111041_initial';
import * as migration_20261215_111830_mcp from './20261215_111830_mcp';
import * as migration_20261215_122152_categories_per_store from './20261215_122152_categories_per_store';
import * as migration_20261216_171711_breadcrumbs from './20261216_171711_breadcrumbs';
import * as migration_20261216_173028_collection_status from './20261216_173028_collection_status';
import * as migration_20261216_174956_collection_breadcrumbs from './20261216_174956_collection_breadcrumbs';
import * as migration_20261219_064848_products from './20261219_064848_products';
import * as migration_20261221_085446_products_category from './20261221_085446_products_category';
import * as migration_20261223_142926_products_categories from './20261223_142926_products_categories';

export const migrations = [
  {
    up: migration_20261215_111041_initial.up,
    down: migration_20261215_111041_initial.down,
    name: '20261215_111041_initial',
  },
  {
    up: migration_20261215_111830_mcp.up,
    down: migration_20261215_111830_mcp.down,
    name: '20261215_111830_mcp',
  },
  {
    up: migration_20261215_122152_categories_per_store.up,
    down: migration_20261215_122152_categories_per_store.down,
    name: '20261215_122152_categories_per_store',
  },
  {
    up: migration_20261216_171711_breadcrumbs.up,
    down: migration_20261216_171711_breadcrumbs.down,
    name: '20261216_171711_breadcrumbs',
  },
  {
    up: migration_20261216_173028_collection_status.up,
    down: migration_20261216_173028_collection_status.down,
    name: '20261216_173028_collection_status',
  },
  {
    up: migration_20261216_174956_collection_breadcrumbs.up,
    down: migration_20261216_174956_collection_breadcrumbs.down,
    name: '20261216_174956_collection_breadcrumbs',
  },
  {
    up: migration_20261219_064848_products.up,
    down: migration_20261219_064848_products.down,
    name: '20261219_064848_products',
  },
  {
    up: migration_20261221_085446_products_category.up,
    down: migration_20261221_085446_products_category.down,
    name: '20261221_085446_products_category',
  },
  {
    up: migration_20261223_142926_products_categories.up,
    down: migration_20261223_142926_products_categories.down,
    name: '20261223_142926_products_categories'
  },
];
