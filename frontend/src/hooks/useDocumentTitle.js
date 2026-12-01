import { useEffect } from "react";

const APP_NAME = "SmartVocab AI";

/** Sets `document.title` to "<title> · SmartVocab AI" while the component is mounted. */
export function useDocumentTitle(title) {
  useEffect(() => {
    const previous = document.title;
    document.title = title ? `${title} · ${APP_NAME}` : APP_NAME;
    return () => {
      document.title = previous;
    };
  }, [title]);
}
