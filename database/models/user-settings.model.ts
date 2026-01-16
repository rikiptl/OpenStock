import { Schema, model, models, type Document, type Model } from 'mongoose';

export interface UserSettings extends Document {
    userId: string;
    newsDigestFrequency: 'daily' | 'weekly' | 'off';
    alertDigestFrequency: 'immediate' | 'daily' | 'weekly';
    includeWatchlistNews: boolean;
    createdAt: Date;
    updatedAt: Date;
}

const UserSettingsSchema = new Schema<UserSettings>(
    {
        userId: { type: String, required: true, index: true, unique: true },
        newsDigestFrequency: { type: String, default: 'daily' },
        alertDigestFrequency: { type: String, default: 'immediate' },
        includeWatchlistNews: { type: Boolean, default: true },
    },
    { timestamps: true }
);

export const UserSettings: Model<UserSettings> =
    (models?.UserSettings as Model<UserSettings>) || model<UserSettings>('UserSettings', UserSettingsSchema);
