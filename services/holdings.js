// Shared by the portfolio and stock-details routes so both always agree.
// Compute current holdings and average cost basis from trade history
export function computeHoldings(trades) {
  const map = new Map();

  const chronological = [...trades].sort(
    (a, b) => new Date(a.createdAt) - new Date(b.createdAt)
  );

  for (const t of chronological) {
    const sym = t.symbol.toUpperCase();
    const qty = t.quantity ?? 0;
    const price = t.priceAtExecution ?? 0;
    const entry = map.get(sym) || { symbol: sym, shares: 0, totalCost: 0 };

    if (t.side === 'BUY') {
      entry.shares += qty;
      entry.totalCost += qty * price;
    } else if (t.side === 'SELL') {
      const avgCost = entry.shares > 0 ? entry.totalCost / entry.shares : 0;
      entry.shares -= qty;
      entry.totalCost = Math.max(0, entry.totalCost - avgCost * qty);
    }

    if (entry.shares <= 0) {
      map.delete(sym);
    } else {
      map.set(sym, entry);
    }
  }

  return Array.from(map.values()).map((h) => ({
    ...h,
    avgPrice: h.shares > 0 ? h.totalCost / h.shares : 0,
  }));
}
