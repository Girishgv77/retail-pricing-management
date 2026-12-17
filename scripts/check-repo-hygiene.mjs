import { execFileSync } from 'node:child_process';

const tracked = execFileSync('git', ['ls-files', '-z'], { encoding: 'utf8' })
  .split('\0').filter(Boolean);
const forbidden = tracked.filter(file => {
  const normalized = file.replaceAll('\\', '/');
  const name = normalized.split('/').at(-1) ?? '';
  if (name === '.env.example') return false;
  return name === '.env' || name.startsWith('.env.') ||
    normalized.split('/').includes('node_modules') ||
    normalized.split('/').includes('dist') ||
    /\.(pem|key|p12|pfx|sqlite|sqlite3|db)$/i.test(name);
});

if (forbidden.length) {
  console.error('Repository hygiene check failed. Remove these files from Git:');
  for (const file of forbidden) console.error(` - ${file}`);
  process.exit(1);
}
console.log(`Repository hygiene check passed (${tracked.length} tracked files checked).`);
