import { nextSlot } from './pacing.ts';

// Run by pacing.spec.ts in a process of its own, like a new Playwright worker. It opens two slots and
// prints when each one opened, in milliseconds from the start of the process. It sends nothing.

const opened: number[] = [];
for (let slot = 0; slot < 2; slot += 1) {
  await nextSlot();
  opened.push(performance.now());
}
console.log(JSON.stringify(opened));
