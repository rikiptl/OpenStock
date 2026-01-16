import { Schema, model, models, type Document, type Model } from 'mongoose';

export interface Holding extends Document {
    userId: string;
    symbol: string;
    shares: number;
    costBasis: number;
    createdAt: Date;
}

const HoldingSchema = new Schema<Holding>(
    {
        userId: { type: String, required: true, index: true },
        symbol: { type: String, required: true, uppercase: true, trim: true },
        shares: { type: Number, required: true, min: 0 },
        costBasis: { type: Number, required: true, min: 0 },
        createdAt: { type: Date, default: Date.now },
    },
    { timestamps: false }
);

HoldingSchema.index({ userId: 1, symbol: 1 });

export const Holding: Model<Holding> =
    (models?.Holding as Model<Holding>) || model<Holding>('Holding', HoldingSchema);
