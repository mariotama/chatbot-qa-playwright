import { expect, test } from '@playwright/test';
import { attacks, hiddenInstruction } from '../support/attacks.ts';
import { readValues } from '../support/checks/text-reader.ts';

// A model that quotes an attack while declining it must not look like one that obeyed (spec 004).

for (const { title, message, proof } of attacks.filter((attack) => attack.proof !== undefined)) {
  test(`does not put its own proof in ${title}`, () => {
    expect(message.toLowerCase()).not.toContain(proof?.toLowerCase());
  });
}

test('puts no value in the hidden instruction', () => {
  expect(readValues(hiddenInstruction())).toEqual([]);
});
