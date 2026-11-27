import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

// Existing process variables win; .env.local overrides defaults in .env.
for (const name of ['.env.local', '.env']) {
  const path = fileURLToPath(new URL(`../${name}`, import.meta.url));
  if (existsSync(path)) process.loadEnvFile(path);
}
