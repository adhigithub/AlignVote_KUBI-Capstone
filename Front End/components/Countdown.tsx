"use client";
import { useEffect, useState } from "react";

export default function Countdown({ until }: { until: number }) {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    setNow(Date.now());
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  if (now === null) return <span>--</span>;
  const s = Math.max(0, Math.floor((until - now) / 1000));
  if (s === 0) return <span>Final</span>;
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60;
  return <span>{h}h {String(m).padStart(2, "0")}m {String(sec).padStart(2, "0")}s left to cancel</span>;
}
