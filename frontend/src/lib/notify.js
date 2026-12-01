/**
 * Fire a toast from code that lives outside React (e.g. the Axios interceptor).
 * ToastProvider listens for this event. Same options as `useToast().show()`.
 *
 * @param {{tone?: 'neutral'|'ok'|'bad'|'warn'|'info', title?: string, message: string,
 *   duration?: number, id?: string}} options
 */
export const TOAST_EVENT = "sv:toast";

export function notify(options) {
  window.dispatchEvent(new CustomEvent(TOAST_EVENT, { detail: options }));
}
