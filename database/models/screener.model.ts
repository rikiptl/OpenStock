import { Schema, model, models, type Document, type Model } from 'mongoose';

export interface Screener extends Document {
    userId: string;
    name: string;
    sector: string;
    minPrice?: string;
    maxPrice?: string;
    minMarketCap?: string;
    maxMarketCap?: string;
    sentimentFocus?: string;
    autoAlertEnabled?: boolean;
    autoAlertRule?: string;
    createdAt: Date;
}

const ScreenerSchema = new Schema<Screener>(
    {
        userId: { type: String, required: true, index: true },
        name: { type: String, required: true, trim: true },
        sector: { type: String, required: true, trim: true },
        minPrice: { type: String, trim: true },
        maxPrice: { type: String, trim: true },
        minMarketCap: { type: String, trim: true },
        maxMarketCap: { type: String, trim: true },
        sentimentFocus: { type: String, trim: true },
        autoAlertEnabled: { type: Boolean, default: false },
        autoAlertRule: { type: String, trim: true },
        createdAt: { type: Date, default: Date.now },
    },
    { timestamps: false }
);

ScreenerSchema.index({ userId: 1, name: 1 }, { unique: true });

export const Screener: Model<Screener> =
    (models?.Screener as Model<Screener>) || model<Screener>('Screener', ScreenerSchema);
