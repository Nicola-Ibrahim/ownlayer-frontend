"use client";

import { useSyncExternalStore } from "react";

let currentMinute = Math.floor(Date.now() / 60_000) * 60_000;

function subscribeToClock(notify: () => void) {
  const timer = window.setInterval(() => {
    currentMinute = Math.floor(Date.now() / 60_000) * 60_000;
    notify();
  }, 60_000);
  return () => window.clearInterval(timer);
}

const getClockSnapshot = () => currentMinute;
const getServerClockSnapshot = () => 0;

export function useCurrentMinute() {
  return useSyncExternalStore(subscribeToClock, getClockSnapshot, getServerClockSnapshot);
}
