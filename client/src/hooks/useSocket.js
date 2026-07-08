import { useEffect, useRef } from 'react';
import socketService from '../services/socket';

/**
 * F02: Fixed infinite re-render loop caused by `callback` reference changing on every render.
 * Solution: Store the latest callback in a ref (stable reference), only add/remove the actual
 * socket listener when the `event` name changes — not on every render.
 */
export const useSocket = (event, callback) => {
  // Keep latest callback in a ref to avoid stale closures without causing re-subscriptions
  const callbackRef = useRef(callback);
  useEffect(() => {
    callbackRef.current = callback;
  }, [callback]);

  useEffect(() => {
    // Stable wrapper that always calls the latest callback version
    const stableHandler = (...args) => callbackRef.current(...args);
    socketService.subscribe(event, stableHandler);
    return () => {
      socketService.unsubscribe(event, stableHandler);
    };
  }, [event]); // Only re-subscribe when event name changes
};

export default useSocket;
