'use server';

import { headers } from 'next/headers';
import { revalidatePath } from 'next/cache';
import { connectToDatabase } from '@/database/mongoose';
import { Alert } from '@/database/models/alert.model';
import { auth } from '@/lib/better-auth/auth';

const requireUserId = async () => {
    const session = await auth.api.getSession({ headers: await headers() });
    if (!session?.user?.id) {
        throw new Error('Unauthorized');
    }
    return session.user.id;
};

export const getAlertsByUserId = async (userId: string): Promise<AlertSummary[]> => {
    if (!userId) return [];
    await connectToDatabase();
    const items = await Alert.find({ userId }).sort({ createdAt: -1 }).lean();

    return items.map((item) => ({
        id: String(item._id),
        symbol: item.symbol,
        name: item.name,
        kind: item.kind,
        direction: item.direction,
        threshold: item.threshold,
        indicatorType: item.indicatorType,
        indicatorCondition: item.indicatorCondition,
        indicatorValue: item.indicatorValue,
        active: Boolean(item.active),
        createdAt: item.createdAt ? new Date(item.createdAt).toISOString() : new Date().toISOString(),
    }));
};

export const createAlertRule = async (payload: CreateAlertPayload) => {
    const userId = await requireUserId();

    if (!payload.symbol || !payload.name || !payload.kind) {
        throw new Error('Alert requires symbol, name, and type');
    }

    await connectToDatabase();

    const created = await Alert.create({
        userId,
        symbol: payload.symbol.trim().toUpperCase(),
        name: payload.name.trim(),
        kind: payload.kind,
        direction: payload.direction,
        threshold: payload.threshold,
        indicatorType: payload.indicatorType,
        indicatorCondition: payload.indicatorCondition,
        indicatorValue: payload.indicatorValue,
        active: payload.active ?? true,
    });

    revalidatePath('/alerts');

    return {
        id: String(created._id),
        symbol: created.symbol,
        name: created.name,
        kind: created.kind,
        direction: created.direction,
        threshold: created.threshold,
        indicatorType: created.indicatorType,
        indicatorCondition: created.indicatorCondition,
        indicatorValue: created.indicatorValue,
        active: created.active,
        createdAt: created.createdAt.toISOString(),
    } satisfies AlertSummary;
};

export const toggleAlertRule = async (alertId: string, active: boolean) => {
    const userId = await requireUserId();
    if (!alertId) return;

    await connectToDatabase();
    await Alert.updateOne({ _id: alertId, userId }, { active });

    revalidatePath('/alerts');
};

export const deleteAlertRule = async (alertId: string) => {
    const userId = await requireUserId();
    if (!alertId) return;

    await connectToDatabase();
    await Alert.deleteOne({ _id: alertId, userId });

    revalidatePath('/alerts');
};
