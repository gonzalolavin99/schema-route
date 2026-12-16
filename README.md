# SchemaRoute

Inspect PostgreSQL schemas and apply verified additive changes.

## Quick start

Use Node.js 24.20 or later in the 24.x series and npm. Install with `npm ci` including optional dependencies and package install scripts. Once installed, the demo runs locally.

Run `npm run demo` to compare two disposable PostgreSQL 16 databases on port 55431. The demo adds destinations and a parcel zone, preserves a sample row and prints an empty second diff. Tests use the same port. Run them separately as a regular OS user.

## Using local databases

Set PGUSER, PGPASSWORD and PGPORT in the environment for your local PostgreSQL server. Use simple database names. The host is fixed to 127.0.0.1. Use disposable development copies only.

```sh
npm start -- inspect sandbox
npm start -- diff sandbox reference
npm start -- apply sandbox reference
```

The first database receives changes. Inspect reads ordinary public tables, columns, constraints and indexes from PostgreSQL catalogs. Diff returns exit code 2 for blocked changes. Apply rejects the whole plan if any recognized change is unsupported, then verifies the catalog inside the transaction before committing.

Only empty tables and nullable columns of selected built-in types without defaults can be added. See engine.ts for the allowlist. Keys, indexes, removals and type changes require manual review. The comparison ignores column order, privileges, collations, partitions, views, triggers, sequences and other objects outside this model. Do not use for production migrations.

## Verification

Run `npm run check` for strict TypeScript checks and `npm test` for the test suite. See [Roadmap](ROADMAP.md) for future work. MIT licensed.
