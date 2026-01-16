'use client';

import { useState, useTransition } from 'react';
import { createAlertRule, deleteAlertRule, toggleAlertRule } from '@/lib/actions/alert.actions';

type AlertsClientProps = {
    initialAlerts: AlertSummary[];
};

const AlertsClient = ({ initialAlerts }: AlertsClientProps) => {
    const [alerts, setAlerts] = useState<AlertSummary[]>(initialAlerts);
    const [symbol, setSymbol] = useState('');
    const [name, setName] = useState('');
    const [kind, setKind] = useState<'price' | 'volume' | 'indicator'>('price');
    const [direction, setDirection] = useState<'above' | 'below'>('above');
    const [threshold, setThreshold] = useState('');
    const [indicatorType, setIndicatorType] = useState<'rsi' | 'macd' | 'vwap'>('rsi');
    const [indicatorCondition, setIndicatorCondition] = useState<'crossesAbove' | 'crossesBelow' | 'greaterThan' | 'lessThan'>(
        'greaterThan'
    );
    const [indicatorValue, setIndicatorValue] = useState('');
    const [isPending, startTransition] = useTransition();

    const handleCreate = () => {
        if (!symbol.trim() || !name.trim()) return;
        startTransition(async () => {
            try {
                const created = await createAlertRule({
                    symbol,
                    name,
                    kind,
                    direction: kind === 'indicator' ? undefined : direction,
                    threshold: kind === 'indicator' ? undefined : Number(threshold),
                    indicatorType: kind === 'indicator' ? indicatorType : undefined,
                    indicatorCondition: kind === 'indicator' ? indicatorCondition : undefined,
                    indicatorValue: kind === 'indicator' ? Number(indicatorValue) : undefined,
                });
                setAlerts((prev) => [created, ...prev]);
                setSymbol('');
                setName('');
                setThreshold('');
                setIndicatorValue('');
            } catch (error) {
                console.error(error);
            }
        });
    };

    const handleToggle = (id: string, active: boolean) => {
        startTransition(async () => {
            try {
                await toggleAlertRule(id, active);
                setAlerts((prev) => prev.map((alert) => (alert.id === id ? { ...alert, active } : alert)));
            } catch (error) {
                console.error(error);
            }
        });
    };

    const handleDelete = (id: string) => {
        startTransition(async () => {
            try {
                await deleteAlertRule(id);
                setAlerts((prev) => prev.filter((alert) => alert.id !== id));
            } catch (error) {
                console.error(error);
            }
        });
    };

    return (
        <div className="flex flex-col gap-8">
            <header className="space-y-2">
                <h1 className="text-3xl font-semibold text-white">Alerts Center</h1>
                <p className="text-sm text-gray-400">
                    Create price, volume, and indicator alerts. Toggle rules on/off and keep a log of what matters.
                </p>
            </header>

            <section className="rounded-xl border border-gray-700 bg-gray-800 p-6 space-y-4">
                <h2 className="text-xl font-semibold text-white">Create alert rule</h2>
                <div className="grid gap-4 md:grid-cols-2">
                    <div className="space-y-2">
                        <label className="text-sm text-gray-300">Symbol</label>
                        <input
                            value={symbol}
                            onChange={(event) => setSymbol(event.target.value.toUpperCase())}
                            placeholder="AAPL"
                            className="w-full rounded-lg border border-gray-700 bg-gray-900 px-3 py-2 text-sm text-white"
                        />
                    </div>
                    <div className="space-y-2">
                        <label className="text-sm text-gray-300">Alert name</label>
                        <input
                            value={name}
                            onChange={(event) => setName(event.target.value)}
                            placeholder="Breakout alert"
                            className="w-full rounded-lg border border-gray-700 bg-gray-900 px-3 py-2 text-sm text-white"
                        />
                    </div>
                    <div className="space-y-2">
                        <label className="text-sm text-gray-300">Type</label>
                        <select
                            value={kind}
                            onChange={(event) => setKind(event.target.value as 'price' | 'volume' | 'indicator')}
                            className="w-full rounded-lg border border-gray-700 bg-gray-900 px-3 py-2 text-sm text-white"
                        >
                            <option value="price">Price</option>
                            <option value="volume">Volume</option>
                            <option value="indicator">Indicator</option>
                        </select>
                    </div>
                    {kind !== 'indicator' ? (
                        <>
                            <div className="space-y-2">
                                <label className="text-sm text-gray-300">Direction</label>
                                <select
                                    value={direction}
                                    onChange={(event) => setDirection(event.target.value as 'above' | 'below')}
                                    className="w-full rounded-lg border border-gray-700 bg-gray-900 px-3 py-2 text-sm text-white"
                                >
                                    <option value="above">Above</option>
                                    <option value="below">Below</option>
                                </select>
                            </div>
                            <div className="space-y-2">
                                <label className="text-sm text-gray-300">Threshold</label>
                                <input
                                    value={threshold}
                                    onChange={(event) => setThreshold(event.target.value)}
                                    placeholder="120"
                                    className="w-full rounded-lg border border-gray-700 bg-gray-900 px-3 py-2 text-sm text-white"
                                />
                            </div>
                        </>
                    ) : (
                        <>
                            <div className="space-y-2">
                                <label className="text-sm text-gray-300">Indicator</label>
                                <select
                                    value={indicatorType}
                                    onChange={(event) => setIndicatorType(event.target.value as 'rsi' | 'macd' | 'vwap')}
                                    className="w-full rounded-lg border border-gray-700 bg-gray-900 px-3 py-2 text-sm text-white"
                                >
                                    <option value="rsi">RSI</option>
                                    <option value="macd">MACD</option>
                                    <option value="vwap">VWAP</option>
                                </select>
                            </div>
                            <div className="space-y-2">
                                <label className="text-sm text-gray-300">Condition</label>
                                <select
                                    value={indicatorCondition}
                                    onChange={(event) =>
                                        setIndicatorCondition(
                                            event.target.value as 'crossesAbove' | 'crossesBelow' | 'greaterThan' | 'lessThan'
                                        )
                                    }
                                    className="w-full rounded-lg border border-gray-700 bg-gray-900 px-3 py-2 text-sm text-white"
                                >
                                    <option value="greaterThan">Greater than</option>
                                    <option value="lessThan">Less than</option>
                                    <option value="crossesAbove">Crosses above</option>
                                    <option value="crossesBelow">Crosses below</option>
                                </select>
                            </div>
                            <div className="space-y-2">
                                <label className="text-sm text-gray-300">Value</label>
                                <input
                                    value={indicatorValue}
                                    onChange={(event) => setIndicatorValue(event.target.value)}
                                    placeholder="30"
                                    className="w-full rounded-lg border border-gray-700 bg-gray-900 px-3 py-2 text-sm text-white"
                                />
                            </div>
                        </>
                    )}
                </div>
                <button
                    type="button"
                    onClick={handleCreate}
                    disabled={isPending}
                    className="rounded-lg bg-teal-500 px-4 py-2 text-sm font-semibold text-gray-900 hover:bg-teal-400 disabled:opacity-60"
                >
                    {isPending ? 'Saving...' : 'Save alert'}
                </button>
            </section>

            <section className="rounded-xl border border-gray-700 bg-gray-800 p-6 space-y-4">
                <div className="flex items-center justify-between">
                    <h2 className="text-xl font-semibold text-white">Active alerts</h2>
                    <span className="text-xs text-gray-400">{alerts.length} total</span>
                </div>
                {alerts.length === 0 ? (
                    <p className="text-sm text-gray-500">No alerts created yet.</p>
                ) : (
                    <div className="space-y-3">
                        {alerts.map((alert) => (
                            <div key={alert.id} className="rounded-lg border border-gray-700 bg-gray-900 p-4">
                                <div className="flex flex-wrap items-start justify-between gap-3">
                                    <div>
                                        <h3 className="text-base font-semibold text-white">{alert.name}</h3>
                                        <p className="text-xs text-gray-400">
                                            {alert.symbol} • {alert.kind}
                                        </p>
                                    </div>
                                    <div className="flex items-center gap-2">
                                        <button
                                            type="button"
                                            onClick={() => handleToggle(alert.id, !alert.active)}
                                            className="rounded-md border border-gray-700 px-2 py-1 text-xs text-gray-200 hover:border-teal-400"
                                        >
                                            {alert.active ? 'Pause' : 'Resume'}
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => handleDelete(alert.id)}
                                            className="rounded-md border border-red-500 px-2 py-1 text-xs text-red-300 hover:bg-red-500/10"
                                        >
                                            Delete
                                        </button>
                                    </div>
                                </div>
                                <div className="mt-2 text-xs text-gray-400">
                                    {alert.kind === 'indicator'
                                        ? `${alert.indicatorType} ${alert.indicatorCondition} ${alert.indicatorValue ?? ''}`
                                        : `${alert.direction} ${alert.threshold ?? ''}`}
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </section>
        </div>
    );
};

export default AlertsClient;
