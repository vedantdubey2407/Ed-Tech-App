import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { BarChart3, BookOpen, ChevronDown, GraduationCap, LayoutDashboard, LogOut, Repeat2, RotateCcw, Presentation } from 'lucide-react';
import { useApi, useAuth, useToast } from '../../contexts/AppContext.jsx';
import { IS_DEMO } from '../../api/index.js';
import { dueQueue } from '../../lib/learning/sm2.js';
import { Avatar, Button } from '../ui/index.jsx';
import { cn } from '../../lib/utils.js';

export function Logo({ className }) {
  return (
    <Link to="/" className={cn('flex items-center gap-2.5', className)} aria-label="EduVerse home">
      <img src="/favicon.svg" alt="" className="h-8 w-8" />
      <span className="font-display text-xl font-semibold tracking-tight">EduVerse</span>
    </Link>
  );
}

function useDueCount(user) {
  const api = useApi();
  const location = useLocation();
  const [count, setCount] = useState(0);
  useEffect(() => {
    if (!api || !user || user.role !== 'student') return;
    let alive = true;
    api
      .listReviewCards(user.uid)
      .then((cards) => alive && setCount(dueQueue(cards).length))
      .catch(() => {});
    return () => {
      alive = false;
    };
    // Recount after navigation, e.g. when returning from a review session.
  }, [api, user, location.pathname]);
  return count;
}

function NavItem({ to, icon: Icon, children, badge, end }) {
  return (
    <NavLink
      to={to}
      end={end}
      aria-label={typeof children === 'string' ? children : undefined}
      className={({ isActive }) =>
        cn(
          'flex items-center gap-2 whitespace-nowrap rounded-lg px-3 py-2 text-sm font-medium transition-colors',
          isActive ? 'bg-ink text-paper' : 'text-ink-soft hover:bg-sunken hover:text-ink',
        )
      }
    >
      <Icon className="h-4 w-4" aria-hidden />
      <span className="hidden md:inline">{children}</span>
      {badge > 0 && <span className="rounded-full bg-amber px-1.5 text-xs font-semibold text-ink tabular">{badge}</span>}
    </NavLink>
  );
}

function UserMenu({ user }) {
  const api = useApi();
  const [open, setOpen] = useState(false);
  const location = useLocation();
  useEffect(() => setOpen(false), [location.pathname]);
  return (
    <div className="relative">
      <button onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-haspopup="menu" className="flex items-center gap-2 rounded-lg px-2 py-1.5 hover:bg-sunken">
        <Avatar name={user.displayName} />
        <span className="hidden max-w-32 truncate text-sm font-medium sm:inline">{user.displayName}</span>
        <ChevronDown className="h-4 w-4 text-muted" aria-hidden />
      </button>
      {open && (
        <div role="menu" className="absolute right-0 z-30 mt-2 w-60 overflow-hidden rounded-xl border border-line bg-surface shadow-[var(--shadow-lift)]">
          <div className="border-b border-line px-4 py-3">
            <div className="truncate text-sm font-medium">{user.displayName}</div>
            <div className="truncate text-xs text-muted">{user.email}</div>
            <div className="mt-1 text-xs capitalize text-amber-ink">{user.role}</div>
          </div>
          <button
            role="menuitem"
            onClick={async () => {
              await api.signOut();
              // A full load (not a router transition) so a protected page's login
              // redirect cannot win the race, and no previous user's state lingers.
              window.location.assign('/');
            }}
            className="flex w-full items-center gap-2 px-4 py-2.5 text-left text-sm hover:bg-sunken"
          >
            <LogOut className="h-4 w-4" aria-hidden /> Log out
          </button>
        </div>
      )}
    </div>
  );
}

function DemoBanner() {
  const api = useApi();
  const toast = useToast();
  const navigate = useNavigate();
  if (!IS_DEMO) return null;
  return (
    <div className="border-b border-amber/40 bg-amber-soft px-4 py-1.5 text-center text-xs text-amber-ink">
      <strong>Demo mode.</strong> Course content is real; the learners and their activity are simulated sample data stored in this browser.{' '}
      <button
        className="inline-flex items-center gap-1 font-semibold underline underline-offset-2"
        onClick={() => {
          api.backend.reset();
          toast('Demo data reset');
          navigate('/');
        }}
      >
        <RotateCcw className="h-3 w-3" aria-hidden /> Reset demo data
      </button>
    </div>
  );
}

export default function AppShell() {
  const { user } = useAuth();
  const due = useDueCount(user);
  const isInstructor = user?.role === 'instructor';
  return (
    <div className="min-h-screen">
      <DemoBanner />
      <header className="sticky top-0 z-20 border-b border-line bg-paper/85 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-7xl items-center gap-4 px-4 sm:px-6">
          <Logo className="[&>span]:hidden sm:[&>span]:inline" />
          <nav aria-label="Main" className="scrollbar-none -mx-1 flex flex-1 items-center gap-1 overflow-x-auto px-1">
            {user && !isInstructor && (
              <>
                <NavItem to="/" end icon={LayoutDashboard}>
                  Dashboard
                </NavItem>
                <NavItem to="/courses" icon={BookOpen}>
                  Courses
                </NavItem>
                <NavItem to="/review" icon={Repeat2} badge={due}>
                  Review
                </NavItem>
                <NavItem to="/progress" icon={BarChart3}>
                  Progress
                </NavItem>
              </>
            )}
            {isInstructor && (
              <>
                <NavItem to="/" end icon={Presentation}>
                  Teaching
                </NavItem>
                <NavItem to="/courses" icon={BookOpen}>
                  Catalogue
                </NavItem>
              </>
            )}
            {!user && (
              <NavItem to="/courses" icon={BookOpen}>
                Courses
              </NavItem>
            )}
          </nav>
          {user ? (
            <UserMenu user={user} />
          ) : (
            <div className="flex items-center gap-2">
              <Button to="/login" variant="ghost" size="sm">
                Log in
              </Button>
              <Button to="/signup" size="sm">
                <GraduationCap className="h-4 w-4" aria-hidden /> Sign up
              </Button>
            </div>
          )}
        </div>
      </header>
      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 md:py-10">
        <Outlet />
      </main>
      <footer className="mx-auto max-w-7xl px-4 pb-10 pt-4 text-xs text-muted sm:px-6">
        EduVerse · spaced repetition (SM-2), Wilson-interval mastery estimates and classical item analysis, computed from your real activity.
      </footer>
    </div>
  );
}
