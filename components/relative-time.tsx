"use client";

import { useEffect, useState } from "react";
import { formatTimeAgo } from "@/lib/utils";

interface RelativeTimeProps {
  date: string | Date | number;
  className?: string;
}

export function RelativeTime({ date, className }: RelativeTimeProps) {
  const [formattedTime, setFormattedTime] = useState("Recently");

  useEffect(() => {
    const updateTime = () => setFormattedTime(formatTimeAgo(date));
    updateTime();

    const intervalId = window.setInterval(updateTime, 60_000);
    return () => window.clearInterval(intervalId);
  }, [date]);

  return <span className={className}>{formattedTime}</span>;
}
