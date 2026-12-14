import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { areas, choicesFor, inspection, mountExplorer } from './explorer.mjs';
import { validateReport } from './model.mjs';

const sample = validateReport(JSON.parse(readFileSync(new URL('./data/sample-report.json', import.meta.url))));
const show = (area, key) => inspection(areas[area], key, sample);

test('each workflow points to checked-in code and tests, with a clear execution boundary', () => {
  const original = JSON.stringify(sample);
  for (const item of Object.values(areas)) {
    assert(item.links.some(path => path.includes('test')));
    for (const path of item.links) {
      assert.match(path, /^[.a-zA-Z0-9_/-]+$/);
      assert(!path.includes('..'));
      assert(existsSync(new URL('../' + path, import.meta.url)), path);
    }
    for (const key of Object.keys(choicesFor(item, sample))) {
      const html = inspection(item, key, sample);
      assert.match(html, item.run ? /Browser ·/ : /Expected behavior · Local/);
      assert.doesNotMatch(html, /undefined|\bNaN\b|<[^>]*\b(download|onclick)\b|<script/i);
    }
  }
  assert.equal(JSON.stringify(sample), original);
  assert.throws(() => show('settings','constructor'));
  assert.equal(mountExplorer(null, {mode:'github'}), undefined);
});

test('settings require a new observation, separate from a release or quarter', () => {
  assert.match(show('settings','1'), /Workflow · MISSING/);
  assert.match(show('settings','2'), /Close the settings ticket/);
  assert.match(show('release','revised'), /· correct/);
  assert.match(show('release','mapped'), /· retain/);
  assert.match(show('period','quarter/missing'), /REL-204/);
  assert.match(show('period','quarter/matched'), /3 sampled releases/);
  assert.match(show('handoff','mismatch'), /Population and sample still need review/);
  assert.match(show('pilot','2'), /3 extra hours/);
});

test('review, queue and weighting use the sample without overwriting it', () => {
  assert.match(show('catalog','attention'), /11 matches/);
  assert.match(show('viewer','note'), /Review restored · FAIL/);
  assert.match(show('viewer','invalid'), /outside this report/);
  assert.match(show('viewer','local'), /only in local workspace/);
  const {clean_weight, total_weight} = sample.summary;
  assert(show('score','waive').includes('Effective weight ' + (clean_weight + 3) + '/' + total_weight));
  assert(show('score','expire').includes('Clean weight ' + (clean_weight - 3) + '/' + total_weight));
  assert.match(show('mapping','CTRL-CHG-002'), /A.8.32/);
  const synthetic = structuredClone(sample);
  synthetic.controls.find(c => c.id === 'CTRL-ACCESS-001').title = '<img src=x>';
  assert.doesNotMatch(inspection(areas.catalog, 'attention', synthetic), /<img/);
});
