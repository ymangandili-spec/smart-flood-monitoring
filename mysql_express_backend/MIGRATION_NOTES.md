# Migration notes

The `sql/` files are ready to import directly into MySQL.

The `migrations/` folder contains a matching Knex-style migration example if you later want versioned database migrations instead of manual SQL imports.

Recommended command flow once Knex is installed:

```bash
npx knex migrate:latest
```

Use either the raw SQL scripts or the migration tool in one environment, not both at the same time.

