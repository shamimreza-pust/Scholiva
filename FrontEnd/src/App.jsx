import React, { Suspense, lazy } from "react";
import {
  Navigate,
  RouterProvider,
  createBrowserRouter,
} from "react-router-dom";
import MainLayout from "./components/MainLayout";
import ConsentBanner from "./components/ConsentBanner";
import { ToastProvider } from "./context/ToastContext";
import { getStoredUser, isAuthenticated } from "./utils/auth";

// Lazy Load Pages for Performance
const Feed = lazy(() => import("./pages/Feed"));
const MyLearning = lazy(() => import("./pages/MyLearning"));
const Quizzes = lazy(() => import("./pages/Quizzes"));
const Classrooms = lazy(() => import("./pages/Classrooms"));
const ClassroomDetail = lazy(() => import("./pages/ClassroomDetail"));
const Requests = lazy(() => import("./pages/Requests"));
const UserSearch = lazy(() => import("./pages/UserSearch"));
const AssessmentStudio = lazy(() => import("./pages/AssessmentStudio"));
const CreateQuiz = lazy(() => import("./pages/CreateQuiz"));
const UserProfile = lazy(() => import("./pages/UserProfile"));
const ProfileSettings = lazy(() => import("./pages/ProfileSettings"));
const Rankings = lazy(() => import("./pages/Rankings"));
const Login = lazy(() => import("./pages/Login"));
const Register = lazy(() => import("./pages/Register"));
const QuizPage = lazy(() => import("./pages/QuizPage"));
const ErrorPage = lazy(() => import("./pages/ErrorPage"));
const Notifications = lazy(() => import("./pages/Notifications"));
const Messages = lazy(() => import("./pages/Messages"));
const Bookmarks = lazy(() => import("./pages/Bookmarks"));
const PostDetail = lazy(() => import("./pages/PostDetail"));
const Privacy = lazy(() => import("./pages/Privacy"));

// Compact Loading State
const PageLoader = () => (
  <div className="min-h-screen bg-slate-50 flex items-center justify-center">
    <div className="w-10 h-10 border-4 border-indigo-600/20 border-t-indigo-600 rounded-full animate-spin" />
  </div>
);

const PrivateRoute = ({ children }) => {
  return isAuthenticated() ? children : <Navigate to="/login" />;
};

// Keeps role-specific screens (assessment studio, learning insights, etc.)
// hidden from the wrong role instead of letting them hit 403 API errors.
const RoleRoute = ({ roles, children }) => {
  if (!isAuthenticated()) return <Navigate to="/login" replace />;
  const user = getStoredUser();
  if (!user || !roles.includes(user.role)) return <Navigate to="/feed" replace />;
  return children;
};

const router = createBrowserRouter([
  {
    path: "/login",
    element: (
      <Suspense fallback={<PageLoader />}>
        <Login />
      </Suspense>
    ),
  },
  {
    path: "/register",
    element: (
      <Suspense fallback={<PageLoader />}>
        <Register />
      </Suspense>
    ),
  },
  {
    path: "/privacy",
    element: (
      <Suspense fallback={<PageLoader />}>
        <Privacy />
      </Suspense>
    ),
  },
  {
    path: "/",
    errorElement: (
      <Suspense fallback={<PageLoader />}>
        <ErrorPage />
      </Suspense>
    ),
    element: (
      <PrivateRoute>
        <MainLayout />
      </PrivateRoute>
    ),
    children: [
      { path: "/", element: <Navigate to="/feed" /> },
      {
        path: "feed",
        element: (
          <Suspense fallback={<PageLoader />}>
            <Feed />
          </Suspense>
        ),
      },
      {
        path: "dashboard",
        element: (
          <Suspense fallback={<PageLoader />}>
            <Feed />
          </Suspense>
        ),
      },
      {
        path: "my-learning",
        element: (
          <RoleRoute roles={["student"]}>
            <Suspense fallback={<PageLoader />}>
              <MyLearning />
            </Suspense>
          </RoleRoute>
        ),
      },
      {
        path: "quizzes",
        element: (
          <Suspense fallback={<PageLoader />}>
            <Quizzes />
          </Suspense>
        ),
      },
      {
        path: "classrooms",
        element: (
          <Suspense fallback={<PageLoader />}>
            <Classrooms />
          </Suspense>
        ),
      },
      {
        path: "classroom/:id",
        element: (
          <Suspense fallback={<PageLoader />}>
            <ClassroomDetail />
          </Suspense>
        ),
      },
      {
        path: "requests",
        element: (
          <Suspense fallback={<PageLoader />}>
            <Requests />
          </Suspense>
        ),
      },
      {
        path: "search",
        element: (
          <Suspense fallback={<PageLoader />}>
            <UserSearch />
          </Suspense>
        ),
      },
      {
        path: "assessment-studio",
        element: (
          <RoleRoute roles={["teacher"]}>
            <Suspense fallback={<PageLoader />}>
              <AssessmentStudio />
            </Suspense>
          </RoleRoute>
        ),
      },
      {
        path: "create-quiz",
        element: (
          <RoleRoute roles={["teacher"]}>
            <Suspense fallback={<PageLoader />}>
              <CreateQuiz />
            </Suspense>
          </RoleRoute>
        ),
      },
      {
        path: "edit-quiz/:id",
        element: (
          <RoleRoute roles={["teacher"]}>
            <Suspense fallback={<PageLoader />}>
              <CreateQuiz />
            </Suspense>
          </RoleRoute>
        ),
      },
      {
        path: "user/:id",
        element: (
          <Suspense fallback={<PageLoader />}>
            <UserProfile />
          </Suspense>
        ),
      },
      {
        path: "settings",
        element: (
          <Suspense fallback={<PageLoader />}>
            <ProfileSettings />
          </Suspense>
        ),
      },
      {
        path: "rankings/:quizId",
        element: (
          <RoleRoute roles={["teacher"]}>
            <Suspense fallback={<PageLoader />}>
              <Rankings />
            </Suspense>
          </RoleRoute>
        ),
      },
      {
        path: "notifications",
        element: (
          <Suspense fallback={<PageLoader />}>
            <Notifications />
          </Suspense>
        ),
      },
      {
        path: "messages",
        element: (
          <Suspense fallback={<PageLoader />}>
            <Messages />
          </Suspense>
        ),
      },
      {
        path: "messages/:conversationId",
        element: (
          <Suspense fallback={<PageLoader />}>
            <Messages />
          </Suspense>
        ),
      },
      {
        path: "bookmarks",
        element: (
          <Suspense fallback={<PageLoader />}>
            <Bookmarks />
          </Suspense>
        ),
      },
      {
        path: "post/:id",
        element: (
          <Suspense fallback={<PageLoader />}>
            <PostDetail />
          </Suspense>
        ),
      },
    ],
  },
  {
    path: "/quiz/:quizId",
    element: (
      <PrivateRoute>
        <Suspense fallback={<PageLoader />}>
          <QuizPage />
        </Suspense>
      </PrivateRoute>
    ),
  },
]);

function App() {
  return (
    <ToastProvider>
      <RouterProvider router={router} />
      <ConsentBanner />
    </ToastProvider>
  );
}

export default App;
