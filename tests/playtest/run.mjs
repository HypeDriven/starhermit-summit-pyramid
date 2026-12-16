// Runs every out/playtest/scripts/<persona>.play through the native render check (software GPU), saving each
// `save NAME` frame as out/playtest/<persona>/NAME.png.   node tests/playtest/run.mjs [persona...]
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
const exe = process.env.STARHERMIT;
if (!exe) { console.error('set STARHERMIT'); process.exit(2); }
execFileSync('node', ['tools/gen-playtest.mjs'], { stdio: 'inherit' });
const only = process.argv.slice(2);
let failed = 0;
for (const f of readdirSync('out/playtest/scripts').filter((n) => n.endsWith('.play'))) {
  const persona = f.replace(/\.play$/, '');
  if (only.length && !only.includes(persona)) continue;
  const dir = join('out', 'playtest', persona);
  mkdirSync(dir, { recursive: true });
  try {
    execFileSync(exe, ['.', '--render-check', '--no-motion-blur', '--guest', '--script', join('out/playtest/scripts', f)], { env: { ...process.env, STARHERMIT_RENDER_CHECK_PNG: dir }, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
    console.log(`ok - ${persona}`);
  } catch (e) { failed++; console.log(`not ok - ${persona}\n${String(e.stderr || e.stdout || e.message).trim().slice(0, 800)}`); }
}
process.exit(failed ? 1 : 0);
