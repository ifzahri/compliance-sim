import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { Menu, ShieldCheck } from 'lucide-react';
import { Link, NavLink, Route, Routes, useLocation } from 'react-router-dom';
import { client } from '../gateway/client';
import { useAction, useMeta } from '../gateway/hooks';
import { AccessPage } from '../features/access/AccessPage';
import { CompliancePage } from '../features/compliance/CompliancePage';
import { FrameworksPage } from '../features/frameworks/FrameworksPage';
import { OverviewPage } from '../features/overview/OverviewPage';
import { PoliciesPage } from '../features/policy/PoliciesPage';
import { ReportPage } from '../features/report/ReportPage';
import { ResourcesPage } from '../features/resources/ResourcesPage';
import { notify, Toaster } from '../shared/toast';
import { Badge, Loading, Page } from '../shared/ui';
import { GlobalSearch } from './GlobalSearch';
import { Notifications } from './Notifications';
import { NAV_GROUPS } from './constants';

const PolicyEditor = lazy(() => import('../features/policy/PolicyEditor'));

export function Shell() {
  const { data: meta } = useMeta();
  const reset = useAction(
    client.reset,
    () => window.location.assign('/'),
    (error) => notify(`Reset failed: ${error.message}`, { bad: true }),
  );
  const { pathname } = useLocation();
  const [collapsed, setCollapsed] = useState(() => localStorage.getItem('nav') === 'collapsed');
  // On a phone the menu is closed until asked for, and closes again on arrival.
  const [openedOn, setOpenedOn] = useState<string>();
  const menuOpen = openedOn === pathname;
  const toggleNav = () => {
    localStorage.setItem('nav', collapsed ? 'open' : 'collapsed');
    setCollapsed(!collapsed);
  };
  const nav = useRef<HTMLElement>(null);
  // On a phone the nav scrolls sideways, so bring the current page's link into view.
  useEffect(() => {
    const link = nav.current?.querySelector<HTMLElement>('[aria-current="page"]');
    if (link) nav.current!.scrollLeft = link.offsetLeft - nav.current!.offsetLeft - 16;
  }, [pathname]);
  return (
    <div className="flex min-h-screen flex-col">
      <a
        href="#main"
        className="btn-primary sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-30 focus:inline-flex focus:h-8 focus:px-3"
      >
        Skip to main content
      </a>
      <header className="z-20 flex min-h-14 flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b border-line bg-white px-4 py-2 md:sticky md:top-0">
        <div className="flex items-center gap-2.5">
          <button
            className="icon-button -ml-2 md:hidden"
            aria-label="Menu"
            aria-expanded={menuOpen}
            onClick={() => setOpenedOn(menuOpen ? undefined : pathname)}
          >
            <Menu className="size-4" aria-hidden />
          </button>
          <button
            className="-ml-2 grid size-8 place-items-center rounded-md text-muted hover:bg-neutral max-md:hidden"
            aria-label={collapsed ? 'Expand menu' : 'Collapse menu'}
            aria-expanded={!collapsed}
            onClick={toggleNav}
          >
            <Menu className="size-4" aria-hidden />
          </button>
          <span className="grid size-7 shrink-0 place-items-center rounded-md bg-brand text-white max-sm:hidden">
            <ShieldCheck className="size-4" aria-hidden />
          </span>
          <span className="flex flex-wrap items-baseline gap-x-2 max-sm:flex-col">
            <span className="font-bold">Sandbox</span>
          </span>
        </div>
        <GlobalSearch />
        <div className="flex items-center gap-2 max-sm:ml-auto">
          {meta && (
            <span
              className="max-sm:hidden"
              title={`Results come from this project's own evaluator. The optional Azure emulator is ${meta.emulator.online ? 'running' : 'not running'} and does not affect them.`}
            >
              <Badge tone={meta.emulator.online ? 'good' : 'neutral'}>
                {meta.emulator.online ? 'Emulator online' : 'Emulator offline'}, local results
              </Badge>
            </span>
          )}
          <Notifications />
          <button
            className="btn"
            disabled={reset.isPending}
            onClick={() =>
              window.confirm('Reset both scenarios? All changes are lost.') && reset.mutate()
            }
          >
            Reset
          </button>
        </div>
      </header>
      <div className="flex flex-1 flex-col md:flex-row">
        <nav
          ref={nav}
          aria-label="Main"
          className={`flex shrink-0 gap-0.5 ${menuOpen ? 'max-md:flex-col' : 'max-md:hidden'} border-line bg-white p-2 max-md:border-b md:sticky md:top-14 md:h-[calc(100vh-3.5rem)] md:flex-col md:overflow-y-auto md:border-r md:p-3 md:transition-[width] md:duration-200 ${collapsed ? 'md:w-14' : 'md:w-60'}`}
        >
          {NAV_GROUPS.map((group) => (
            <div key={group.name} className="flex gap-0.5 max-md:contents md:mb-3 md:flex-col">
              <p
                className={`px-2 pb-1 text-xs font-semibold text-subtlest max-md:hidden ${collapsed ? 'sr-only' : ''}`}
              >
                {group.name}
              </p>
              {group.items.map(([to, label, Icon]) => (
                <NavLink
                  key={to}
                  to={to}
                  end={to === '/'}
                  title={collapsed ? label : undefined}
                  className={({ isActive }) =>
                    `flex h-8 shrink-0 items-center max-md:h-11 gap-2.5 rounded-md px-2 font-medium whitespace-nowrap transition-colors duration-150 ${isActive ? 'bg-selected text-brand hover:bg-selected-hover' : 'text-muted hover:bg-neutral active:bg-neutral-hover'}`
                  }
                >
                  <Icon className="size-4 shrink-0" aria-hidden />
                  <span className={collapsed ? 'md:sr-only' : ''}>{label}</span>
                </NavLink>
              ))}
            </div>
          ))}
        </nav>
        <main id="main" tabIndex={-1} className="min-w-0 flex-1 outline-none">
          <Suspense fallback={<Loading />}>
            <Routes>
              <Route path="/" element={<OverviewPage />} />
              <Route path="/resources" element={<ResourcesPage />} />
              <Route path="/iam" element={<AccessPage />} />
              <Route path="/policies" element={<PoliciesPage />} />
              <Route path="/policies/:id" element={<PolicyEditor />} />
              <Route path="/compliance" element={<CompliancePage />} />
              <Route path="/frameworks" element={<FrameworksPage />} />
              <Route path="/report" element={<ReportPage />} />
              <Route
                path="*"
                element={
                  <Page title="Page not found">
                    <Link className="btn-primary" to="/">
                      Go to Tickets
                    </Link>
                  </Page>
                }
              />
            </Routes>
          </Suspense>
        </main>
      </div>
      <Toaster />
      {meta?.scf && (
        <footer className="border-t border-line bg-white px-4 py-3 text-xs break-words text-subtlest">
          SCF {meta.scf.version}. {meta.scf.attribution}
        </footer>
      )}
    </div>
  );
}
