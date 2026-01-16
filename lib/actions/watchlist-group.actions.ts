'use server';

import { headers } from 'next/headers';
import { revalidatePath } from 'next/cache';
import { connectToDatabase } from '@/database/mongoose';
import { WatchlistGroup } from '@/database/models/watchlist-group.model';
import { auth } from '@/lib/better-auth/auth';

const requireUserId = async () => {
    const session = await auth.api.getSession({ headers: await headers() });
    if (!session?.user?.id) {
        throw new Error('Unauthorized');
    }
    return session.user.id;
};

export const getWatchlistGroupsByUserId = async (userId: string): Promise<WatchlistGroupSummary[]> => {
    if (!userId) return [];
    await connectToDatabase();
    const items = await WatchlistGroup.find({ userId }).sort({ createdAt: -1 }).lean();

    return items.map((item) => ({
        id: String(item._id),
        name: item.name,
        symbols: item.symbols || [],
        createdAt: item.createdAt ? new Date(item.createdAt).toISOString() : new Date().toISOString(),
    }));
};

export const createWatchlistGroup = async (payload: CreateWatchlistGroupPayload) => {
    const userId = await requireUserId();
    const name = payload.name.trim();
    const symbols = payload.symbols
        .map((symbol) => symbol.trim().toUpperCase())
        .filter(Boolean);

    if (!name || symbols.length === 0) {
        throw new Error('Watchlist name and symbols are required');
    }

    await connectToDatabase();
    const created = await WatchlistGroup.create({ userId, name, symbols });

    revalidatePath('/watchlist');

    return {
        id: String(created._id),
        name: created.name,
        symbols: created.symbols,
        createdAt: created.createdAt.toISOString(),
    } satisfies WatchlistGroupSummary;
};

export const deleteWatchlistGroup = async (watchlistId: string) => {
    const userId = await requireUserId();
    if (!watchlistId) return;

    await connectToDatabase();
    await WatchlistGroup.deleteOne({ _id: watchlistId, userId });

    revalidatePath('/watchlist');
};
