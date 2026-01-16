import { NextResponse } from 'next/server';
import { getNews } from '@/lib/actions/finnhub.actions';

export async function GET(request: Request) {
    const { searchParams } = new URL(request.url);
    const symbolsParam = (searchParams.get('symbols') || '').trim();
    const symbols = symbolsParam
        ? symbolsParam
              .split(',')
              .map((symbol) => symbol.trim().toUpperCase())
              .filter(Boolean)
        : [];

    try {
        const articles = await getNews(symbols.length ? symbols : undefined);
        return NextResponse.json({ articles });
    } catch (error) {
        console.error(error);
        return NextResponse.json({ error: 'Failed to fetch news.' }, { status: 500 });
    }
}
