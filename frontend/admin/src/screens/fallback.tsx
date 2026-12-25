import { Link, useRouteError } from 'react-router';
import { t } from '@/strings';
import { Button } from '@/ui/button';
import { Screen } from '@/ui/layout';
import { Empty } from '@/ui/state';

export const NotFoundScreen = () => (
  <Screen>
    <Empty title={t.common.notFound}>
      <Button asChild>
        <Link to="/">{t.common.toOverview}</Link>
      </Button>
    </Empty>
  </Screen>
);

export function CrashScreen() {
  console.error(useRouteError());
  return (
    <Screen>
      <Empty title={t.common.crash}>
        <Button variant="primary" onClick={() => window.location.reload()}>
          {t.common.reload}
        </Button>
      </Empty>
    </Screen>
  );
}
