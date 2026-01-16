import { headers } from 'next/headers';
import { auth } from '@/lib/better-auth/auth';
import { getHoldingsByUserId } from '@/lib/actions/holding.actions';
import PortfolioClient from './PortfolioClient';

const PortfolioPage = async () => {
    const session = await auth.api.getSession({ headers: await headers() });
    const userId = session?.user?.id ?? '';
    const holdings = await getHoldingsByUserId(userId);

    return <PortfolioClient initialHoldings={holdings} />;
};

export default PortfolioPage;
