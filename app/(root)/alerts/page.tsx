import { headers } from 'next/headers';
import { auth } from '@/lib/better-auth/auth';
import { getAlertsByUserId } from '@/lib/actions/alert.actions';
import AlertsClient from './AlertsClient';

const AlertsPage = async () => {
    const session = await auth.api.getSession({ headers: await headers() });
    const userId = session?.user?.id ?? '';
    const alerts = await getAlertsByUserId(userId);

    return <AlertsClient initialAlerts={alerts} />;
};

export default AlertsPage;
