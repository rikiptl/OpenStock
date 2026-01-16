'use client';

import { useEffect, useMemo, useState, useTransition } from 'react';
import TradingViewWidget from '@/components/TradingViewWidget';
import { SYMBOL_TOP_STORIES_WIDGET_CONFIG } from '@/lib/constants';
import { createWatchlistGroup, deleteWatchlistGroup } from '@/lib/actions/watchlist-group.actions';
import { createScreener, deleteScreener } from '@/lib/actions/screener.actions';
import { createAlertRule } from '@/lib/actions/alert.actions';

const DEFAULT_SYMBOL = 'AAPL';

type NewsSentiment = {
    symbol: string;
    sentiment?: {
        bearishPercent?: number;
        bullishPercent?: number;
    };
    buzz?: {
        articlesInLastWeek?: number;
        weeklyAverage?: number;
    };
    companyNewsScore?: number;
    sectorAverageNewsScore?: number;
    sectorAverageBullishPercent?: number;
};

type WatchlistClientProps = {
    initialWatchlists: WatchlistGroupSummary[];
    initialScreeners: ScreenerSummary[];
};

type YahooMarketData = {
    symbol: string;
    price: number | null;
    options: {
        nearestExpiration: number | null;
        atmImpliedVolatility: number | null;
        chain: Array<{
            strike: number;
            callIv: number | null;
            putIv: number | null;
            callOpenInterest: number | null;
            putOpenInterest: number | null;
            callBid: number | null;
            callAsk: number | null;
            putBid: number | null;
            putAsk: number | null;
        }>;
    };
    earnings: {
        nextEarningsDate: string | null;
        consensusEstimate: string | null;
        estimatedMove: number | null;
    };
    indicators: {
        rsi: number | null;
        macd: { macd: number | null; signal: number | null; histogram: number | null } | null;
        vwap: number | null;
        volatility?: number | null;
        changePercent?: number | null;
    };
    backtest: {
        buyHoldReturn: number | null;
        smaReturn: number | null;
        momentumReturn: number | null;
    } | null;
};

