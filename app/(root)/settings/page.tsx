import { headers } from 'next/headers';
import { auth } from '@/lib/better-auth/auth';
import { getUserSettings } from '@/lib/actions/settings.actions';
import SettingsClient from './SettingsClient';

const SettingsPage = async () => {
    const session = await auth.api.getSession({ headers: await headers() });
    const userId = session?.user?.id ?? '';
    const settings = await getUserSettings(userId);

    return <SettingsClient initialSettings={settings} />;
};

export default SettingsPage;
