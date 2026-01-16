'use server';

import { headers } from 'next/headers';
import { revalidatePath } from 'next/cache';
import { connectToDatabase } from '@/database/mongoose';
import { Screener } from '@/database/models/screener.model';
import { auth } from '@/lib/better-auth/auth';

const requireUserId = async () => {
    const session = await auth.api.getSession({ headers: await headers() });
    if (!session?.user?.id) {
        throw new Error('Unauthorized');
    }
    return session.user.id;
};

export const getScreenersByUserId = async (userId: string): Promise<ScreenerSummary[]> => {
    if (!userId) return [];
    await connectToDatabase();
    const items = await Screener.find({ userId }).sort({ createdAt: -1 }).lean();

    return items.map((item) => ({
        id: String(item._id),
        name: item.name,
        sector: item.sector,
        minPrice: item.minPrice,
        maxPrice: item.maxPrice,
        minMarketCap: item.minMarketCap,
        maxMarketCap: item.maxMarketCap,
        sentimentFocus: item.sentimentFocus,
        autoAlertEnabled: item.autoAlertEnabled,
        autoAlertRule: item.autoAlertRule,
        createdAt: item.createdAt ? new Date(item.createdAt).toISOString() : new Date().toISOString(),
    }));
};

export const createScreener = async (payload: CreateScreenerPayload) => {
    const userId = await requireUserId();
    const name = payload.name.trim();
    const sector = payload.sector.trim();

    if (!name || !sector) {
        throw new Error('Screener name and sector are required');
    }

    await connectToDatabase();
    const created = await Screener.create({
        userId,
        name,
        sector,
        minPrice: payload.minPrice?.trim(),
        maxPrice: payload.maxPrice?.trim(),
        minMarketCap: payload.minMarketCap?.trim(),
        maxMarketCap: payload.maxMarketCap?.trim(),
        sentimentFocus: payload.sentimentFocus?.trim(),
        autoAlertEnabled: payload.autoAlertEnabled ?? false,
        autoAlertRule: payload.autoAlertRule?.trim(),
    });

    revalidatePath('/watchlist');

    return {
        id: String(created._id),
        name: created.name,
        sector: created.sector,
        minPrice: created.minPrice,
        maxPrice: created.maxPrice,
        minMarketCap: created.minMarketCap,
        maxMarketCap: created.maxMarketCap,
        sentimentFocus: created.sentimentFocus,
        autoAlertEnabled: created.autoAlertEnabled,
        autoAlertRule: created.autoAlertRule,
        createdAt: created.createdAt.toISOString(),
    } satisfies ScreenerSummary;
};

export const deleteScreener = async (screenerId: string) => {
    const userId = await requireUserId();
    if (!screenerId) return;

    await connectToDatabase();
    await Screener.deleteOne({ _id: screenerId, userId });

    revalidatePath('/watchlist');
};
