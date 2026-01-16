import { NextResponse } from 'next/server';

const YAHOO_BASE_URL = 'https://query1.finance.yahoo.com';

const fetchYahooJson = async <T,>(url: string): Promise<T> => {
    const response = await fetch(url, { cache: 'no-store' });
    if (!response.ok) {
        const text = await response.text().catch(() => '');
        throw new Error(`Yahoo request failed: ${response.status} ${text}`);
    }
    return (await response.json()) as T;
};

const round = (value: number | null | undefined, digits = 2) => {
    if (value === null || value === undefined || Number.isNaN(value)) return null;
    const factor = Math.pow(10, digits);
    return Math.round(value * factor) / factor;
};

const calculateSma = (values: number[], window: number) => {
    if (values.length < window) return [] as number[];
    const result: number[] = [];
    for (let i = 0; i <= values.length - window; i += 1) {
        const slice = values.slice(i, i + window);
        const avg = slice.reduce((sum, val) => sum + val, 0) / window;
        result.push(avg);
    }
    return result;
};

const calculateEma = (values: number[], window: number) => {
    if (values.length < window) return [] as number[];
    const k = 2 / (window + 1);
    const result: number[] = [];
    let ema = values.slice(0, window).reduce((sum, val) => sum + val, 0) / window;
    result.push(ema);
    for (let i = window; i < values.length; i += 1) {
        ema = values[i] * k + ema * (1 - k);
        result.push(ema);
    }
    return result;
};

const calculateRsi = (values: number[], period = 14) => {
    if (values.length < period + 1) return null;
    const recent = values.slice(-1 * (period + 1));
    let gains = 0;
    let losses = 0;
    for (let i = 1; i < recent.length; i += 1) {
        const delta = recent[i] - recent[i - 1];
        if (delta >= 0) {
            gains += delta;
        } else {
            losses += Math.abs(delta);
        }
    }
    const averageGain = gains / period;
    const averageLoss = losses / period;
    if (averageLoss === 0) return 100;
    const rs = averageGain / averageLoss;
    return 100 - 100 / (1 + rs);
};

const calculateMacd = (values: number[]) => {
    const ema12 = calculateEma(values, 12);
    const ema26 = calculateEma(values, 26);
    if (ema12.length === 0 || ema26.length === 0) return null;
    const offset = ema12.length - ema26.length;
    const macdSeries = ema26.map((value, index) => ema12[index + offset] - value);
    const signalSeries = calculateEma(macdSeries, 9);
    if (signalSeries.length === 0) return null;
    const macd = macdSeries[macdSeries.length - 1];
    const signal = signalSeries[signalSeries.length - 1];
    return { macd, signal, histogram: macd - signal };
};

const calculateVwap = (highs: number[], lows: number[], closes: number[], volumes: number[]) => {
    if (!highs.length || highs.length !== volumes.length) return null;
    let cumulativeValue = 0;
    let cumulativeVolume = 0;
    for (let i = 0; i < highs.length; i += 1) {
        const typicalPrice = (highs[i] + lows[i] + closes[i]) / 3;
        cumulativeValue += typicalPrice * volumes[i];
        cumulativeVolume += volumes[i];
    }
    if (cumulativeVolume === 0) return null;
    return cumulativeValue / cumulativeVolume;
};

const calculateStrategyReturns = (closes: number[]) => {
    if (closes.length < 60) return null;
    const sma20 = calculateSma(closes, 20);
    const sma50 = calculateSma(closes, 50);
    const startIndex = closes.length - sma50.length;
    let smaReturn = 1;
    let momentumReturn = 1;

    for (let i = startIndex + 1; i < closes.length; i += 1) {
        const priceToday = closes[i];
        const priceYesterday = closes[i - 1];
        const dailyReturn = priceToday / priceYesterday;
        const smaIndex = i - (startIndex + 1);
        const smaFast = sma20[smaIndex + (sma20.length - sma50.length)] ?? sma20[sma20.length - 1];
        const smaSlow = sma50[smaIndex] ?? sma50[sma50.length - 1];
        const inSmaPosition = smaFast > smaSlow;
        if (inSmaPosition) {
            smaReturn *= dailyReturn;
        }

        const lookback = 20;
        const momentumIndex = i - lookback;
        const momentumSignal = momentumIndex >= 0 ? closes[i] / closes[momentumIndex] - 1 : 0;
        if (momentumSignal > 0) {
            momentumReturn *= dailyReturn;
        }
    }

    const buyHoldReturn = closes[closes.length - 1] / closes[0];

    return {
        buyHoldReturn,
        smaReturn,
        momentumReturn,
    };
};

const calculateVolatility = (closes: number[]) => {
    if (closes.length < 2) return null;
    const returns: number[] = [];
    for (let i = 1; i < closes.length; i += 1) {
        returns.push(Math.log(closes[i] / closes[i - 1]));
    }
    const avg = returns.reduce((sum, val) => sum + val, 0) / returns.length;
    const variance = returns.reduce((sum, val) => sum + Math.pow(val - avg, 2), 0) / returns.length;
    return Math.sqrt(variance) * Math.sqrt(252);
};

