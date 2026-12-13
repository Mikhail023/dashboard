import { afterEach, describe, expect, it } from "vitest";
import { mkdtempSync, rmSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { Repository } from "../src/main/database";
import {
  fetchTbankPrices,
  recordInvestmentSnapshot,
} from "../src/main/investments";

let repo: Repository | undefined;
let directory: string | undefined;
afterEach(() => {
  repo?.close();
  repo = undefined;
  if (directory)
    rmSync(directory, { recursive: true, force: true, maxRetries: 10 });
  directory = undefined;
});

describe("Investment portfolios", () => {
  it("stores positions separately and snapshots values without changing transactions", () => {
    directory = mkdtempSync(join(tmpdir(), "dashboard-investment-test-"));
    repo = new Repository(
      join(directory, "data.db"),
      join(process.cwd(), "migrations"),
    );
    const portfolio = repo.save("investment_portfolios", {
      name: "T-Инвестиции",
      broker: "tbank",
      currency: "RUB",
    });
    repo.save("investment_positions", {
      portfolio_id: portfolio.id,
      ticker: "SBER",
      class_code: "TQBR",
      name: "Сбербанк",
      quantity: 10,
      average_cost: 250,
      current_price: 280,
      currency: "RUB",
    });
    recordInvestmentSnapshot(
      repo.db,
      portfolio.id,
      new Date("2026-12-14T09:00:00.000Z"),
    );
    const data = repo.data();
    expect(data.transactions).toHaveLength(0);
    expect(data.investment_positions[0]).toMatchObject({
      quantity: 10,
      average_cost: 250,
      current_price: 280,
    });
    expect(data.investment_snapshots).toHaveLength(1);
    expect(data.investment_snapshots[0]).toMatchObject({
      market_value: 2800,
      cost_basis: 2500,
      currency: "RUB",
    });
  });

  it("replaces the current day's snapshot instead of duplicating it", () => {
    directory = mkdtempSync(join(tmpdir(), "dashboard-investment-test-"));
    repo = new Repository(
      join(directory, "data.db"),
      join(process.cwd(), "migrations"),
    );
    const portfolio = repo.save("investment_portfolios", {
      name: "Основной",
      broker: "manual",
    });
    repo.save("investment_positions", {
      portfolio_id: portfolio.id,
      ticker: "TEST",
      name: "Test",
      quantity: 1,
      average_cost: 100,
      current_price: 100,
    });
    const day = new Date("2026-12-14T09:00:00.000Z");
    recordInvestmentSnapshot(repo.db, portfolio.id, day);
    repo.db
      .prepare(
        "UPDATE investment_positions SET current_price=120 WHERE portfolio_id=?",
      )
      .run(portfolio.id);
    recordInvestmentSnapshot(
      repo.db,
      portfolio.id,
      new Date("2026-12-14T12:00:00.000Z"),
    );
    expect(repo.data().investment_snapshots).toHaveLength(1);
    expect(repo.data().investment_snapshots[0].market_value).toBe(120);
  });

  it("requests T-Bank prices by ticker and class code and parses precise quotations", async () => {
    let body = "";
    const response = new Response(
      JSON.stringify({
        lastPrices: [
          {
            ticker: "SBER",
            classCode: "TQBR",
            price: { units: "280", nano: 125000000 },
          },
        ],
      }),
      { status: 200 },
    );
    const prices = await fetchTbankPrices(
      "read-only-token",
      [
        {
          id: "position",
          ticker: "SBER",
          class_code: "TQBR",
          current_price: 0,
          currency: "RUB",
        },
      ],
      async (_input, init) => {
        body = String(init?.body ?? "");
        return response;
      },
    );
    expect(JSON.parse(body)).toEqual({ instrumentId: ["SBER_TQBR"] });
    expect(prices).toHaveLength(1);
    expect(prices[0]).toMatchObject({ id: "position", current_price: 280.125 });
  });
});
