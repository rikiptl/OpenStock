import { Schema, model, models, type Document, type Model } from 'mongoose';

export type AlertKind = 'price' | 'volume' | 'indicator';

export interface AlertRule extends Document {
    userId: string;
    symbol: string;
    name: string;
    kind: AlertKind;
    direction?: 'above' | 'below';
    threshold?: number;
    indicatorType?: 'rsi' | 'macd' | 'vwap';
    indicatorCondition?: 'crossesAbove' | 'crossesBelow' | 'greaterThan' | 'lessThan';
    indicatorValue?: number;
    active: boolean;
    createdAt: Date;
}

const AlertSchema = new Schema<AlertRule>(
    {
        userId: { type: String, required: true, index: true },
        symbol: { type: String, required: true, uppercase: true, trim: true },
        name: { type: String, required: true, trim: true },
        kind: { type: String, required: true },
        direction: { type: String },
        threshold: { type: Number },
        indicatorType: { type: String },
        indicatorCondition: { type: String },
        indicatorValue: { type: Number },
        active: { type: Boolean, default: true },
        createdAt: { type: Date, default: Date.now },
    },
    { timestamps: false }
);

AlertSchema.index({ userId: 1, symbol: 1, name: 1 }, { unique: false });

export const Alert: Model<AlertRule> = (models?.Alert as Model<AlertRule>) || model<AlertRule>('Alert', AlertSchema);
