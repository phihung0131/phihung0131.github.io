import { lazy, Suspense } from 'react';
import { createBrowserRouter, Navigate, useParams } from 'react-router';
import { EntryEditor } from './entries/editor';
import { EntryList } from './entries/list';
import { isCollection } from './lib/queries';
import { MediaLibrary } from './media/library';
import { NoPageOpen, PagesLayout } from './pages/layout';
import { TrashScreen } from './pages/trash';
import { AppLayout } from './screens/app-layout';
import { AuthGate } from './screens/auth-gate';
import { CrashScreen, NotFoundScreen } from './screens/fallback';
import { InboxScreen } from './screens/inbox';
import { LoginScreen } from './screens/login';
import { OverviewScreen } from './screens/overview';
import { SystemScreen } from './screens/system';
import { Loading } from './ui/state';

const PageEditorScreen = lazy(() => import('./pages/page-editor'));

function EntryListRoute() {
  const { kind } = useParams();
  return isCollection(kind) ? <EntryList key={kind} kind={kind} /> : <NotFoundScreen />;
}

function EntryEditorRoute() {
  const { kind, id } = useParams();
  return isCollection(kind) ? <EntryEditor kind={kind} id={id} /> : <NotFoundScreen />;
}

export const router = createBrowserRouter([
  { path: '/login', element: <LoginScreen /> },
  {
    element: (
      <AuthGate>
        <AppLayout />
      </AuthGate>
    ),
    errorElement: <CrashScreen />,
    children: [
      { index: true, element: <OverviewScreen /> },
      { path: 'profile', element: <EntryEditor key="profile" kind="profile" /> },
      { path: 'settings', element: <EntryEditor key="settings" kind="settings" /> },
      { path: 'entries/:kind', element: <EntryListRoute /> },
      { path: 'entries/:kind/:id', element: <EntryEditorRoute /> },
      {
        path: 'pages',
        element: <PagesLayout />,
        children: [
          { index: true, element: <NoPageOpen /> },
          {
            path: ':id',
            element: (
              <Suspense fallback={<Loading />}>
                <PageEditorScreen />
              </Suspense>
            ),
          },
        ],
      },
      { path: 'trash', element: <TrashScreen /> },
      { path: 'media', element: <MediaLibrary /> },
      { path: 'inbox', element: <InboxScreen /> },
      { path: 'system', element: <SystemScreen /> },
      { path: 'index.html', element: <Navigate to="/" replace /> },
      { path: '*', element: <NotFoundScreen /> },
    ],
  },
]);
