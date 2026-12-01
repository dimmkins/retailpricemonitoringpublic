// Fills the DAX templates with demo defaults and writes them to .dax-test/ for
// `npx fabric-app-semantic-model-tools run-dax-query`. Not shipped in the app.
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const src = 'src/queries/shelf';
const out = '.dax-test';
const sk = process.argv[2] ?? '16372';
const defaults = {
  '@@WEEK@@': 'DATE(2026, 11, 23)',
  '@@RKEYS@@': '{"RIMI_LV", "BARBORA_LV"}',
  '@@CAT@@': '"Chocolate"',
  '@@MINE@@': '"LAIMA"',
  '@@SET@@': '{"LAIMA", "MILKA", "PERGALE", "KARL FAZER"}',
  '@@SK@@': sk,
  '@@CATCOND@@': 'ISBLANK(\'Insight\'[Category]) || \'Insight\'[Category] = "Chocolate"',
};
mkdirSync(out, { recursive: true });
for (const f of readdirSync(src).filter((x) => x.endsWith('.dax'))) {
  let q = readFileSync(join(src, f), 'utf8');
  for (const [k, v] of Object.entries(defaults)) q = q.split(k).join(v);
  writeFileSync(join(out, f), q);
}
console.log('written', out);
