import * as migration_20261215_111041_initial from './20261215_111041_initial';
import * as migration_20261215_111830_mcp from './20261215_111830_mcp';
import * as migration_20261215_122152_categories_per_store from './20261215_122152_categories_per_store';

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
    name: '20261215_122152_categories_per_store'
  },
];
