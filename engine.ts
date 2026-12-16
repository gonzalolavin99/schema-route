import type { Client } from "pg";
type Entry = {
  kind: string;
  tablename: string;
  name: string;
  definition: string;
};
export async function inspect(db: Client) {
  const { rows } = await db.query<Entry>(`
with tables as (select oid,relname::text as t from pg_class where relnamespace='public'::regnamespace and relkind='r')
select 'table' kind,t tablename,'' as name,'' as definition from tables
union all select 'column',t,attname,format_type(atttypid,atttypmod) ||
case when attnotnull then ' NOT NULL' else '' end ||
case when attidentity<>'' then ' IDENTITY '||attidentity::text else '' end ||
coalesce(' DEFAULT '||pg_get_expr(adbin,adrelid),'')
from tables join pg_attribute on attrelid=tables.oid left join pg_attrdef on adrelid=attrelid and adnum=attnum
where attnum>0 and not attisdropped
union all select 'constraint',t,conname,pg_get_constraintdef(c.oid) from tables join pg_constraint c on conrelid=tables.oid
union all select 'index',tablename,indexname,indexdef from pg_indexes where schemaname='public'
order by 2,1,3`);
  return rows;
}
const quote = (s: string) => '"' + s.replaceAll('"', '""') + '"';
const key = (e: Entry) => JSON.stringify([e.tablename, e.kind, e.name]);
export function plan(current: Entry[], desired: Entry[]) {
  const source = new Map(current.map((e) => [key(e), e]));
  const target = new Map(desired.map((e) => [key(e), e]));
  const blocked: string[] = [],
    sql: string[] = [];
  for (const [id, e] of source) {
    const next = target.get(id);
    if (!next) blocked.push("Removal " + id);
    else if (next.definition !== e.definition)
      blocked.push(
        "Change " + id + " from " + e.definition + " to " + next.definition,
      );
  }
  for (const [id, e] of target) {
    if (source.has(id)) continue;
    const table = "public." + quote(e.tablename);
    if (e.kind === "table") sql.unshift("CREATE TABLE " + table + " ();");
    else if (
      e.kind === "column" &&
      /^(integer|bigint|smallint|boolean|text|date|uuid|jsonb|timestamp with(out)? time zone|numeric(\(\d+,\d+\))?|character varying\(\d+\))$/.test(
        e.definition,
      )
    )
      sql.push(
        "ALTER TABLE " +
          table +
          " ADD COLUMN " +
          quote(e.name) +
          " " +
          e.definition +
          ";",
      );
    else blocked.push("Unsupported addition " + id + " " + e.definition);
  }
  return { sql, blocked };
}
export async function compare(current: Client, desired: Client, apply = false) {
  const goal = await inspect(desired);
  await current.query("BEGIN");
  try {
    await current.query("SET LOCAL lock_timeout='3s'");
    const report = plan(await inspect(current), goal);
    if (apply) {
      if (report.blocked.length) throw Error(report.blocked.join("\n"));
      for (const statement of report.sql) await current.query(statement);
      const after = plan(await inspect(current), goal);
      if (after.blocked.length || after.sql.length)
        throw Error("Postcondition failed");
    }
    await current.query("COMMIT");
    return report;
  } catch (error) {
    await current.query("ROLLBACK");
    throw error;
  }
}
