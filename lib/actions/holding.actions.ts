'use server';

import { headers } from 'next/headers';
import { revalidatePath } from 'next/cache';
import { connectToDatabase } from '@/database/mongoose';
import { Holding } from '@/database/models/holding.model';
import { auth } from '@/lib/better-auth/auth';

const requireUserId = async () => {
    const session = await auth.api.getSession({ headers: await headers() });
    if (!session?.user?.id) {
        throw new Error('Unauthorized');
    }
    return session.user.id;
};

export const getHoldingsByUserId = async (userId: string): Promise<HoldingSummary[]> => {
    if (!userId) return [];
    await connectToDatabase();
    const items = await Holding.find({ userId }).sort({ createdAt: -1 }).lean();

    return items.map((item) => ({
        id: String(item._id),
        symbol: item.symbol,
        shares: item.shares,
        costBasis: item.costBasis,
        createdAt: item.createdAt ? new Date(item.createdAt).toISOString() : new Date().toISOString(),
    }));
};

export const createHolding = async (payload: CreateHoldingPayload) => {
    const userId = await requireUserId();

    if (!payload.symbol || !payload.shares || !payload.costBasis) {
        throw new Error('Holding requires symbol, shares, and cost basis');
    }

    await connectToDatabase();
    const created = await Holding.create({
        userId,
        symbol: payload.symbol.trim().toUpperCase(),
        shares: payload.shares,
        costBasis: payload.costBasis,
    });

    revalidatePath('/portfolio');

    return {
        id: String(created._id),
        symbol: created.symbol,
        shares: created.shares,
        costBasis: created.costBasis,
        createdAt: created.createdAt.toISOString(),
    } satisfies HoldingSummary;
};

export const deleteHolding = async (holdingId: string) => {
    const userId = await requireUserId();
    if (!holdingId) return;

    await connectToDatabase();
    await Holding.deleteOne({ _id: holdingId, userId });

    revalidatePath('/portfolio');
};
