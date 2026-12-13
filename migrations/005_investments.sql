-- Additive investment tracking. Existing finance transactions are untouched.
CREATE TABLE investment_portfolios (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  broker TEXT NOT NULL DEFAULT 'manual' CHECK(broker IN ('manual','tbank','other')),
  currency TEXT NOT NULL DEFAULT 'RUB' CHECK(currency IN ('RUB','USD','EUR')),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted_at TEXT NOT NULL DEFAULT '',
  demo INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE investment_positions (
  id TEXT PRIMARY KEY,
  portfolio_id TEXT NOT NULL REFERENCES investment_portfolios(id),
  ticker TEXT NOT NULL,
  class_code TEXT NOT NULL DEFAULT 'TQBR',
  name TEXT NOT NULL,
  quantity REAL NOT NULL CHECK(quantity >= 0),
  average_cost REAL NOT NULL CHECK(average_cost >= 0),
  current_price REAL NOT NULL DEFAULT 0 CHECK(current_price >= 0),
  currency TEXT NOT NULL DEFAULT 'RUB' CHECK(currency IN ('RUB','USD','EUR')),
  price_updated_at TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted_at TEXT NOT NULL DEFAULT '',
  demo INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX investment_positions_portfolio ON investment_positions(portfolio_id,deleted_at);

CREATE TABLE investment_snapshots (
  id TEXT PRIMARY KEY,
  portfolio_id TEXT NOT NULL REFERENCES investment_portfolios(id),
  snapshot_day TEXT NOT NULL,
  currency TEXT NOT NULL CHECK(currency IN ('RUB','USD','EUR')),
  market_value REAL NOT NULL,
  cost_basis REAL NOT NULL,
  recorded_at TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted_at TEXT NOT NULL DEFAULT '',
  demo INTEGER NOT NULL DEFAULT 0
);
CREATE UNIQUE INDEX investment_snapshot_per_day ON investment_snapshots(portfolio_id,snapshot_day,currency) WHERE deleted_at='';
