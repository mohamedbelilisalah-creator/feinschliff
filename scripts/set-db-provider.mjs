// Prisma does not allow env() in the datasource provider, so this script
// rewrites the provider line in prisma/schema.prisma.
// Usage: node scripts/set-db-provider.mjs sqlite|postgresql
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const provider = process.argv[2];
if (!["sqlite", "postgresql"].includes(provider)) {
  console.error("Usage: node scripts/set-db-provider.mjs sqlite|postgresql");
  process.exit(1);
}

const schemaPath = join(dirname(fileURLToPath(import.meta.url)), "..", "prisma", "schema.prisma");
const schema = readFileSync(schemaPath, "utf8");
const updated = schema.replace(/provider\s*=\s*"(sqlite|postgresql)"/, `provider = "${provider}"`);
writeFileSync(schemaPath, updated);
console.log(`prisma/schema.prisma datasource provider set to "${provider}". Update DATABASE_URL and run: npm run db:push`);
