import test from "node:test";
import assert from "node:assert/strict";
import { fixture } from "./demo.ts";
import { compare, inspect } from "./engine.ts";
test("atomic refusal, quoted names, data preservation and stable replay", () =>
  fixture(async (a, b) => {
    const before = await inspect(a);
    await b.query("create unique index by_label on parcels(label)");
    await assert.rejects(compare(a, b, true), /Unsupported/);
    assert.deepEqual(await inspect(a), before);
    await b.query(
      'drop index by_label; alter table parcels add column "ship""to" text',
    );
    assert.equal((await compare(a, b)).sql.length, 5);
    await compare(a, b, true);
    assert.deepEqual(await compare(a, b, true), { blocked: [], sql: [] });
    assert.deepEqual((await a.query("select id,label from parcels")).rows, [
      { id: 1, label: "North" },
    ]);
    await b.query("alter table parcels drop column zone");
    await assert.rejects(compare(a, b, true), /Removal/);
  }));
