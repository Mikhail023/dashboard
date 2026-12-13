import { randomUUID } from "node:crypto";
import type Database from "better-sqlite3";

type Position = {
  id: string;
  ticker: string;
  class_code: string;
  current_price: number;
  currency: string;
};
type LastPrice = {
  ticker?: string;
  classCode?: string;
  price?: { units?: string | number; nano?: number };
  time?: string;
};

export function recordInvestmentSnapshot(
  db: Database.Database,
  portfolioId: string,
  now = new Date(),
) {
  const positions = db
    .prepare(
      "SELECT currency,quantity,average_cost,current_price FROM investment_positions WHERE portfolio_id=? AND deleted_at=''",
    )
    .all(portfolioId) as {
    currency: string;
    quantity: number;
    average_cost: number;
    current_price: number;
  }[];
  const byCurrency = new Map<string, { market: number; cost: number }>();
  const portfolio = db
    .prepare("SELECT currency FROM investment_portfolios WHERE id=?")
    .get(portfolioId) as { currency: string } | undefined;
  if (portfolio) byCurrency.set(portfolio.currency, { market: 0, cost: 0 });
  for (const position of positions) {
    const totals = byCurrency.get(position.currency) ?? { market: 0, cost: 0 };
    totals.market += position.quantity * position.current_price;
    totals.cost += position.quantity * position.average_cost;
    byCurrency.set(position.currency, totals);
  }
  const recordedAt = now.toISOString();
  const day = recordedAt.slice(0, 10);
  const insert = db.prepare(`
    INSERT INTO investment_snapshots
      (id,portfolio_id,snapshot_day,currency,market_value,cost_basis,recorded_at,created_at,updated_at,deleted_at,demo)
    VALUES (?,?,?,?,?,?,?,?,?,'',0)
    ON CONFLICT(portfolio_id,snapshot_day,currency) WHERE deleted_at=''
    DO UPDATE SET market_value=excluded.market_value,cost_basis=excluded.cost_basis,
      recorded_at=excluded.recorded_at,updated_at=excluded.updated_at
  `);
  const transaction = db.transaction(() => {
    for (const [currency, totals] of byCurrency)
      insert.run(
        randomUUID(),
        portfolioId,
        day,
        currency,
        totals.market,
        totals.cost,
        recordedAt,
        recordedAt,
        recordedAt,
      );
  });
  transaction();
}

function quotationValue(price: LastPrice["price"]) {
  if (!price) return NaN;
  const value =
    Number(price.units ?? 0) + Number(price.nano ?? 0) / 1_000_000_000;
  return Number.isFinite(value) && value >= 0 ? value : NaN;
}

export async function fetchTbankPrices(
  token: string,
  positions: Position[],
  request: typeof fetch = fetch,
) {
  if (!positions.length) return [];
  const response = await request(
    "https://invest-public-api.tbank.ru/rest/tinkoff.public.invest.api.contract.v1.MarketDataService/GetLastPrices",
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        instrumentId: [
          ...new Set(positions.map((p) => `${p.ticker}_${p.class_code}`)),
        ],
      }),
      signal: AbortSignal.timeout(12_000),
    },
  );
  if (!response.ok) {
    if (response.status === 401 || response.status === 403)
      throw new Error(
        "Т-Банк отклонил токен. Проверьте права и срок его действия.",
      );
    throw new Error(`Т-Банк не вернул котировки (HTTP ${response.status})`);
  }
  const payload = (await response.json()) as {
    lastPrices?: LastPrice[];
    last_prices?: LastPrice[];
  };
  const prices = payload.lastPrices ?? payload.last_prices ?? [];
  const keyed = new Map(
    prices.map((quote) => [
      `${quote.ticker ?? ""}_${quote.classCode ?? ""}`.toUpperCase(),
      { value: quotationValue(quote.price), time: quote.time ?? "" },
    ]),
  );
  const updatedAt = new Date().toISOString();
  return positions.flatMap((position) => {
    const quote = keyed.get(
      `${position.ticker}_${position.class_code}`.toUpperCase(),
    );
    return quote && Number.isFinite(quote.value)
      ? [
          {
            id: position.id,
            current_price: quote.value,
            price_updated_at: quote.time || updatedAt,
          },
        ]
      : [];
  });
}
