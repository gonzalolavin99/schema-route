import { Client } from "pg";
import { compare, inspect } from "./engine.ts";
const [mode, source, target] = process.argv.slice(2);
const valid = (s: string) => /^[a-zA-Z_][a-zA-Z0-9_]*$/.test(s || "");
if (
  !["inspect", "diff", "apply"].includes(mode) ||
  !valid(source) ||
  (mode !== "inspect" && !valid(target))
)
  throw Error(
    "Usage: npm start -- inspect DB | diff CURRENT DESIRED | apply CURRENT DESIRED",
  );
const client = (database: string) =>
  new Client({ database, host: "127.0.0.1" });
const a = client(source),
  b = client(target);
try {
  await a.connect();
  if (mode === "inspect") console.table(await inspect(a));
  else {
    await b.connect();
    const report = await compare(a, b, mode === "apply");
    console.log(JSON.stringify(report, null, 2));
    if (report.blocked.length) process.exitCode = 2;
  }
} finally {
  await Promise.all([a.end(), b.end()]);
}
