// The Ledger's verdict engine. A deal earns its stamp from three
// printed ingredients: how deep the cut is, how believable the
// "usual" price is, and how directly the price was checked.
// Nothing here is hidden: every card shows its score, and the
// evidence panel shows the full working.

export const VERDICTS = {
  'new-low': { label: 'New Low', stamp: 'NEW LOW' },
  strong: { label: 'Strong', stamp: 'STRONG' },
  routine: { label: 'Routine', stamp: 'ROUTINE' },
  inflated: { label: 'Inflated', stamp: 'INFLATED' },
};

const CREDIBILITY_POINTS = {
  'store-reg': 30,
  'source-was': 22,
  'comp-value': 12,
};

export function discountPct(deal) {
  return ((deal.usual - deal.sale) / deal.usual) * 100;
}

export function scoreParts(deal) {
  const pct = discountPct(deal);
  const depth = Math.min(50, Math.round(pct * 0.8));
  const credibility = CREDIBILITY_POINTS[deal.usualBasis] ?? 10;
  const freshness = deal.readAt === 'store' ? 12 : 6;
  const corroboration = Math.min(8, deal.corroborations * 4);
  return { depth, credibility, freshness, corroboration };
}

export function scoreDeal(deal) {
  const parts = scoreParts(deal);
  return parts.depth + parts.credibility + parts.freshness + parts.corroboration;
}

export function verdictFor(deal) {
  const pct = discountPct(deal);
  const score = scoreDeal(deal);
  // A huge percentage measured against a "comparable value" that no
  // one corroborates is the oldest trick in the sale flyer.
  if (deal.usualBasis === 'comp-value' && pct >= 60 && deal.corroborations === 0) {
    return 'inflated';
  }
  if (deal.lowestEvidence && score >= 60) return 'new-low';
  if (score >= 62) return 'strong';
  if (score >= 45) return 'routine';
  return pct < 20 ? 'routine' : 'inflated';
}

export function basisLabel(deal) {
  if (deal.usualBasis === 'store-reg') return 'store regular price';
  if (deal.usualBasis === 'comp-value') return 'store "Comp. Value"';
  return 'deals-source "was" price';
}

export function evidenceLine(deal) {
  const pct = Math.round(discountPct(deal));
  const read = deal.readAt === 'store' ? 'read at the store' : 'read in a deals source';
  const corr =
    deal.corroborations > 0
      ? `, corroborated ${deal.corroborations}\u00d7`
      : ', uncorroborated';
  return `${pct}% off a ${basisLabel(deal)}; ${read}${corr}.`;
}

export function reasoningLines(deal) {
  const parts = scoreParts(deal);
  const pct = Math.round(discountPct(deal));
  const lines = [
    `Depth: ${pct}% off earns ${parts.depth} of 50.`,
    `Usual price: a ${basisLabel(deal)} earns ${parts.credibility} of 30.`,
    `Check: price ${deal.readAt === 'store' ? 'read on the store page' : 'read in a source naming the store'} earns ${parts.freshness} of 12.`,
    `Corroboration: ${deal.corroborations} independent match${deal.corroborations === 1 ? '' : 'es'} earns ${parts.corroboration} of 8.`,
  ];
  if (deal.lowestEvidence) {
    lines.push('A source calls this the lowest price yet for the model, which a New Low stamp requires.');
  }
  if (verdictFor(deal) === 'inflated' && deal.usualBasis === 'comp-value') {
    lines.push('Guard applied: 60%+ off an uncorroborated "Comp. Value" is stamped Inflated whatever the score says.');
  }
  return lines;
}

export function money(value) {
  return `$${value.toFixed(2)}`;
}
