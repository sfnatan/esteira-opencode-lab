// Synthetic lab only.
export function summarize(entries) {
  let totalCents = 0;
  for (const entry of entries) totalCents += entry.cents;
  return totalCents;
}
