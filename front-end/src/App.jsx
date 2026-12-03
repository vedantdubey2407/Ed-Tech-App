import { lazy, Suspense } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { useAuth } from './contexts/AppContext.jsx';
import AppShell from './components/layout/AppShell.jsx';
import { ErrorState, PageSkeleton } from './components/ui/index.jsx';
import ErrorBoundary from './components/layout/ErrorBoundary.jsx';

const Landing = lazy(() => import('./pages/Landing.jsx'));
const Login = lazy(() => import('./pages/auth/Login.jsx'));
const SignUp = lazy(() => import('./pages/auth/SignUp.jsx'));
const StudentDashboard = lazy(() => import('./pages/student/Dashboard.jsx'));
const Catalog = lazy(() => import('./pages/Catalog.jsx'));
const CoursePage = lazy(() => import('./pages/student/Course.jsx'));
const LecturePage = lazy(() => import('./pages/student/Lecture.jsx'));
const QuizPage = lazy(() => import('./pages/student/Quiz.jsx'));
const AssignmentPage = lazy(() => import('./pages/student/Assignment.jsx'));
const ReviewPage = lazy(() => import('./pages/student/Review.jsx'));
const ProgressPage = lazy(() => import('./pages/student/Progress.jsx'));
const TeachOverview = lazy(() => import('./pages/instructor/Overview.jsx'));
const NewCourse = lazy(() => import('./pages/instructor/NewCourse.jsx'));
const ManageCourse = lazy(() => import('./pages/instructor/ManageCourse.jsx'));
const QuizBuilder = lazy(() => import('./pages/instructor/QuizBuilder.jsx'));
const QuizAnalysis = lazy(() => import('./pages/instructor/QuizAnalysis.jsx'));
const Grading = lazy(() => import('./pages/instructor/Grading.jsx'));
const NotFound = lazy(() => import('./pages/NotFound.jsx'));

function RequireAuth({ role, children }) {
  const { user } = useAuth();
  const location = useLocation();
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  if (role && user.role !== role) return <Navigate to="/" replace />;
  return children;
}

function Home() {
  const { user } = useAuth();
  if (!user) return <Landing />;
  return user.role === 'instructor' ? <TeachOverview /> : <StudentDashboard />;
}

function Boot({ children }) {
  const { ready, bootError } = useAuth();
  if (bootError) {
    return (
      <div className="mx-auto max-w-lg p-10">
        <ErrorState title="EduVerse could not start" error={bootError} onRetry={() => window.location.reload()} />
      </div>
    );
  }
  if (!ready) {
    return (
      <div className="mx-auto max-w-7xl p-10">
        <PageSkeleton />
      </div>
    );
  }
  return children;
}

export function AppRoutes() {
  const student = (el) => <RequireAuth role="student">{el}</RequireAuth>;
  const instructor = (el) => <RequireAuth role="instructor">{el}</RequireAuth>;
  const signedIn = (el) => <RequireAuth>{el}</RequireAuth>;
  return (
    <Boot>
      <ErrorBoundary>
        <Suspense fallback={<PageSkeleton />}>
          <Routes>
            <Route element={<AppShell />}>
              <Route index element={<Home />} />
              <Route path="login" element={<Login />} />
              <Route path="signup" element={<SignUp />} />
              <Route path="courses" element={<Catalog />} />
              <Route path="courses/:courseId" element={<CoursePage />} />
              <Route path="courses/:courseId/lectures/:lectureId" element={<LecturePage />} />
              <Route path="quizzes/:quizId" element={<QuizPage />} />
              <Route path="assignments/:assignmentId" element={signedIn(<AssignmentPage />)} />
              <Route path="review" element={student(<ReviewPage />)} />
              <Route path="progress" element={student(<ProgressPage />)} />
              <Route path="profile" element={<Navigate to="/progress" replace />} />
              <Route path="teach" element={<Navigate to="/" replace />} />
              <Route path="teach/courses/new" element={instructor(<NewCourse />)} />
              <Route path="teach/courses/:courseId" element={instructor(<ManageCourse />)} />
              <Route path="teach/quizzes/new" element={instructor(<QuizBuilder />)} />
              <Route path="teach/quizzes/:quizId/edit" element={instructor(<QuizBuilder />)} />
              <Route path="teach/quizzes/:quizId/analysis" element={instructor(<QuizAnalysis />)} />
              <Route path="teach/assignments/:assignmentId" element={instructor(<Grading />)} />
              <Route path="*" element={<NotFound />} />
            </Route>
          </Routes>
        </Suspense>
      </ErrorBoundary>
    </Boot>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AppRoutes />
    </BrowserRouter>
  );
}
