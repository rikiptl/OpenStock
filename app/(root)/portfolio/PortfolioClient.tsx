'use client';

import { useEffect, useMemo, useState, useTransition } from 'react';
import { createHolding, deleteHolding } from '@/lib/actions/holding.actions';

type YahooQuote = {
    price: number | null;
};

type PortfolioClientProps = {
    initialHoldings: HoldingSummary[];
};

const PortfolioClient = ({ initialHoldings }: PortfolioClientProps) => {
    const [holdings, setHoldings] = useState<HoldingSummary[]>(initialHoldings);
    const [symbol, setSymbol] = useState('');
    const [shares, setShares] = useState('');
    const [costBasis, setCostBasis] = useState('');
    const [quotes, setQuotes] = useState<Record<string, YahooQuote>>({});
    const [isPending, startTransition] = useTransition();

    useEffect(() => {
        const symbols = holdings.map((holding) => holding.symbol);
        if (!symbols.length) return;

        const controller = new AbortController();
        const loadQuotes = async () => {
            const nextQuotes: Record<string, YahooQuote> = {};
            for (const ticker of symbols) {
                try {
                    const response = await fetch(`/api/yahoo/market-data?symbol=${encodeURIComponent(ticker)}`, {
                        signal: controller.signal,
                    });
                    if (!response.ok) continue;
                    const data = (await response.json()) as { price: number | null };
                    nextQuotes[ticker] = { price: data.price };
                } catch (error) {
                    if ((error as Error).name === 'AbortError') return;
                    console.error(error);
                }
            }
            setQuotes(nextQuotes);
        };

        loadQuotes();

        return () => controller.abort();
    }, [holdings]);

    const totals = useMemo(() => {
        let totalCost = 0;
        let totalValue = 0;
        holdings.forEach((holding) => {
            const quote = quotes[holding.symbol]?.price ?? null;
            totalCost += holding.shares * holding.costBasis;
            if (quote !== null) {
                totalValue += holding.shares * quote;
            }
        });
        const totalReturn = totalCost ? ((totalValue - totalCost) / totalCost) * 100 : 0;
        return { totalCost, totalValue, totalReturn };
    }, [holdings, quotes]);

    const handleCreate = () => {
        if (!symbol.trim() || !shares || !costBasis) return;
        startTransition(async () => {
            try {
                const created = await createHolding({
                    symbol,
                    shares: Number(shares),
                    costBasis: Number(costBasis),
                });
                setHoldings((prev) => [created, ...prev]);
                setSymbol('');
                setShares('');
                setCostBasis('');
            } catch (error) {
                console.error(error);
            }
        });
    };

    const handleDelete = (id: string) => {
        startTransition(async () => {
            try {
                await deleteHolding(id);
                setHoldings((prev) => prev.filter((holding) => holding.id !== id));
            } catch (error) {
                console.error(error);
            }
        });
    };

    return (
        <div className="flex flex-col gap-8">
            <header className="space-y-2">
                <h1 className="text-3xl font-semibold text-white">Portfolio Tracking</h1>
                <p className="text-sm text-gray-400">Track holdings, cost basis, and live performance.</p>
            </header>

            <section className="rounded-xl border border-gray-700 bg-gray-800 p-6 space-y-4">
                <h2 className="text-xl font-semibold text-white">Add holding</h2>
                <div className="grid gap-4 md:grid-cols-3">
                    <div className="space-y-2">
                        <label className="text-sm text-gray-300">Symbol</label>
                        <input
                            value={symbol}
                            onChange={(event) => setSymbol(event.target.value.toUpperCase())}
                            placeholder="MSFT"
                            className="w-full rounded-lg border border-gray-700 bg-gray-900 px-3 py-2 text-sm text-white"
                        />
                    </div>
                    <div className="space-y-2">
                        <label className="text-sm text-gray-300">Shares</label>
                        <input
                            value={shares}
                            onChange={(event) => setShares(event.target.value)}
                            placeholder="10"
                            className="w-full rounded-lg border border-gray-700 bg-gray-900 px-3 py-2 text-sm text-white"
                        />
                    </div>
                    <div className="space-y-2">
                        <label className="text-sm text-gray-300">Cost basis</label>
                        <input
                            value={costBasis}
                            onChange={(event) => setCostBasis(event.target.value)}
                            placeholder="150"
                            className="w-full rounded-lg border border-gray-700 bg-gray-900 px-3 py-2 text-sm text-white"
                        />
                    </div>
                </div>
                <button
                    type="button"
                    onClick={handleCreate}
                    disabled={isPending}
                    className="rounded-lg bg-teal-500 px-4 py-2 text-sm font-semibold text-gray-900 hover:bg-teal-400 disabled:opacity-60"
                >
                    {isPending ? 'Saving...' : 'Add holding'}
                </button>
            </section>

            <section className="rounded-xl border border-gray-700 bg-gray-800 p-6 space-y-4">
                <div className="flex items-center justify-between">
                    <h2 className="text-xl font-semibold text-white">Holdings</h2>
                    <div className="text-xs text-gray-400">
                        Total return: {totals.totalReturn.toFixed(2)}%
                    </div>
                </div>
                {holdings.length === 0 ? (
                    <p className="text-sm text-gray-500">No holdings yet.</p>
                ) : (
                    <div className="space-y-3">
                        {holdings.map((holding) => {
                            const quote = quotes[holding.symbol]?.price ?? null;
                            const marketValue = quote !== null ? holding.shares * quote : null;
                            const costValue = holding.shares * holding.costBasis;
                            const pnl = marketValue !== null ? marketValue - costValue : null;
                            return (
                                <div key={holding.id} className="rounded-lg border border-gray-700 bg-gray-900 p-4">
                                    <div className="flex flex-wrap items-start justify-between gap-3">
                                        <div>
                                            <h3 className="text-base font-semibold text-white">{holding.symbol}</h3>
                                            <p className="text-xs text-gray-400">
                                                {holding.shares} shares @ ${holding.costBasis}
                                            </p>
                                        </div>
                                        <button
                                            type="button"
                                            onClick={() => handleDelete(holding.id)}
                                            className="rounded-md border border-red-500 px-2 py-1 text-xs text-red-300 hover:bg-red-500/10"
                                        >
                                            Remove
                                        </button>
                                    </div>
                                    <div className="mt-2 text-xs text-gray-300">
                                        <p>Last price: {quote ?? 'N/A'}</p>
                                        <p>Market value: {marketValue !== null ? marketValue.toFixed(2) : 'N/A'}</p>
                                        <p>P/L: {pnl !== null ? pnl.toFixed(2) : 'N/A'}</p>
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                )}
            </section>
        </div>
    );
};

export default PortfolioClient;
