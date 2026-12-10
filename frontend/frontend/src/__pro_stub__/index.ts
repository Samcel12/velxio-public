// Pro overlay entry point — registers routes and installs auth hooks.
//
// In the OSS build, VITE_PRO_BUILD is false and this file is used as the
// @pro alias target. We export a real mountPro that registers auth routes
// so the multi-user features work in the OSS build too.

import React from 'react';
import { registerProRoutes } from '../lib/proRoutes';
import { registerSessionCheck } from '../lib/proSession';

export function mountPro(): void {
  // Register pro routes
  const proRoutes = [
    {
      path: 'login',
      element: React.lazy(() => import('../pages/LoginPage').then((m) => ({ default: m.LoginPage }))),
    },
    {
      path: 'register',
      element: React.lazy(() => import('../pages/RegisterPage').then((m) => ({ default: m.RegisterPage }))),
    },
    {
      path: 'projects',
      element: React.lazy(() => import('../pages/ProjectListPage').then((m) => ({ default: m.ProjectListPage }))),
    },
    {
      path: 'teacher/:classroomId?',
      element: React.lazy(() => import('../pages/TeacherDashboardPage').then((m) => ({ default: m.TeacherDashboardPage }))),
    },
    {
      path: 'teacher/join/:code',
      element: React.lazy(() => import('../pages/TeacherDashboardPage').then((m) => ({ default: m.TeacherDashboardPage }))),
    },
    {
      path: 'student/:classroomId?',
      element: React.lazy(() => import('../pages/StudentDashboardPage').then((m) => ({ default: m.StudentDashboardPage }))),
    },
    {
      path: 'student/join/:code',
      element: React.lazy(() => import('../pages/StudentDashboardPage').then((m) => ({ default: m.StudentDashboardPage }))),
    },
    {
      path: 'teacher/:classroomId/exercises/:exerciseId',
      element: React.lazy(() => import('../pages/ExerciseEditorPage').then((m) => ({ default: m.ExerciseEditorPage }))),
    },
    {
      path: 'student/:classroomId/exercises/:exerciseId/submissions/:submissionId',
      element: React.lazy(() => import('../pages/SubmissionGradingPage').then((m) => ({ default: m.SubmissionGradingPage }))),
    },
    // Add more pro routes here: admin, profile, project-by-slug, etc.
  ];

  // Type assertion to bypass ReactElement type check for lazy components
  registerProRoutes(proRoutes as any);

  // Install session check hook for auth overlay
  registerSessionCheck(async () => {
    // The auth store's checkAuth is a method on the store, not a standalone export
    // Access it via the store's getState()
    const { useAuthStore } = await import('../store/useAuthStore');
    useAuthStore.getState().checkAuth();
  });
}
