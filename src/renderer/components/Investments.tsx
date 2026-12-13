import { useEffect, useMemo, useState } from "react";
import {
  ArrowDownRight,
  ArrowUpRight,
  BriefcaseBusiness,
  ChartNoAxesCombined,
  ChevronDown,
  Pencil,
  Plus,
  RefreshCw,
  ShieldCheck,
  Trash2,
} from "lucide-react";
import { active, action, useApp, useData } from "../store";
import { Button, Card, Empty } from "./UI";
import type { Row } from "../../shared/model";

type Position = Row<"investment_positions">;
type Portfolio = Row<"investment_portfolios">;
type Currency = "RUB" | "USD" | "EUR";
const money = (value: number, currency: Currency) =>
  new Intl.NumberFormat("ru-RU", {
    style: "currency",
    currency,
    maximumFractionDigits: currency === "RUB" ? 0 : 2,
  }).format(value);
const emptyPosition = (portfolio: Portfolio): Partial<Position> => ({
  portfolio_id: portfolio.id,
  ticker: "",
  class_code: "TQBR",
  name: "",
  quantity: 1,
  average_cost: 0,
  current_price: 0,
  currency: portfolio.currency,
});

export default function Investments() {
  const data = useData();
  const portfolios = active(data.investment_portfolios);
  const positions = active(data.investment_positions);
  const [portfolioId, setPortfolioId] = useState("");
  const [addingPortfolio, setAddingPortfolio] = useState(false);
  const [editingPosition, setEditingPosition] = useState<Position | null>(null);
  const [positionForm, setPositionForm] = useState<Partial<Position> | null>(
    null,
  );
  const [portfolioForm, setPortfolioForm] = useState({
    name: "Мой портфель",
    broker: "tbank",
    currency: "RUB",
  });
  const [quoteToken, setQuoteToken] = useState("");
  const [tokenSaved, setTokenSaved] = useState(false);
  const [tokenEditor, setTokenEditor] = useState(false);
  const [saving, setSaving] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const selected =
    portfolios.find((portfolio) => portfolio.id === portfolioId) ??
    portfolios[0];
  const currentPositions = positions.filter(
    (position) => position.portfolio_id === selected?.id,
  );
  const currencies = [
    ...new Set(
      currentPositions.map((position) => position.currency as Currency),
    ),
  ];
  const snapshots = active(data.investment_snapshots).filter(
    (snapshot) => snapshot.portfolio_id === selected?.id,
  );

  useEffect(() => {
    if (!portfolioId && portfolios[0]) setPortfolioId(portfolios[0].id);
  }, [portfolioId, portfolios]);
  useEffect(() => {
    let alive = true;
    void useApp
      .getState()
      .run<boolean>({ action: "investmentTokenStatus" }, false)
      .then((saved) => {
        if (alive) setTokenSaved(saved);
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, []);

  const totals = useMemo(() => {
    const map = new Map<Currency, { market: number; cost: number }>();
    for (const position of currentPositions) {
      const currency = position.currency as Currency;
      const value = map.get(currency) ?? { market: 0, cost: 0 };
      value.market += position.quantity * position.current_price;
      value.cost += position.quantity * position.average_cost;
      map.set(currency, value);
    }
    return map;
  }, [currentPositions]);

  async function savePortfolio(event: React.FormEvent) {
    event.preventDefault();
    setSaving(true);
    const saved = await action({
      action: "save",
      table: "investment_portfolios",
      data: portfolioForm,
    });
    if (saved && typeof saved === "object" && "id" in saved) {
      setPortfolioId(String(saved.id));
      setAddingPortfolio(false);
    }
    setSaving(false);
  }
  async function savePosition(event: React.FormEvent) {
    event.preventDefault();
    if (!positionForm) return;
    setSaving(true);
    const data = {
      ...positionForm,
      id: editingPosition?.id,
      ticker: String(positionForm.ticker ?? "")
        .trim()
        .toUpperCase(),
      class_code: String(positionForm.class_code || "TQBR")
        .trim()
        .toUpperCase(),
      name: positionForm.name || positionForm.ticker,
      quantity: Number(positionForm.quantity),
      average_cost: Number(positionForm.average_cost),
      current_price: Number(positionForm.current_price),
      price_updated_at: new Date().toISOString(),
    };
    const saved = await action(
      { action: "save", table: "investment_positions", data },
      "Позиция сохранена",
    );
    if (saved) {
      setPositionForm(null);
      setEditingPosition(null);
    }
    setSaving(false);
  }
  async function updateQuotes() {
    setRefreshing(true);
    const result = await action(
      { action: "refreshInvestmentPrices", portfolio_id: selected?.id },
      "Котировки обновлены",
    );
    setRefreshing(false);
    if (result && typeof result === "object" && "count" in result)
      useApp.getState().notify(`Обновлено позиций: ${result.count}`);
  }
  async function saveToken(event: React.FormEvent) {
    event.preventDefault();
    if (!quoteToken.trim()) return;
    const saved = await action(
      { action: "setInvestmentToken", token: quoteToken.trim() },
      "Токен сохранён в защищённом хранилище",
    );
    if (saved) {
      setTokenSaved(true);
      setTokenEditor(false);
      setQuoteToken("");
    }
  }

  return (
    <div className="investments-page">
      <div className="investment-toolbar">
        <div className="investment-portfolio-picker">
          <BriefcaseBusiness size={17} />
          {portfolios.length ? (
            <select
              aria-label="Инвестиционный портфель"
              value={selected?.id ?? ""}
              onChange={(event) => setPortfolioId(event.target.value)}
            >
              {portfolios.map((portfolio) => (
                <option key={portfolio.id} value={portfolio.id}>
                  {portfolio.name} ·{" "}
                  {portfolio.broker === "tbank"
                    ? "Т-Инвестиции"
                    : portfolio.broker === "manual"
                      ? "Вручную"
                      : "Другой брокер"}
                </option>
              ))}
            </select>
          ) : (
            <strong>Инвестиционный портфель</strong>
          )}
          <button
            className="investment-link"
            onClick={() => setAddingPortfolio((value) => !value)}
          >
            <Plus size={15} /> Портфель
          </button>
        </div>
        {selected && (
          <div className="row investment-toolbar-actions">
            {selected.broker === "tbank" && (
              <Button
                secondary
                disabled={refreshing || currentPositions.length === 0}
                onClick={() => void updateQuotes()}
              >
                <RefreshCw
                  size={15}
                  className={refreshing ? "investment-spinning" : ""}
                />
                {refreshing ? "Обновляем" : "Обновить котировки"}
              </Button>
            )}
            <Button
              onClick={() => {
                setEditingPosition(null);
                setPositionForm(emptyPosition(selected));
              }}
            >
              <Plus size={16} /> Добавить актив
            </Button>
          </div>
        )}
      </div>

      {addingPortfolio && (
        <Card className="investment-form-card" title="Новый портфель">
          <form
            className="investment-form investment-portfolio-form"
            onSubmit={(event) => void savePortfolio(event)}
          >
            <label>
              Название
              <input
                required
                maxLength={200}
                value={portfolioForm.name}
                onChange={(event) =>
                  setPortfolioForm({
                    ...portfolioForm,
                    name: event.target.value,
                  })
                }
              />
            </label>
            <label>
              Брокер
              <select
                value={portfolioForm.broker}
                onChange={(event) =>
                  setPortfolioForm({
                    ...portfolioForm,
                    broker: event.target.value,
                  })
                }
              >
                <option value="tbank">Т-Инвестиции</option>
                <option value="manual">Другой брокер · вручную</option>
                <option value="other">Другой брокер · котировки вручную</option>
              </select>
            </label>
            <label>
              Основная валюта
              <select
                value={portfolioForm.currency}
                onChange={(event) =>
                  setPortfolioForm({
                    ...portfolioForm,
                    currency: event.target.value,
                  })
                }
              >
                <option>RUB</option>
                <option>USD</option>
                <option>EUR</option>
              </select>
            </label>
            <Button disabled={saving}>Создать портфель</Button>
          </form>
        </Card>
      )}

      {positionForm && selected && (
        <Card
          className="investment-form-card"
          title={editingPosition ? "Изменить позицию" : "Добавить актив"}
        >
          <form
            className="investment-form investment-position-form"
            onSubmit={(event) => void savePosition(event)}
          >
            <label>
              Тикер
              <input
                required
                maxLength={20}
                placeholder="Например, SBER"
                value={positionForm.ticker ?? ""}
                onChange={(event) =>
                  setPositionForm({
                    ...positionForm,
                    ticker: event.target.value,
                  })
                }
              />
            </label>
            {selected.broker === "tbank" && (
              <label>
                Код секции
                <input
                  required
                  maxLength={20}
                  value={positionForm.class_code ?? "TQBR"}
                  onChange={(event) =>
                    setPositionForm({
                      ...positionForm,
                      class_code: event.target.value,
                    })
                  }
                />
                <small>Для акций Мосбиржи обычно TQBR</small>
              </label>
            )}
            <label>
              Название
              <input
                required
                maxLength={200}
                placeholder="Сбербанк"
                value={positionForm.name ?? ""}
                onChange={(event) =>
                  setPositionForm({ ...positionForm, name: event.target.value })
                }
              />
            </label>
            <label>
              Количество акций
              <input
                required
                type="number"
                min="0.000001"
                step="any"
                value={positionForm.quantity ?? 1}
                onChange={(event) =>
                  setPositionForm({
                    ...positionForm,
                    quantity: Number(event.target.value),
                  })
                }
              />
            </label>
            <label>
              Средняя цена покупки
              <input
                required
                type="number"
                min="0"
                step="any"
                value={positionForm.average_cost ?? 0}
                onChange={(event) =>
                  setPositionForm({
                    ...positionForm,
                    average_cost: Number(event.target.value),
                  })
                }
              />
            </label>
            <label>
              Текущая цена
              <input
                required
                type="number"
                min="0"
                step="any"
                value={positionForm.current_price ?? 0}
                onChange={(event) =>
                  setPositionForm({
                    ...positionForm,
                    current_price: Number(event.target.value),
                  })
                }
              />
              <small>
                {selected.broker === "tbank"
                  ? "Обновится из API или задайте вручную"
                  : "Укажите цену последней сделки"}
              </small>
            </label>
            <label>
              Валюта
              <select
                value={positionForm.currency ?? selected.currency}
                onChange={(event) =>
                  setPositionForm({
                    ...positionForm,
                    currency: event.target.value as Currency,
                  })
                }
              >
                <option>RUB</option>
                <option>USD</option>
                <option>EUR</option>
              </select>
            </label>
            <div className="row investment-form-buttons">
              <Button
                type="button"
                secondary
                onClick={() => {
                  setPositionForm(null);
                  setEditingPosition(null);
                }}
              >
                Отмена
              </Button>
              <Button disabled={saving}>
                {editingPosition ? "Сохранить" : "Добавить позицию"}
              </Button>
            </div>
          </form>
        </Card>
      )}

      {!portfolios.length && !addingPortfolio ? (
        <Card className="investment-empty">
          <Empty
            text="Инвестиции отдельно от расходов и доходов"
            onCreate={() => setAddingPortfolio(true)}
          />
        </Card>
      ) : (
        selected && (
          <>
            <div className="investment-summary-grid">
              {(currencies.length
                ? currencies
                : [selected.currency as Currency]
              ).map((currency) => {
                const total = totals.get(currency) ?? { market: 0, cost: 0 };
                const profit = total.market - total.cost;
                const rate = total.cost > 0 ? (profit / total.cost) * 100 : 0;
                return (
                  <Card className="investment-summary" key={currency}>
                    <div className="investment-summary-top">
                      <span>Стоимость портфеля · {currency}</span>
                      <ChartNoAxesCombined size={18} />
                    </div>
                    <strong className="investment-value">
                      {money(total.market, currency)}
                    </strong>
                    <div
                      className={`investment-return ${profit >= 0 ? "is-positive" : "is-negative"}`}
                    >
                      {profit >= 0 ? (
                        <ArrowUpRight size={16} />
                      ) : (
                        <ArrowDownRight size={16} />
                      )}
                      {money(Math.abs(profit), currency)}{" "}
                      <span>
                        ({rate >= 0 ? "+" : ""}
                        {rate.toFixed(2)}%)
                      </span>
                    </div>
                    <small>
                      Вложено {money(total.cost, currency)} · нереализованный
                      результат
                    </small>
                  </Card>
                );
              })}
            </div>

            {selected.broker === "tbank" && (
              <Card className="investment-quote-card">
                <div className="investment-quote-copy">
                  <span className="investment-security-icon">
                    <ShieldCheck size={17} />
                  </span>
                  <div>
                    <strong>Котировки Т-Инвестиции</strong>
                    <p>
                      {tokenSaved
                        ? "Токен хранится зашифрованным в системном хранилище этого устройства."
                        : "Подключите токен с доступом только к чтению рыночных данных."}
                    </p>
                  </div>
                </div>
                <div className="row">
                  {tokenSaved && (
                    <button
                      className="investment-link"
                      onClick={() =>
                        void action({ action: "clearInvestmentToken" }).then(
                          () => setTokenSaved(false),
                        )
                      }
                    >
                      Удалить токен
                    </button>
                  )}
                  <Button
                    secondary
                    onClick={() => setTokenEditor((value) => !value)}
                  >
                    {tokenSaved ? "Заменить токен" : "Подключить"}
                    <ChevronDown size={14} />
                  </Button>
                </div>
                {tokenEditor && (
                  <form
                    className="investment-token-form"
                    onSubmit={(event) => void saveToken(event)}
                  >
                    <input
                      type="password"
                      autoComplete="new-password"
                      required
                      minLength={10}
                      maxLength={4096}
                      placeholder="Токен API Т-Инвестиции"
                      value={quoteToken}
                      onChange={(event) => setQuoteToken(event.target.value)}
                    />
                    <Button>Сохранить локально</Button>
                    <small>
                      Используется только для чтения цен, токен не попадёт в
                      резервную копию или GitHub.
                    </small>
                  </form>
                )}
              </Card>
            )}

            <Card title="Позиции" className="investment-holdings-card">
              {currentPositions.length ? (
                <div className="investment-holdings-list">
                  {currentPositions.map((position) => {
                    const value = position.quantity * position.current_price;
                    const cost = position.quantity * position.average_cost;
                    const result = value - cost;
                    return (
                      <article className="investment-holding" key={position.id}>
                        <div className="investment-holding-ticker">
                          <span className="investment-ticker-symbol">
                            {position.ticker.slice(0, 2)}
                          </span>
                          <div>
                            <strong>{position.name}</strong>
                            <small>
                              {position.ticker}
                              {selected.broker === "tbank"
                                ? ` · ${position.class_code}`
                                : ""}
                            </small>
                          </div>
                        </div>
                        <div className="investment-holding-quantity">
                          <strong>
                            {new Intl.NumberFormat("ru-RU", {
                              maximumFractionDigits: 4,
                            }).format(position.quantity)}
                          </strong>
                          <small>
                            акций · ср.{" "}
                            {money(
                              position.average_cost,
                              position.currency as Currency,
                            )}
                          </small>
                        </div>
                        <div className="investment-holding-value">
                          <strong>
                            {money(value, position.currency as Currency)}
                          </strong>
                          <small>
                            {position.current_price
                              ? `Цена ${money(position.current_price, position.currency as Currency)}${position.price_updated_at ? ` · ${new Date(position.price_updated_at).toLocaleDateString("ru-RU")}` : ""}`
                              : "Укажите текущую цену"}
                          </small>
                        </div>
                        <div
                          className={`investment-holding-profit ${result >= 0 ? "is-positive" : "is-negative"}`}
                        >
                          <strong>
                            {result >= 0 ? "+" : "−"}
                            {money(
                              Math.abs(result),
                              position.currency as Currency,
                            )}
                          </strong>
                          <small>
                            {cost > 0
                              ? `${result >= 0 ? "+" : ""}${((result / cost) * 100).toFixed(2)}%`
                              : "—"}
                          </small>
                        </div>
                        <div className="investment-holding-actions">
                          <button
                            aria-label={`Изменить ${position.name}`}
                            title="Изменить позицию"
                            onClick={() => {
                              setEditingPosition(position);
                              setPositionForm({ ...position });
                            }}
                          >
                            <Pencil size={15} />
                          </button>
                          <button
                            aria-label={`Удалить ${position.name}`}
                            title="Удалить позицию"
                            onClick={() =>
                              void action(
                                {
                                  action: "remove",
                                  table: "investment_positions",
                                  id: position.id,
                                },
                                "Позиция удалена",
                              )
                            }
                          >
                            <Trash2 size={15} />
                          </button>
                        </div>
                      </article>
                    );
                  })}
                </div>
              ) : (
                <Empty
                  text="В этом портфеле пока нет активов"
                  onCreate={() => {
                    setEditingPosition(null);
                    setPositionForm(emptyPosition(selected));
                  }}
                />
              )}
              {!!currentPositions.length && (
                <div className="investment-list-footer">
                  Стоимость и доходность считаются отдельно от обычных
                  финансовых операций. Цены показываются в валюте каждой
                  позиции.
                </div>
              )}
            </Card>

            {!!snapshots.length && (
              <Card
                title="Изменение стоимости"
                className="investment-history-card"
              >
                <div className="investment-history-chart">
                  {currencies
                    .slice(0, 1)
                    .flatMap((currency) =>
                      snapshots
                        .filter((point) => point.currency === currency)
                        .slice()
                        .sort((a, b) =>
                          a.snapshot_day.localeCompare(b.snapshot_day),
                        )
                        .slice(-14),
                    )
                    .map((point, index, list) => {
                      const values = list.map((item) => item.market_value);
                      const min = Math.min(...values);
                      const range = Math.max(1, Math.max(...values) - min);
                      return (
                        <div
                          className="investment-history-column"
                          key={point.id}
                          title={`${point.snapshot_day}: ${money(point.market_value, point.currency as Currency)}`}
                        >
                          <i
                            style={{
                              height: `${Math.max(8, ((point.market_value - min) / range) * 76 + 16)}%`,
                              animationDelay: `${index * 24}ms`,
                            }}
                          />
                          <small>{point.snapshot_day.slice(5)}</small>
                        </div>
                      );
                    })}
                </div>
                <p>
                  История стоимости сохраняется ежедневно при изменении позиций
                  или обновлении котировок.
                </p>
              </Card>
            )}
          </>
        )
      )}
    </div>
  );
}
