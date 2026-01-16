import { headers } from 'next/headers';
import { auth } from '@/lib/better-auth/auth';
import { getWatchlistGroupsByUserId } from '@/lib/actions/watchlist-group.actions';
import { getScreenersByUserId } from '@/lib/actions/screener.actions';
import WatchlistClient from './WatchlistClient';

const WatchlistPage = async () => {
    const session = await auth.api.getSession({ headers: await headers() });
    const userId = session?.user?.id ?? '';

    const [watchlists, screeners] = await Promise.all([
        getWatchlistGroupsByUserId(userId),
        getScreenersByUserId(userId),
    ]);

    return <WatchlistClient initialWatchlists={watchlists} initialScreeners={screeners} />;
};

export default WatchlistPage;
