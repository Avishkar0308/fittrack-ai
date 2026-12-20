import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { calculateFitnessTargets } from './calculations.js';

const fixtures = JSON.parse(
  readFileSync(new URL('../../../shared/calculation-fixtures.json', import.meta.url), 'utf8'),
);

for (const fixture of fixtures.cases) {
  test(`shared fixture: ${fixture.name}`, () => {
    const result = calculateFitnessTargets(fixture.input);
    for (const [key, expected] of Object.entries(fixture.expected)) {
      assert.deepEqual(result[key], expected, key);
    }
  });
}

test('missing data does not invent targets', () => {
  const result = calculateFitnessTargets({ height_cm: 170, current_weight_kg: 70 });
  assert.equal(result.status, 'missing_data');
  assert.equal(result.bmi, 24.2);
  assert.equal(result.calorie_target_kcal_per_day, null);
  assert.ok(result.missing_fields.includes('goal'));
});
