import { lazy } from "react";
import { Navigate, Route, Routes, useLocation, useParams } from "react-router-dom";
import {
  RedirectIfAuthed,
  RequireAuth,
  RequireNotOnboarded,
  RequireOnboarded,
  RequireRole,
} from "./auth/guards";
import { useAuth } from "./auth/AuthProvider";
import AppShell from "./components/layout/AppShell";
import BareLayout from "./components/layout/BareLayout";
import FocusLayout from "./components/layout/FocusLayout";
import ForbiddenPage from "./features/system/ForbiddenPage";
import NotFoundPage from "./features/system/NotFoundPage";

// Every screen is its own chunk; areas (public, learner, focus, admin, extended)
// load only when visited. Existing pages are reused until their phase rebuilds them.

// Public (Phase 4)
const LandingPage = lazy(() => import("./features/public/LandingPage"));
const LoginPage = lazy(() => import("./features/public/LoginPage"));
const RegisterPage = lazy(() => import("./features/public/RegisterPage"));
const ForgotPasswordPage = lazy(() => import("./features/public/ForgotPasswordPage"));

// Onboarding + placement (Beta)
const OnboardingPage = lazy(() => import("./features/onboarding/OnboardingPage"));
const PlacementTestPage = lazy(() => import("./features/onboarding/PlacementTestPage"));

// Learner (Phase 3)
const DashboardPage = lazy(() => import("./features/dashboard/DashboardPage"));
const LearningPathPage = lazy(() => import("./features/learn/LearningPathPage"));
const ReviewQueuePage = lazy(() => import("./features/review/ReviewQueuePage"));
const CatalogPage = lazy(() => import("./features/vocabulary/CatalogPage"));
const WordDetailPage = lazy(() => import("./features/vocabulary/WordDetailPage"));
const ProgressPage = lazy(() => import("./features/progress/ProgressPage"));
const HistoryPage = lazy(() => import("./features/progress/HistoryPage"));
const ProfilePage = lazy(() => import("./features/profile/ProfilePage"));

// Focus mode (exercises / flashcards / tests)
const SessionPage = lazy(() => import("./features/learn/SessionPage"));
const SessionSummaryPage = lazy(() => import("./features/learn/SessionSummaryPage"));
const FlashcardsPage = lazy(() => import("./features/review/FlashcardsPage"));
const QuizPage = lazy(() => import("./pages/QuizPage"));

// Extended (Beta, outside the MVP)
const StoryGamePage = lazy(() => import("./pages/StoryGamePage"));
const SpeakingPage = lazy(() => import("./pages/SpeakingPage"));

// Admin
const AdminShell = lazy(() => import("./components/layout/AdminShell"));
const AdminDashboardPage = lazy(() => import("./features/admin/AdminDashboardPage"));
const AdminUsersPage = lazy(() => import("./features/admin/AdminUsersPage"));
const AdminUserDetailPage = lazy(() => import("./pages/AdminUserDetailPage"));
const AdminVocabularyPage = lazy(() => import("./features/admin/AdminVocabularyPage"));
const AdminDomainsPage = lazy(() => import("./features/admin/AdminDomainsPage"));
const AdminImportPage = lazy(() => import("./features/admin/AdminImportPage"));
const AdminLessonsPage = lazy(() => import("./pages/AdminLessonsPage"));
const AdminExercisesPage = lazy(() => import("./pages/AdminExercisesPage"));

// Component showcase — compiled out of production builds.
const UiShowcase = import.meta.env.DEV ? lazy(() => import("./features/dev/UiShowcase")) : null;

/** Old URL -> new URL, keeping the query string (e.g. `?story=…`). */
function MovedTo({ to }) {
  const { search, hash } = useLocation();
  return <Navigate to={`${to}${search}${hash}`} replace />;
}

/** /lessons/:slug (old lesson page, old per-skill practice) -> learning path with that lesson selected. */
function LessonMoved() {
  const { lessonId = "" } = useParams();
  const { search } = useLocation();
  const unit = new URLSearchParams(search).get("unit");
  const domain = lessonId.split("-")[0];
  const query = new URLSearchParams({ domain, lesson: lessonId, ...(unit ? { unit } : {}) });
  return <Navigate to={`/learn?${query}`} replace />;
}

