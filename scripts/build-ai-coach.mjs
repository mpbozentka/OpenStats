// Regenerates ai-coach/baseline-tables.md and ai-coach/all-in-one-prompt.md
// from the app's own baseline data, so the chatbot kit never drifts from the app.
// Run with: npm run build:ai-coach
import { readFileSync, writeFileSync } from 'node:fs';

const root = new URL('..', import.meta.url);
const read = (p) => readFileSync(new URL(p, root), 'utf8');
const src = read('src/lib/strokes-gained.ts');

function parse(block) {
  const out = {};
  for (const [, lie, body] of block.matchAll(/(Tee|Fairway|Rough|Sand|Green): \[([\s\S]*?)\]/g)) {
    out[lie] = [...body.matchAll(/distance: (\d+), strokes: ([\d.]+)/g)]
      .map(([, d, s]) => [Number(d), s])
      .sort((a, b) => a[0] - b[0]);
  }
  return out;
}

const [maleSrc, femaleSrc] = src.split('BROADIE_BASELINE_FEMALE');
const tables = {
  Men: parse(maleSrc),
  Women: parse(femaleSrc.split('export function')[0]),
};
const LABEL = { Sand: 'Sand (bunker)', Green: 'Green (putting)' };

let md = `# OpenStats baseline tables

Expected strokes to hole out from each spot, from Mark Broadie's strokes gained research.
These are the exact numbers the OpenStats app uses. Tee, Fairway, Rough and Sand distances are
in **yards**. Green distances are in **feet**. Between two rows, interpolate in a straight line.
Beyond either end of a table, use the nearest row.

`;
for (const [who, t] of Object.entries(tables)) {
  md += `## ${who}'s baseline\n\n`;
  for (const lie of ['Tee', 'Fairway', 'Rough', 'Sand', 'Green']) {
    const unit = lie === 'Green' ? 'feet' : 'yards';
    md += `### ${who} — ${LABEL[lie] ?? lie} (distance in ${unit})\n\n| ${unit} | expected strokes |\n|---|---|\n`;
    md += t[lie].map(([d, s]) => `| ${d} | ${s} |`).join('\n') + '\n\n';
  }
}
md = md.trimEnd() + '\n';
writeFileSync(new URL('ai-coach/baseline-tables.md', root), md);

const allInOne = `${read('ai-coach/instructions.md').trimEnd()}

---

The baseline tables below are the file "baseline-tables.md" referred to above.

${md.replace(/^# OpenStats baseline tables/m, '# Baseline tables')}`;
writeFileSync(new URL('ai-coach/all-in-one-prompt.md', root), allInOne);
console.log('Wrote ai-coach/baseline-tables.md and ai-coach/all-in-one-prompt.md');
