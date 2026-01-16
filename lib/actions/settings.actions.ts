'use server';

import { headers } from 'next/headers';
import { revalidatePath } from 'next/cache';
import { connectToDatabase } from '@/database/mongoose';
import { UserSettings } from '@/database/models/user-settings.model';
import { auth } from '@/lib/better-auth/auth';

const requireUserId = async () => {
    const session = await auth.api.getSession({ headers: await headers() });
    if (!session?.user?.id) {
        throw new Error('Unauthorized');
    }
    return session.user.id;
};

export const getUserSettings = async (userId: string): Promise<UserSettingsSummary | null> => {
    if (!userId) return null;
    await connectToDatabase();
    const settings = await UserSettings.findOne({ userId }).lean();
    if (!settings) return null;

    return {
        id: String(settings._id),
        newsDigestFrequency: settings.newsDigestFrequency,
        alertDigestFrequency: settings.alertDigestFrequency,
        includeWatchlistNews: settings.includeWatchlistNews,
    };
};

export const upsertUserSettings = async (payload: UserSettingsPayload) => {
    const userId = await requireUserId();
    await connectToDatabase();

    const settings = await UserSettings.findOneAndUpdate(
        { userId },
        {
            newsDigestFrequency: payload.newsDigestFrequency,
            alertDigestFrequency: payload.alertDigestFrequency,
            includeWatchlistNews: payload.includeWatchlistNews,
        },
        { new: true, upsert: true }
    );

    revalidatePath('/settings');

    return {
        id: String(settings._id),
        newsDigestFrequency: settings.newsDigestFrequency,
        alertDigestFrequency: settings.alertDigestFrequency,
        includeWatchlistNews: settings.includeWatchlistNews,
    } satisfies UserSettingsSummary;
};
