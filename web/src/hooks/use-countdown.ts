'use client';

import { useCallback, useEffect, useState } from 'react';

export function useCountdown(initialSeconds = 0) {
  const [secondsLeft, setSecondsLeft] = useState(
    initialSeconds > 0 ? Math.ceil(initialSeconds) : 0,
  );
  const isActive = secondsLeft > 0;

  useEffect(() => {
    if (!isActive) {
      return;
    }

    const intervalId = window.setInterval(() => {
      setSecondsLeft((prev) => (prev > 1 ? prev - 1 : 0));
    }, 1000);

    return () => {
      window.clearInterval(intervalId);
    };
  }, [isActive]);

  const start = useCallback((seconds: number) => {
    setSecondsLeft(Math.max(0, Math.ceil(seconds)));
  }, []);

  const reset = useCallback(() => {
    setSecondsLeft(0);
  }, []);

  return { secondsLeft, start, reset };
}
