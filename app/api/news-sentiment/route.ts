import { NextResponse } from 'next/server';

const FINNHUB_BASE_URL = 'https://finnhub.io/api/v1';

export async function GET(request: Request) {
    const { searchParams } = new URL(request.url);
    const symbol = (searchParams.get('symbol') || '').trim().toUpperCase();

    if (!symbol) {
        return NextResponse.json({ error: 'Symbol is required.' }, { status: 400 });
    }

    const token = process.env.NEXT_PUBLIC_FINNHUB_API_KEY ?? '';
    if (!token) {
        return NextResponse.json({ error: 'Finnhub API key is not configured.' }, { status: 500 });
    }

    const url = `${FINNHUB_BASE_URL}/news-sentiment?symbol=${encodeURIComponent(symbol)}&token=${token}`;
    const response = await fetch(url, { cache: 'no-store' });

    if (!response.ok) {
        const text = await response.text().catch(() => '');
        return NextResponse.json({ error: `Failed to fetch sentiment: ${text}` }, { status: response.status });
    }

    const data = await response.json();
    return NextResponse.json({ symbol, ...data });
}