export async function GET(request: Request) {
    const { searchParams } = new URL(request.url);
    const symbol = (searchParams.get('symbol') || '').trim().toUpperCase();

    if (!symbol) {
        return NextResponse.json({ error: 'Symbol is required.' }, { status: 400 });
    }

    try {
        const [optionsData, quoteData, calendarData, chartData] = await Promise.all([
            fetchYahooJson<any>(`${YAHOO_BASE_URL}/v7/finance/options/${encodeURIComponent(symbol)}`),
            fetchYahooJson<any>(`${YAHOO_BASE_URL}/v7/finance/quote?symbols=${encodeURIComponent(symbol)}`),
            fetchYahooJson<any>(
                `${YAHOO_BASE_URL}/v10/finance/quoteSummary/${encodeURIComponent(symbol)}?modules=calendarEvents,earningsTrend`
            ),
            fetchYahooJson<any>(
                `${YAHOO_BASE_URL}/v8/finance/chart/${encodeURIComponent(symbol)}?interval=1d&range=6mo`
            ),
        ]);

        const quote = quoteData?.quoteResponse?.result?.[0];
        const regularPrice = quote?.regularMarketPrice ?? null;

        const optionResult = optionsData?.optionChain?.result?.[0];
        const expirationDates: number[] = optionResult?.expirationDates ?? [];
        const nearestExpiration = expirationDates[0] ?? null;
        const optionChain = optionResult?.options?.[0] ?? null;
        const calls = optionChain?.calls ?? [];
        const puts = optionChain?.puts ?? [];

        let atmIv = null as number | null;
        let optionRows: Array<{
            strike: number;
            callIv: number | null;
            putIv: number | null;
            callOpenInterest: number | null;
            putOpenInterest: number | null;
            callBid: number | null;
            callAsk: number | null;
            putBid: number | null;
            putAsk: number | null;
        }> = [];

        if (regularPrice && calls.length && puts.length) {
            const strikes = Array.from(new Set([...calls.map((c: any) => c.strike), ...puts.map((p: any) => p.strike)])).sort(
                (a, b) => a - b
            );
            const closestStrike = strikes.reduce((prev, curr) =>
                Math.abs(curr - regularPrice) < Math.abs(prev - regularPrice) ? curr : prev
            );

            const callAtm = calls.find((c: any) => c.strike === closestStrike);
            const putAtm = puts.find((p: any) => p.strike === closestStrike);
            atmIv = round(callAtm?.impliedVolatility ?? putAtm?.impliedVolatility ?? null, 4);

            const nearbyStrikes = strikes
                .filter((strike) => Math.abs(strike - closestStrike) <= closestStrike * 0.15)
                .slice(0, 10);

            optionRows = nearbyStrikes.map((strike) => {
                const call = calls.find((c: any) => c.strike === strike);
                const put = puts.find((p: any) => p.strike === strike);
                return {
                    strike,
                    callIv: round(call?.impliedVolatility ?? null, 4),
                    putIv: round(put?.impliedVolatility ?? null, 4),
                    callOpenInterest: call?.openInterest ?? null,
                    putOpenInterest: put?.openInterest ?? null,
                    callBid: round(call?.bid ?? null, 2),
                    callAsk: round(call?.ask ?? null, 2),
                    putBid: round(put?.bid ?? null, 2),
                    putAsk: round(put?.ask ?? null, 2),
                };
            });
        }

        const calendarEvents = calendarData?.quoteSummary?.result?.[0]?.calendarEvents ?? null;
        const earningsDate = calendarEvents?.earnings?.earningsDate?.[0]?.fmt ?? null;
        const earningsEstimate = calendarEvents?.earnings?.earningsAverage?.fmt ?? null;

        const chartResult = chartData?.chart?.result?.[0];
        const timestamps: number[] = chartResult?.timestamp ?? [];
        const indicators = chartResult?.indicators?.quote?.[0] ?? {};
        const closes: number[] = (indicators?.close ?? []).filter((v: number | null) => v !== null) as number[];
        const highs: number[] = (indicators?.high ?? []).filter((v: number | null) => v !== null) as number[];
        const lows: number[] = (indicators?.low ?? []).filter((v: number | null) => v !== null) as number[];
        const volumes: number[] = (indicators?.volume ?? []).filter((v: number | null) => v !== null) as number[];

        const rsi = round(calculateRsi(closes), 2);
        const macd = calculateMacd(closes);
        const vwap = round(calculateVwap(highs, lows, closes, volumes), 2);
        const volatility = round(calculateVolatility(closes), 4);
        const lastClose = closes[closes.length - 1] ?? null;
        const prevClose = closes[closes.length - 2] ?? null;
        const changePercent =
            lastClose && prevClose ? round(((lastClose - prevClose) / prevClose) * 100, 2) : null;

        const strategies = calculateStrategyReturns(closes);

        let estimatedMove = null as number | null;
        if (regularPrice && atmIv && nearestExpiration && timestamps.length) {
            const now = Date.now();
            const expiryMs = nearestExpiration * 1000;
            const daysToExpiry = Math.max(1, Math.ceil((expiryMs - now) / (1000 * 60 * 60 * 24)));
            const move = regularPrice * atmIv * Math.sqrt(daysToExpiry / 365);
            estimatedMove = round(move, 2);
        }

        return NextResponse.json({
            symbol,
            price: round(regularPrice, 2),
            options: {
                nearestExpiration,
                atmImpliedVolatility: atmIv,
                chain: optionRows,
            },
            earnings: {
                nextEarningsDate: earningsDate,
                consensusEstimate: earningsEstimate,
                estimatedMove,
            },
            indicators: {
                rsi,
                macd: macd
                    ? {
                          macd: round(macd.macd, 4),
                          signal: round(macd.signal, 4),
                          histogram: round(macd.histogram, 4),
                      }
                    : null,
                vwap,
                volatility,
                changePercent,
            },
            backtest: strategies
                ? {
                      buyHoldReturn: round((strategies.buyHoldReturn - 1) * 100, 2),
                      smaReturn: round((strategies.smaReturn - 1) * 100, 2),
                      momentumReturn: round((strategies.momentumReturn - 1) * 100, 2),
                  }
                : null,
        });
    } catch (error) {
        console.error(error);
        return NextResponse.json({ error: 'Failed to fetch Yahoo Finance data.' }, { status: 500 });
    }
}
