import { Suspense } from "react";
import { Outlet, useLocation } from "react-router-dom";
import ErrorBoundary from "../system/ErrorBoundary";
import BootScreen from "./BootScreen";

/**
 * No chrome at all — for pages that draw their whole screen themselves
 * (login, register, password reset, onboarding).
 */
export default function BareLayout() {
  const { pathname } = useLocation();
  return (
    <ErrorBoundary variant="screen" resetKey={pathname}>
      <Suspense fallback={<BootScreen label="Đang tải…" />}>
        <Outlet />
      </Suspense>
    </ErrorBoundary>
  );
}
