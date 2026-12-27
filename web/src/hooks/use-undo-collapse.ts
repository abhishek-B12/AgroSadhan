'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

export interface PendingUndoEntry {
  id: string;
  label: string;
}

interface PendingTask {
  timer: ReturnType<typeof setTimeout>;
  commit: () => void | Promise<void>;
}

export function useUndoCollapse(delayMs = 5000, commitOnUnload = false) {
  const [pendingEntries, setPendingEntries] = useState<PendingUndoEntry[]>([]);
  const tasksRef = useRef<Map<string, PendingTask>>(new Map());
  const commitOnUnloadRef = useRef(commitOnUnload);

  useEffect(() => {
    commitOnUnloadRef.current = commitOnUnload;
  }, [commitOnUnload]);

  const clearTask = useCallback((id: string) => {
    const task = tasksRef.current.get(id);
    if (task) {
      clearTimeout(task.timer);
      tasksRef.current.delete(id);
    }
  }, []);

  const flushAll = useCallback(() => {
    const pending = [...tasksRef.current.values()];
    tasksRef.current.clear();
    for (const task of pending) {
      clearTimeout(task.timer);
      void task.commit();
    }
  }, []);

  useEffect(() => {
    const map = tasksRef.current;
    const handlePageLeave = () => {
      if (commitOnUnloadRef.current && map.size > 0) {
        flushAll();
      }
    };
    window.addEventListener('beforeunload', handlePageLeave);
    window.addEventListener('pagehide', handlePageLeave);
    return () => {
      window.removeEventListener('beforeunload', handlePageLeave);
      window.removeEventListener('pagehide', handlePageLeave);
      if (commitOnUnloadRef.current && map.size > 0) {
        flushAll();
      } else {
        for (const task of map.values()) clearTimeout(task.timer);
        map.clear();
      }
    };
  }, [flushAll]);

  const scheduleCollapse = useCallback(
    (id: string, label: string, onCommit: () => void | Promise<void>) => {
      clearTask(id);
      setPendingEntries((prev) => [
        ...prev.filter((item) => item.id !== id),
        { id, label },
      ]);

      const timer = setTimeout(() => {
        const current = tasksRef.current.get(id);
        tasksRef.current.delete(id);
        setPendingEntries((prev) => prev.filter((item) => item.id !== id));
        if (current) {
          void current.commit();
        }
      }, delayMs);

      tasksRef.current.set(id, { timer, commit: onCommit });
    },
    [clearTask, delayMs],
  );

  const undo = useCallback(
    (id: string) => {
      clearTask(id);
      setPendingEntries((prev) => prev.filter((item) => item.id !== id));
    },
    [clearTask],
  );

  const isCollapsed = useCallback(
    (id: string) => pendingEntries.some((item) => item.id === id),
    [pendingEntries],
  );

  return {
    pendingEntries,
    scheduleCollapse,
    undo,
    isCollapsed,
    flushAll,
  };
}
