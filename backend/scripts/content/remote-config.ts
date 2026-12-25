import type { Unstable_Config } from 'wrangler';

/** The ids in the repository are made of zeros until the owner creates the real resources. */
function assertRealId(id: string | undefined, name: string): string {
  if (!id || /^[0-]+$/.test(id))
    throw new Error(`Set the id of ${name} in wrangler.jsonc first. Nothing was changed.`);
  return id;
}

/** Bindings are local unless the configuration marks them, so this is a marked copy. */
export function remoteConfig(
  config: Pick<
    Unstable_Config,
    'name' | 'account_id' | 'compatibility_date' | 'd1_databases' | 'kv_namespaces'
  >,
) {
  return {
    name: config.name,
    account_id: config.account_id,
    compatibility_date: config.compatibility_date,
    d1_databases: config.d1_databases.map(({ binding, database_name, database_id }) => ({
      binding,
      database_name,
      database_id: assertRealId(database_id, binding),
      remote: true,
    })),
    kv_namespaces: config.kv_namespaces.map(({ binding, id }) => ({
      binding,
      id: assertRealId(id, binding),
      remote: true,
    })),
  };
}
