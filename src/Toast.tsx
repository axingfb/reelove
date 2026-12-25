import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { appConfig } from "./app.config";

export function Toast({ children, duration = appConfig.player.toastMs, action = false }: {
  children: ReactNode; duration?: number; action?: boolean;
}) {
  return <div className={action ? "top-toast saved-undo" : "top-toast"} role="status"
    style={{ animationDelay: `0ms, ${Math.max(0, duration - 240)}ms` }}>{children}</div>;
}

export function useToast() {
  const sequence = useRef(0);
  const [item, setItem] = useState<{ text: string; id: number }>();
  const notify = useCallback((text: string) => {
    setItem(text ? { text, id: ++sequence.current } : undefined);
  }, []);
  useEffect(() => {
    if (!item) return;
    const timer = window.setTimeout(() => setItem(undefined), appConfig.player.toastMs);
    return () => window.clearTimeout(timer);
  }, [item]);
  return { notify, toast: item && <Toast key={item.id}>{item.text}</Toast> };
}
