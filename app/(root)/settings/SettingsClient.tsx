'use client';

import { useState, useTransition } from 'react';
import { upsertUserSettings } from '@/lib/actions/settings.actions';

type SettingsClientProps = {
    initialSettings: UserSettingsSummary | null;
};

const SettingsClient = ({ initialSettings }: SettingsClientProps) => {
    const [newsDigestFrequency, setNewsDigestFrequency] = useState<UserSettingsPayload['newsDigestFrequency']>(
        initialSettings?.newsDigestFrequency ?? 'daily'
    );
    const [alertDigestFrequency, setAlertDigestFrequency] = useState<UserSettingsPayload['alertDigestFrequency']>(
        initialSettings?.alertDigestFrequency ?? 'immediate'
    );
    const [includeWatchlistNews, setIncludeWatchlistNews] = useState<boolean>(
        initialSettings?.includeWatchlistNews ?? true
    );
    const [isPending, startTransition] = useTransition();

    const handleSave = () => {
        startTransition(async () => {
            try {
                await upsertUserSettings({
                    newsDigestFrequency,
                    alertDigestFrequency,
                    includeWatchlistNews,
                });
            } catch (error) {
                console.error(error);
            }
        });
    };

    return (
        <div className="flex flex-col gap-8">
            <header className="space-y-2">
                <h1 className="text-3xl font-semibold text-white">Digest & Alert Settings</h1>
                <p className="text-sm text-gray-400">Control how often you receive updates and alert summaries.</p>
            </header>

            <section className="rounded-xl border border-gray-700 bg-gray-800 p-6 space-y-4">
                <div className="space-y-2">
                    <label className="text-sm text-gray-300">News digest frequency</label>
                    <select
                        value={newsDigestFrequency}
                        onChange={(event) => setNewsDigestFrequency(event.target.value as UserSettingsPayload['newsDigestFrequency'])}
                        className="w-full rounded-lg border border-gray-700 bg-gray-900 px-3 py-2 text-sm text-white"
                    >
                        <option value="daily">Daily</option>
                        <option value="weekly">Weekly</option>
                        <option value="off">Off</option>
                    </select>
                </div>
                <div className="space-y-2">
                    <label className="text-sm text-gray-300">Alert digest frequency</label>
                    <select
                        value={alertDigestFrequency}
                        onChange={(event) =>
                            setAlertDigestFrequency(event.target.value as UserSettingsPayload['alertDigestFrequency'])
                        }
                        className="w-full rounded-lg border border-gray-700 bg-gray-900 px-3 py-2 text-sm text-white"
                    >
                        <option value="immediate">Immediate</option>
                        <option value="daily">Daily</option>
                        <option value="weekly">Weekly</option>
                    </select>
                </div>
                <label className="flex items-center gap-2 text-sm text-gray-300">
                    <input
                        type="checkbox"
                        checked={includeWatchlistNews}
                        onChange={(event) => setIncludeWatchlistNews(event.target.checked)}
                        className="h-4 w-4"
                    />
                    Include watchlist news in digest
                </label>
                <button
                    type="button"
                    onClick={handleSave}
                    disabled={isPending}
                    className="rounded-lg bg-teal-500 px-4 py-2 text-sm font-semibold text-gray-900 hover:bg-teal-400 disabled:opacity-60"
                >
                    {isPending ? 'Saving...' : 'Save settings'}
                </button>
            </section>
        </div>
    );
};

export default SettingsClient;