/** /placement: open the level test for the learner's first domain, one level above the current one. */
function PlacementEntry() {
  const { user } = useAuth();
  const interests = (user?.interests || []).filter(Boolean);
  const domains = interests.length ? interests : ["general"];
  const levels = ["A1", "A2", "B1", "B2", "C1", "C2"];
  const current = levels.indexOf(user?.learning_level || "A1");
  const target = levels[Math.min(current + 1, levels.length - 1)].toLowerCase();
  const query = new URLSearchParams({ placement: "1", skip: "1", domains: domains.join(","), return: "/dashboard" });
  return <Navigate to={`/assessments/${domains[0]}/${target}?${query}`} replace />;
}

/** Learners opening an admin URL keep their navigation and see the 403 page. */
const forbidden = (
  <AppShell>
    <ForbiddenPage />
  </AppShell>
);

export default function AppRoutes() {
  return (
    <Routes>
      {/* Guests only; signed-in users go to their home */}
      <Route element={<RedirectIfAuthed />}>
        <Route element={<BareLayout />}>
          <Route path="/" element={<LandingPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        </Route>
      </Route>

      <Route element={<RequireAuth />}>
        {/* Onboarding (SCR-04): learners with onboarded=false */}
        <Route element={<RequireNotOnboarded />}>
          <Route element={<BareLayout />}>
            <Route path="/onboarding" element={<OnboardingPage />} />
            <Route path="/onboarding/level" element={<Navigate to="/onboarding" replace />} />
            <Route path="/onboarding/interests" element={<Navigate to="/onboarding" replace />} />
          </Route>
        </Route>

        <Route element={<RequireOnboarded />}>
          <Route element={<AppShell />}>
            <Route path="/dashboard" element={<DashboardPage />} />
            <Route path="/learn" element={<LearningPathPage />} />
            <Route path="/review" element={<ReviewQueuePage />} />
            <Route path="/vocabulary" element={<CatalogPage />} />
            <Route path="/vocabulary/:id" element={<WordDetailPage />} />
            <Route path="/progress" element={<ProgressPage />} />
            <Route path="/history" element={<HistoryPage />} />
            <Route path="/profile" element={<ProfilePage />} />
            <Route path="/story" element={<StoryGamePage />} />
            <Route path="/speaking" element={<SpeakingPage />} />
          </Route>

          <Route element={<FocusLayout />}>
            <Route path="/learn/session/:sessionId" element={<SessionPage />} />
            <Route path="/learn/session/:sessionId/summary" element={<SessionSummaryPage />} />
            <Route path="/review/flashcards" element={<FlashcardsPage />} />
            <Route path="/assessments/:domain/:level" element={<PlacementTestPage />} />
            <Route path="/placement" element={<PlacementEntry />} />
          </Route>

          <Route element={<FocusLayout contained />}>
            <Route path="/lessons/:lessonId/quiz" element={<QuizPage />} />
          </Route>
        </Route>

        <Route
          path="/admin"
          element={
            <RequireRole role="admin" fallback={forbidden}>
              <AdminShell />
            </RequireRole>
          }
        >
          <Route index element={<AdminDashboardPage />} />
          <Route path="users" element={<AdminUsersPage />} />
          <Route path="users/:id" element={<AdminUserDetailPage />} />
          <Route path="vocabulary" element={<AdminVocabularyPage />} />
          <Route path="domains" element={<AdminDomainsPage />} />
          <Route path="import" element={<AdminImportPage />} />
          <Route path="lessons" element={<AdminLessonsPage />} />
          <Route path="exercises" element={<AdminExercisesPage />} />
          <Route path="*" element={<NotFoundPage inShell />} />
        </Route>
      </Route>

      {UiShowcase && (
        <Route element={<FocusLayout contained />}>
          <Route path="/__ui" element={<UiShowcase />} />
        </Route>
      )}

      {/* Old URLs */}
      <Route path="/flashcards" element={<MovedTo to="/review/flashcards" />} />
      <Route path="/games" element={<MovedTo to="/story" />} />
      <Route path="/games/story" element={<MovedTo to="/story" />} />
      <Route path="/settings/onboarding" element={<Navigate to="/profile#goals" replace />} />
      <Route path="/settings/learning" element={<Navigate to="/profile#goals" replace />} />
      <Route path="/lessons/:lessonId" element={<LessonMoved />} />
      <Route path="/lessons/:lessonId/practice/:skill" element={<LessonMoved />} />

      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}