const WatchlistClient = ({ initialWatchlists, initialScreeners }: WatchlistClientProps) => {
    const [watchlists, setWatchlists] = useState<WatchlistGroupSummary[]>(initialWatchlists);
    const [screeners, setScreeners] = useState<ScreenerSummary[]>(initialScreeners);
    const [watchlistName, setWatchlistName] = useState('');
    const [watchlistSymbols, setWatchlistSymbols] = useState('');
    const [screenerName, setScreenerName] = useState('');
    const [screenerSector, setScreenerSector] = useState('');
    const [minPrice, setMinPrice] = useState('');
    const [maxPrice, setMaxPrice] = useState('');
    const [minMarketCap, setMinMarketCap] = useState('');
    const [maxMarketCap, setMaxMarketCap] = useState('');
    const [sentimentFocus, setSentimentFocus] = useState('');
    const [selectedSymbol, setSelectedSymbol] = useState(DEFAULT_SYMBOL);
    const [sentiment, setSentiment] = useState<NewsSentiment | null>(null);
    const [sentimentStatus, setSentimentStatus] = useState<'idle' | 'loading' | 'error'>('idle');
    const [yahooData, setYahooData] = useState<YahooMarketData | null>(null);
    const [yahooStatus, setYahooStatus] = useState<'idle' | 'loading' | 'error'>('idle');
    const [autoAlertEnabled, setAutoAlertEnabled] = useState(false);
    const [autoAlertRule, setAutoAlertRule] = useState('RSI < 30');
    const [watchlistNews, setWatchlistNews] = useState<MarketNewsArticle[]>([]);
    const [watchlistNewsStatus, setWatchlistNewsStatus] = useState<'idle' | 'loading' | 'error'>('idle');
    const [isPending, startTransition] = useTransition();

    useEffect(() => {
        const firstSymbol = watchlists[0]?.symbols?.[0];
        if (firstSymbol) {
            setSelectedSymbol(firstSymbol);
        }
    }, [watchlists]);

    useEffect(() => {
        if (!selectedSymbol) return;

        const controller = new AbortController();
        const loadSentiment = async () => {
            setSentimentStatus('loading');
            try {
                const response = await fetch(`/api/news-sentiment?symbol=${encodeURIComponent(selectedSymbol)}`, {
                    signal: controller.signal,
                });

                if (!response.ok) {
                    throw new Error('Failed to fetch sentiment');
                }

                const data = (await response.json()) as NewsSentiment;
                setSentiment(data);
                setSentimentStatus('idle');
            } catch (error) {
                if ((error as Error).name === 'AbortError') return;
                console.error(error);
                setSentimentStatus('error');
            }
        };

        loadSentiment();

        return () => {
            controller.abort();
        };
    }, [selectedSymbol]);

    useEffect(() => {
        if (!selectedSymbol) return;

        const controller = new AbortController();
        const loadYahoo = async () => {
            setYahooStatus('loading');
            try {
                const response = await fetch(`/api/yahoo/market-data?symbol=${encodeURIComponent(selectedSymbol)}`, {
                    signal: controller.signal,
                });

                if (!response.ok) {
                    throw new Error('Failed to fetch Yahoo Finance data');
                }

                const data = (await response.json()) as YahooMarketData;
                setYahooData(data);
                setYahooStatus('idle');
            } catch (error) {
                if ((error as Error).name === 'AbortError') return;
                console.error(error);
                setYahooStatus('error');
            }
        };

        loadYahoo();

        return () => {
            controller.abort();
        };
    }, [selectedSymbol]);

    const availableSymbols = useMemo(() => {
        const set = new Set<string>();
        watchlists.forEach((list) => list.symbols.forEach((symbol) => set.add(symbol)));
        return Array.from(set);
    }, [watchlists]);

    useEffect(() => {
        if (!availableSymbols.length) {
            setWatchlistNews([]);
            return;
        }

        const controller = new AbortController();
        const loadNews = async () => {
            setWatchlistNewsStatus('loading');
            try {
                const response = await fetch(`/api/news?symbols=${encodeURIComponent(availableSymbols.join(','))}`, {
                    signal: controller.signal,
                });
                if (!response.ok) {
                    throw new Error('Failed to fetch watchlist news');
                }
                const data = (await response.json()) as { articles: MarketNewsArticle[] };
                setWatchlistNews(data.articles ?? []);
                setWatchlistNewsStatus('idle');
            } catch (error) {
                if ((error as Error).name === 'AbortError') return;
                console.error(error);
                setWatchlistNewsStatus('error');
            }
        };

        loadNews();

        return () => {
            controller.abort();
        };
    }, [availableSymbols]);

    const sentimentSummary = useMemo(() => {
        const bullish = sentiment?.sentiment?.bullishPercent ?? 0;
        const bearish = sentiment?.sentiment?.bearishPercent ?? 0;
        const neutral = Math.max(0, 100 - bullish - bearish);
        const label = bullish >= bearish + 10 ? 'Bullish' : bearish >= bullish + 10 ? 'Bearish' : 'Neutral';

        return {
            bullish,
            bearish,
            neutral,
            label,
        };
    }, [sentiment]);

    const handleCreateWatchlist = () => {
        const name = watchlistName.trim() || 'My Watchlist';
        const symbols = watchlistSymbols
            .split(',')
            .map((symbol) => symbol.trim().toUpperCase())
            .filter(Boolean);

        if (symbols.length === 0) return;

        startTransition(async () => {
            try {
                const created = await createWatchlistGroup({ name, symbols });
                setWatchlists((prev) => [created, ...prev]);
                setWatchlistName('');
                setWatchlistSymbols('');
                setSelectedSymbol(created.symbols[0] ?? DEFAULT_SYMBOL);
            } catch (error) {
                console.error(error);
            }
        });
    };

    const handleCreateScreener = () => {
        const name = screenerName.trim() || 'Custom Screener';
        const sector = screenerSector.trim() || 'All sectors';

        startTransition(async () => {
            try {
                const created = await createScreener({
                    name,
                    sector,
                    minPrice,
                    maxPrice,
                    minMarketCap,
                    maxMarketCap,
                    sentimentFocus,
                    autoAlertEnabled,
                    autoAlertRule,
                });
                setScreeners((prev) => [created, ...prev]);
                setScreenerName('');
                setScreenerSector('');
                setMinPrice('');
                setMaxPrice('');
                setMinMarketCap('');
                setMaxMarketCap('');
                setSentimentFocus('');
                setAutoAlertEnabled(false);
                setAutoAlertRule('RSI < 30');

                if (autoAlertEnabled && availableSymbols.length) {
                    const parsedRule = autoAlertRule.toLowerCase();
                    const isRsi = parsedRule.includes('rsi');
                    const valueMatch = parsedRule.match(/(\d+(\.\d+)?)/);
                    const thresholdValue = valueMatch ? Number(valueMatch[1]) : 30;
                    const condition = parsedRule.includes('<') || parsedRule.includes('less')
                        ? 'lessThan'
                        : parsedRule.includes('>') || parsedRule.includes('greater')
                          ? 'greaterThan'
                          : 'crossesAbove';

                    await Promise.all(
                        availableSymbols.map((symbolItem) =>
                            createAlertRule({
                                symbol: symbolItem,
                                name: `${name} auto-alert`,
                                kind: 'indicator',
                                indicatorType: isRsi ? 'rsi' : 'macd',
                                indicatorCondition: condition as CreateAlertPayload['indicatorCondition'],
                                indicatorValue: thresholdValue,
                            })
                        )
                    );
                }
            } catch (error) {
                console.error(error);
            }
        });
    };

    const exportScreeners = (format: 'json' | 'csv') => {
        if (!screeners.length) return;
        if (format === 'json') {
            const blob = new Blob([JSON.stringify(screeners, null, 2)], { type: 'application/json' });
            const url = URL.createObjectURL(blob);
            const link = document.createElement('a');
            link.href = url;
            link.download = 'screeners.json';
            link.click();
            URL.revokeObjectURL(url);
            return;
        }
        const headers = ['name', 'sector', 'minPrice', 'maxPrice', 'minMarketCap', 'maxMarketCap', 'sentimentFocus'];
        const rows = screeners.map((screener) =>
            [
                screener.name,
                screener.sector,
                screener.minPrice ?? '',
                screener.maxPrice ?? '',
                screener.minMarketCap ?? '',
                screener.maxMarketCap ?? '',
                screener.sentimentFocus ?? '',
            ]
                .map((value) => `"${String(value).replace(/\"/g, '""')}"`)
                .join(',')
        );
        const csv = [headers.join(','), ...rows].join('\n');
        const blob = new Blob([csv], { type: 'text/csv' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = 'screeners.csv';
        link.click();
        URL.revokeObjectURL(url);
    };

    const handleDeleteWatchlist = (id: string) => {
        startTransition(async () => {
            try {
                await deleteWatchlistGroup(id);
                setWatchlists((prev) => prev.filter((list) => list.id !== id));
            } catch (error) {
                console.error(error);
            }
        });
    };

    const handleDeleteScreener = (id: string) => {
        startTransition(async () => {
            try {
                await deleteScreener(id);
                setScreeners((prev) => prev.filter((list) => list.id !== id));
            } catch (error) {
                console.error(error);
            }
        });
    };

    return (
        <div className="flex flex-col gap-10">
            <header className="space-y-3">
                <h1 className="text-3xl font-semibold text-white">Watchlists & Screeners</h1>
                <p className="text-sm text-gray-400 max-w-3xl">
                    Build custom watchlists and screeners, then track TradingView top stories with sentiment tags tailored
                    to the symbols that matter to you.
                </p>
            </header>

            <section className="grid gap-6 lg:grid-cols-3">
                <div className="rounded-xl border border-gray-700 bg-gray-800 p-6 space-y-3">
                    <h2 className="text-lg font-semibold text-white">Watchlist performance</h2>
                    <p className="text-xs text-gray-400">Summary for the currently selected symbol.</p>
                    <div className="text-sm text-gray-300 space-y-1">
                        <p>Last price: {yahooData?.price ?? 'N/A'}</p>
                        <p>Daily change: {yahooData?.indicators?.changePercent ?? 'N/A'}%</p>
                        <p>Volatility (annualized): {yahooData?.indicators?.volatility ?? 'N/A'}</p>
                    </div>
                </div>
                <div className="rounded-xl border border-gray-700 bg-gray-800 p-6 space-y-3">
                    <h2 className="text-lg font-semibold text-white">Watchlist breadth</h2>
                    <p className="text-xs text-gray-400">Total symbols tracked across watchlists.</p>
                    <div className="text-2xl font-semibold text-teal-300">{availableSymbols.length}</div>
                    <p className="text-xs text-gray-400">Use screeners to expand this list.</p>
                </div>
                <div className="rounded-xl border border-gray-700 bg-gray-800 p-6 space-y-3">
                    <h2 className="text-lg font-semibold text-white">Top sentiment label</h2>
                    <p className="text-xs text-gray-400">From Finnhub sentiment on selected symbol.</p>
                    <div className="text-2xl font-semibold text-white">{sentimentSummary.label}</div>
                    <p className="text-xs text-gray-400">Bullish {sentimentSummary.bullish.toFixed(1)}%</p>
                </div>
            </section>

            <section className="grid gap-6 lg:grid-cols-2">
                <div className="rounded-xl border border-gray-700 bg-gray-800 p-6 space-y-5">
                    <div>
                        <h2 className="text-xl font-semibold text-white">Create a watchlist</h2>
                        <p className="text-sm text-gray-400">Save the tickers you want to monitor in one place.</p>
                    </div>
                    <div className="space-y-4">
                        <div className="space-y-2">
                            <label className="text-sm text-gray-300">Watchlist name</label>
                            <input
                                value={watchlistName}
                                onChange={(event) => setWatchlistName(event.target.value)}
                                placeholder="My growth picks"
                                className="w-full rounded-lg border border-gray-700 bg-gray-900 px-3 py-2 text-sm text-white"
                            />
                        </div>
                        <div className="space-y-2">
                            <label className="text-sm text-gray-300">Symbols (comma separated)</label>
                            <input
                                value={watchlistSymbols}
                                onChange={(event) => setWatchlistSymbols(event.target.value)}
                                placeholder="AAPL, MSFT, NVDA"
                                className="w-full rounded-lg border border-gray-700 bg-gray-900 px-3 py-2 text-sm text-white"
                            />
                        </div>
                        <button
                            type="button"
                            onClick={handleCreateWatchlist}
                            disabled={isPending}
                            className="w-full rounded-lg bg-teal-500 px-4 py-2 text-sm font-semibold text-gray-900 hover:bg-teal-400 disabled:opacity-60"
                        >
                            {isPending ? 'Saving...' : 'Save watchlist'}
                        </button>
                    </div>
                </div>

                <div className="rounded-xl border border-gray-700 bg-gray-800 p-6 space-y-5">
                    <div>
                        <h2 className="text-xl font-semibold text-white">Create a screener</h2>
                        <p className="text-sm text-gray-400">Define the filters that power your next trading idea.</p>
                    </div>
                    <div className="grid gap-4 md:grid-cols-2">
                        <div className="space-y-2 md:col-span-2">
                            <label className="text-sm text-gray-300">Screener name</label>
                            <input
                                value={screenerName}
                                onChange={(event) => setScreenerName(event.target.value)}
                                placeholder="High momentum"
                                className="w-full rounded-lg border border-gray-700 bg-gray-900 px-3 py-2 text-sm text-white"
                            />
                        </div>
                        <div className="space-y-2 md:col-span-2">
                            <label className="text-sm text-gray-300">Sector focus</label>
                            <input
                                value={screenerSector}
                                onChange={(event) => setScreenerSector(event.target.value)}
                                placeholder="Technology"
                                className="w-full rounded-lg border border-gray-700 bg-gray-900 px-3 py-2 text-sm text-white"
                            />
                        </div>
                        <div className="space-y-2">
                            <label className="text-sm text-gray-300">Min price ($)</label>
                            <input
                                value={minPrice}
                                onChange={(event) => setMinPrice(event.target.value)}
                                placeholder="10"
                                className="w-full rounded-lg border border-gray-700 bg-gray-900 px-3 py-2 text-sm text-white"
                            />
                        </div>
                        <div className="space-y-2">
                            <label className="text-sm text-gray-300">Max price ($)</label>
                            <input
                                value={maxPrice}
                                onChange={(event) => setMaxPrice(event.target.value)}
                                placeholder="250"
                                className="w-full rounded-lg border border-gray-700 bg-gray-900 px-3 py-2 text-sm text-white"
                            />
                        </div>
                        <div className="space-y-2">
                            <label className="text-sm text-gray-300">Min market cap ($B)</label>
                            <input
                                value={minMarketCap}
                                onChange={(event) => setMinMarketCap(event.target.value)}
                                placeholder="5"
                                className="w-full rounded-lg border border-gray-700 bg-gray-900 px-3 py-2 text-sm text-white"
                            />
                        </div>
                        <div className="space-y-2">
                            <label className="text-sm text-gray-300">Max market cap ($B)</label>
                            <input
                                value={maxMarketCap}
                                onChange={(event) => setMaxMarketCap(event.target.value)}
                                placeholder="200"
                                className="w-full rounded-lg border border-gray-700 bg-gray-900 px-3 py-2 text-sm text-white"
                            />
                        </div>
                        <div className="space-y-2 md:col-span-2">
                            <label className="text-sm text-gray-300">Sentiment focus</label>
                            <input
                                value={sentimentFocus}
                                onChange={(event) => setSentimentFocus(event.target.value)}
                                placeholder="Bullish headlines"
                                className="w-full rounded-lg border border-gray-700 bg-gray-900 px-3 py-2 text-sm text-white"
                            />
                        </div>
                        <div className="space-y-2 md:col-span-2">
                            <label className="text-sm text-gray-300">Auto-alert rule</label>
                            <div className="flex items-center gap-3">
                                <input
                                    type="checkbox"
                                    checked={autoAlertEnabled}
                                    onChange={(event) => setAutoAlertEnabled(event.target.checked)}
                                    className="h-4 w-4"
                                />
                                <input
                                    value={autoAlertRule}
                                    onChange={(event) => setAutoAlertRule(event.target.value)}
                                    placeholder="RSI < 30"
                                    className="flex-1 rounded-lg border border-gray-700 bg-gray-900 px-3 py-2 text-sm text-white"
                                />
                            </div>
                        </div>
                    </div>
                    <button
                        type="button"
                        onClick={handleCreateScreener}
                        disabled={isPending}
                        className="w-full rounded-lg bg-teal-500 px-4 py-2 text-sm font-semibold text-gray-900 hover:bg-teal-400 disabled:opacity-60"
                    >
                        {isPending ? 'Saving...' : 'Save screener'}
                    </button>
                </div>
            </section>

            <section className="grid gap-6 lg:grid-cols-2">
                <div className="rounded-xl border border-gray-700 bg-gray-800 p-6 space-y-4">
                    <div className="flex items-center justify-between">
                        <h2 className="text-xl font-semibold text-white">Saved watchlists</h2>
                        <span className="text-xs text-gray-400">{watchlists.length} saved</span>
                    </div>
                    {watchlists.length === 0 ? (
                        <p className="text-sm text-gray-500">No watchlists yet. Save one to quickly revisit top symbols.</p>
                    ) : (
                        <div className="space-y-4">
                            {watchlists.map((list) => (
                                <div key={list.id} className="rounded-lg border border-gray-700 bg-gray-900 p-4">
                                    <div className="flex flex-wrap items-start justify-between gap-3">
                                        <div>
                                            <h3 className="text-base font-semibold text-white">{list.name}</h3>
                                            <p className="text-xs text-gray-500">
                                                Added {new Date(list.createdAt).toLocaleDateString()}
                                            </p>
                                        </div>
                                        <button
                                            onClick={() => handleDeleteWatchlist(list.id)}
                                            className="text-xs text-red-400 hover:text-red-300"
                                            type="button"
                                            disabled={isPending}
                                        >
                                            Remove
                                        </button>
                                    </div>
                                    <div className="mt-3 flex flex-wrap gap-2">
                                        {list.symbols.map((symbol) => (
                                            <button
                                                key={symbol}
                                                onClick={() => setSelectedSymbol(symbol)}
                                                className={`rounded-full border px-3 py-1 text-xs font-semibold transition ${
                                                    selectedSymbol === symbol
                                                        ? 'border-teal-400 bg-teal-500/10 text-teal-300'
                                                        : 'border-gray-700 text-gray-300 hover:border-teal-400'
                                                }`}
                                                type="button"
                                            >
                                                {symbol}
                                            </button>
                                        ))}
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </div>

                <div className="rounded-xl border border-gray-700 bg-gray-800 p-6 space-y-4">
                    <div className="flex items-center justify-between">
                        <div>
                            <h2 className="text-xl font-semibold text-white">Saved screeners</h2>
                            <span className="text-xs text-gray-400">{screeners.length} saved</span>
                        </div>
                        <div className="flex items-center gap-2">
                            <button
                                type="button"
                                onClick={() => exportScreeners('json')}
                                className="rounded-md border border-gray-700 px-3 py-1 text-xs text-gray-200 hover:border-teal-400"
                            >
                                Export JSON
                            </button>
                            <button
                                type="button"
                                onClick={() => exportScreeners('csv')}
                                className="rounded-md border border-gray-700 px-3 py-1 text-xs text-gray-200 hover:border-teal-400"
                            >
                                Export CSV
                            </button>
                        </div>
                    </div>
                    {screeners.length === 0 ? (
                        <p className="text-sm text-gray-500">No screeners yet. Save filters to reuse them later.</p>
                    ) : (
                        <div className="space-y-4">
                            {screeners.map((screener) => (
                                <div key={screener.id} className="rounded-lg border border-gray-700 bg-gray-900 p-4">
                                    <div className="flex items-start justify-between gap-3">
                                        <div>
                                            <h3 className="text-base font-semibold text-white">{screener.name}</h3>
                                            <p className="text-xs text-gray-500">
                                                {screener.sector} • {new Date(screener.createdAt).toLocaleDateString()}
                                            </p>
                                        </div>
                                        <button
                                            onClick={() => handleDeleteScreener(screener.id)}
                                            className="text-xs text-red-400 hover:text-red-300"
                                            type="button"
                                            disabled={isPending}
                                        >
                                            Remove
                                        </button>
                                    </div>
                                    <div className="mt-3 grid gap-2 text-xs text-gray-300 md:grid-cols-2">
                                        <span>Price: {screener.minPrice || 'Any'} - {screener.maxPrice || 'Any'}</span>
                                        <span>Market cap: {screener.minMarketCap || 'Any'} - {screener.maxMarketCap || 'Any'}</span>
                                        <span>Sentiment: {screener.sentimentFocus || 'Any'}</span>
                                        <span>
                                            Auto-alerts: {screener.autoAlertEnabled ? screener.autoAlertRule || 'On' : 'Off'}
                                        </span>
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            </section>

            <section className="rounded-xl border border-gray-700 bg-gray-800 p-6 space-y-4">
                <div>
                    <h2 className="text-xl font-semibold text-white">Watchlist news & sentiment feed</h2>
                    <p className="text-sm text-gray-400">
                        Consolidated headlines for symbols in your watchlists, with sentiment tags from Finnhub.
                    </p>
                </div>
                {watchlistNewsStatus === 'loading' ? (
                    <p className="text-sm text-gray-500">Loading watchlist news...</p>
                ) : watchlistNewsStatus === 'error' ? (
                    <p className="text-sm text-red-400">Unable to load watchlist news.</p>
                ) : watchlistNews.length === 0 ? (
                    <p className="text-sm text-gray-500">No watchlist news available yet.</p>
                ) : (
                    <div className="grid gap-4 md:grid-cols-2">
                        {watchlistNews.map((article) => (
                            <a
                                key={article.id}
                                href={article.url}
                                target="_blank"
                                rel="noreferrer"
                                className="rounded-lg border border-gray-700 bg-gray-900 p-4 hover:border-teal-400 transition"
                            >
                                <div className="flex items-center justify-between text-xs text-gray-400">
                                    <span>{article.source}</span>
                                    <span>{article.related || 'Market'}</span>
                                </div>
                                <h3 className="mt-2 text-sm font-semibold text-white">{article.headline}</h3>
                                <p className="mt-2 text-xs text-gray-400">{article.summary}</p>
                            </a>
                        ))}
                    </div>
                )}
            </section>

            <section className="grid gap-6 xl:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
                <div className="rounded-xl border border-gray-700 bg-gray-800 p-4">
                    <div className="flex flex-wrap items-center justify-between gap-3 px-2 pb-4">
                        <div>
                            <h2 className="text-xl font-semibold text-white">Top stories by symbol</h2>
                            <p className="text-sm text-gray-400">TradingView headlines filtered to your selected stock.</p>
                        </div>
                        <div className="flex items-center gap-2">
                            <label className="text-xs uppercase tracking-wide text-gray-500">Symbol</label>
                            <input
                                list="symbol-options"
                                value={selectedSymbol}
                                onChange={(event) => setSelectedSymbol(event.target.value.toUpperCase())}
                                className="w-28 rounded-md border border-gray-700 bg-gray-900 px-2 py-1 text-sm text-white"
                            />
                            <datalist id="symbol-options">
                                {availableSymbols.map((symbol) => (
                                    <option key={symbol} value={symbol} />
                                ))}
                            </datalist>
                        </div>
                    </div>
                    <TradingViewWidget
                        scriptUrl="https://s3.tradingview.com/external-embedding/embed-widget-timeline.js"
                        config={SYMBOL_TOP_STORIES_WIDGET_CONFIG(selectedSymbol || DEFAULT_SYMBOL)}
                        height={520}
                    />
                </div>

                <div className="rounded-xl border border-gray-700 bg-gray-800 p-6 space-y-4">
                    <div>
                        <h2 className="text-xl font-semibold text-white">News sentiment tags</h2>
                        <p className="text-sm text-gray-400">Bullish/bearish balance from Finnhub sentiment data.</p>
                    </div>
                    {sentimentStatus === 'loading' ? (
                        <p className="text-sm text-gray-500">Loading sentiment for {selectedSymbol}...</p>
                    ) : sentimentStatus === 'error' ? (
                        <p className="text-sm text-red-400">Unable to load sentiment right now.</p>
                    ) : (
                        <div className="space-y-4">
                            <div className="flex flex-wrap gap-2">
                                <span className="rounded-full bg-gray-900 px-3 py-1 text-xs font-semibold text-gray-300">
                                    {sentimentSummary.label}
                                </span>
                                <span className="rounded-full bg-green-500/10 px-3 py-1 text-xs font-semibold text-green-300">
                                    Bullish {sentimentSummary.bullish.toFixed(1)}%
                                </span>
                                <span className="rounded-full bg-red-500/10 px-3 py-1 text-xs font-semibold text-red-300">
                                    Bearish {sentimentSummary.bearish.toFixed(1)}%
                                </span>
                                <span className="rounded-full bg-gray-700/40 px-3 py-1 text-xs font-semibold text-gray-200">
                                    Neutral {sentimentSummary.neutral.toFixed(1)}%
                                </span>
                            </div>
                            <div className="space-y-2 text-sm text-gray-300">
                                <p>Company news score: {sentiment?.companyNewsScore?.toFixed(2) ?? 'N/A'}</p>
                                <p>Sector news score: {sentiment?.sectorAverageNewsScore?.toFixed(2) ?? 'N/A'}</p>
                                <p>Sector bullish avg: {sentiment?.sectorAverageBullishPercent?.toFixed(1) ?? 'N/A'}%</p>
                                <p>
                                    Buzz: {sentiment?.buzz?.articlesInLastWeek ?? 'N/A'} stories in the last week
                                    (avg {sentiment?.buzz?.weeklyAverage ?? 'N/A'}).
                                </p>
                            </div>
                        </div>
                    )}
                </div>
            </section>

            <section className="grid gap-6 lg:grid-cols-2">
                <div className="rounded-xl border border-gray-700 bg-gray-800 p-6 space-y-4">
                    <div>
                        <h2 className="text-xl font-semibold text-white">Options & earnings insights</h2>
                        <p className="text-sm text-gray-400">
                            Powered by Yahoo Finance data. Metrics refresh when you switch symbols.
                        </p>
                    </div>
                    {yahooStatus === 'loading' ? (
                        <p className="text-sm text-gray-500">Loading Yahoo Finance data...</p>
                    ) : yahooStatus === 'error' ? (
                        <p className="text-sm text-red-400">Unable to load Yahoo Finance data right now.</p>
                    ) : (
                        <div className="grid gap-3 text-sm text-gray-300">
                            <div className="rounded-lg border border-gray-700 bg-gray-900 p-4 space-y-2">
                                <h3 className="text-base font-semibold text-white">Options chain & implied volatility</h3>
                                <p className="text-xs text-gray-400">
                                    ATM IV:{' '}
                                    {yahooData?.options?.atmImpliedVolatility !== null &&
                                    yahooData?.options?.atmImpliedVolatility !== undefined
                                        ? `${(yahooData.options.atmImpliedVolatility * 100).toFixed(2)}%`
                                        : 'N/A'}
                                </p>
                                {yahooData?.options?.chain?.length ? (
                                    <div className="grid gap-2 text-xs">
                                        {yahooData.options.chain.slice(0, 6).map((row) => (
                                            <div
                                                key={row.strike}
                                                className="flex flex-wrap items-center justify-between gap-2"
                                            >
                                                <span className="text-gray-200">Strike {row.strike}</span>
                                                <span className="text-green-300">
                                                    Call IV {row.callIv !== null ? (row.callIv * 100).toFixed(2) : 'N/A'}%
                                                </span>
                                                <span className="text-red-300">
                                                    Put IV {row.putIv !== null ? (row.putIv * 100).toFixed(2) : 'N/A'}%
                                                </span>
                                                <span className="text-gray-400">
                                                    OI {row.callOpenInterest ?? '—'} / {row.putOpenInterest ?? '—'}
                                                </span>
                                            </div>
                                        ))}
                                    </div>
                                ) : (
                                    <p className="text-xs text-gray-500">No options chain available.</p>
                                )}
                            </div>
                            <div className="rounded-lg border border-gray-700 bg-gray-900 p-4 space-y-2">
                                <h3 className="text-base font-semibold text-white">Earnings calendar & estimated move</h3>
                                <p className="text-xs text-gray-400">
                                    Next earnings: {yahooData?.earnings?.nextEarningsDate ?? 'N/A'}
                                </p>
                                <p className="text-xs text-gray-400">
                                    Consensus estimate: {yahooData?.earnings?.consensusEstimate ?? 'N/A'}
                                </p>
                                <p className="text-xs text-gray-400">
                                    Estimated move:{' '}
                                    {yahooData?.earnings?.estimatedMove !== null &&
                                    yahooData?.earnings?.estimatedMove !== undefined
                                        ? `±$${yahooData.earnings.estimatedMove.toFixed(2)}`
                                        : 'N/A'}
                                </p>
                            </div>
                        </div>
                    )}
                </div>

                <div className="rounded-xl border border-gray-700 bg-gray-800 p-6 space-y-4">
                    <div>
                        <h2 className="text-xl font-semibold text-white">Technical signals & backtesting</h2>
                        <p className="text-sm text-gray-400">
                            Signals derived from Yahoo Finance price history.
                        </p>
                    </div>
                    {yahooStatus === 'loading' ? (
                        <p className="text-sm text-gray-500">Loading indicators and backtests...</p>
                    ) : yahooStatus === 'error' ? (
                        <p className="text-sm text-red-400">Unable to load indicators right now.</p>
                    ) : (
                        <div className="grid gap-3 text-sm text-gray-300">
                            <div className="rounded-lg border border-gray-700 bg-gray-900 p-4 space-y-2">
                                <h3 className="text-base font-semibold text-white">Indicators (RSI, MACD, VWAP)</h3>
                                <p className="text-xs text-gray-400">
                                    RSI (14): {yahooData?.indicators?.rsi ?? 'N/A'}
                                </p>
                                <p className="text-xs text-gray-400">
                                    MACD: {yahooData?.indicators?.macd?.macd ?? 'N/A'} | Signal:{' '}
                                    {yahooData?.indicators?.macd?.signal ?? 'N/A'} | Histogram:{' '}
                                    {yahooData?.indicators?.macd?.histogram ?? 'N/A'}
                                </p>
                                <p className="text-xs text-gray-400">VWAP: {yahooData?.indicators?.vwap ?? 'N/A'}</p>
                            </div>
                            <div className="rounded-lg border border-gray-700 bg-gray-900 p-4 space-y-2">
                                <h3 className="text-base font-semibold text-white">Backtesting simple strategies</h3>
                                {yahooData?.backtest ? (
                                    <>
                                        <p className="text-xs text-gray-400">
                                            Buy & Hold: {yahooData.backtest.buyHoldReturn ?? 'N/A'}%
                                        </p>
                                        <p className="text-xs text-gray-400">
                                            SMA 20/50: {yahooData.backtest.smaReturn ?? 'N/A'}%
                                        </p>
                                        <p className="text-xs text-gray-400">
                                            Momentum 20D: {yahooData.backtest.momentumReturn ?? 'N/A'}%
                                        </p>
                                    </>
                                ) : (
                                    <p className="text-xs text-gray-500">Not enough history to backtest.</p>
                                )}
                            </div>
                        </div>
                    )}
                </div>
            </section>
        </div>
    );
};

export default WatchlistClient;
