import axios from 'axios';
import { useCallback, useEffect, useRef, useState } from 'react';

const isCancelError = (error) =>
  Boolean(
    axios.isCancel(error) ||
      error?.code === 'ERR_CANCELED' ||
      error?.name === 'CanceledError' ||
      error?.name === 'AbortError'
  );

/**
 * Runs an async action with an AbortController and tracks its loading state.
 * Aborts in-flight work on unmount and on history navigation / bfcache restore
 * so buttons never stay stuck on a loading spinner after pressing Back.
 * Cancellation errors are silently ignored so callers do not show error toasts.
 */
export const useAsyncAction = () => {
  const [loading, setLoading] = useState(false);
  const mountedRef = useRef(true);
  const controllerRef = useRef(null);

  const cancelActive = useCallback(() => {
    if (controllerRef.current) {
      controllerRef.current.abort();
      controllerRef.current = null;
    }
    if (mountedRef.current) setLoading(false);
  }, []);

  const run = useCallback(async (fn) => {
    if (!mountedRef.current) return undefined;
    if (controllerRef.current) controllerRef.current.abort();

    const controller = new AbortController();
    controllerRef.current = controller;
    setLoading(true);

    try {
      return await fn(controller.signal);
    } catch (error) {
      if (isCancelError(error)) return undefined;
      throw error;
    } finally {
      if (controllerRef.current === controller) {
        controllerRef.current = null;
        if (mountedRef.current) setLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    mountedRef.current = true;

    const handleNavigation = (event) => {
      if (event.type === 'pageshow' && !event.persisted) return;
      cancelActive();
    };

    window.addEventListener('popstate', handleNavigation);
    window.addEventListener('pageshow', handleNavigation);

    return () => {
      mountedRef.current = false;
      window.removeEventListener('popstate', handleNavigation);
      window.removeEventListener('pageshow', handleNavigation);
      cancelActive();
    };
  }, [cancelActive]);

  return { loading, run };
};

export default useAsyncAction;
