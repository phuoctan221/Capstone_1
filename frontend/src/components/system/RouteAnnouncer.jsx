import { useEffect, useRef, useState } from "react";
import { useLocation } from "react-router-dom";

/**
 * Announces the new page title to screen readers after each client-side
 * navigation (SPAs do not trigger the browser's own page-load announcement).
 * Focus is left alone so pages that autofocus an input keep working.
 */
export default function RouteAnnouncer() {
  const { pathname } = useLocation();
  const [message, setMessage] = useState("");
  const first = useRef(true);

  useEffect(() => {
    if (first.current) {
      first.current = false;
      return undefined;
    }
    // Wait for the lazy page to set document.title.
    const timer = setTimeout(() => {
      const title = document.title.replace(/ · SmartVocab AI$/, "");
      setMessage(`Đã chuyển tới trang ${title}`);
    }, 600);
    return () => clearTimeout(timer);
  }, [pathname]);

  return (
    <div className="sr-only" role="status" aria-live="polite" aria-atomic="true">
      {message}
    </div>
  );
}
