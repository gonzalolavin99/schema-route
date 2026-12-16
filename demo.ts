import { startDB } from "./database.ts";
import { compare } from "./engine.ts";
import type { Client } from "pg";
export async function fixture(run: (a: Client, b: Client) => Promise<void>) {
  const db = await startDB(55431);
  const a = db.getPgClient("postgres", "127.0.0.1"),
    b = db.getPgClient("desired", "127.0.0.1");
  try {
    await a.connect();
    await a.query("create database desired");
    await b.connect();
    for (const c of [a, b])
      await c.query(
        "create table parcels(id integer primary key, label text); insert into parcels values(1,'North')",
      );
    await b.query(
      "alter table parcels add column zone text; create table destinations(city text, distance integer)",
    );
    await run(a, b);
  } finally {
    await Promise.all([a.end(), b.end()]);
    await db.stop();
  }
}
if (import.meta.main)
  await fixture(async (a, b) => {
    console.log("Preview", await compare(a, b));
    await compare(a, b, true);
    console.log("Remaining changes", await compare(a, b));
    console.table((await a.query("select * from parcels")).rows);
  });
