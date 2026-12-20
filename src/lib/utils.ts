import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatRelativePosted(isoDate: string): {
  label: string;
  isUltraFresh: boolean;
} {
  const diffMs = Math.max(0, Date.now() - new Date(isoDate).getTime());
  const mins = Math.floor(diffMs / 60000);
  if (mins < 60) {
    return {
      label: mins <= 1 ? "Posted 1 min ago" : `Posted ${mins} mins ago`,
      isUltraFresh: true,
    };
  }
  const hours = Math.floor(mins / 60);
  if (hours < 24) {
    return {
      label: hours === 1 ? "Posted 1 hr ago" : `Posted ${hours} hrs ago`,
      isUltraFresh: false,
    };
  }
  const days = Math.floor(hours / 24);
  return {
    label: days === 1 ? "Posted 1 day ago" : `Posted ${days} days ago`,
    isUltraFresh: false,
  };
}

export function formatCompensation(
  min: number | null,
  max: number | null,
  currency: "INR" | "USD" | "EUR" | "GBP",
  period: "year" | "month" | "hour" | "stipend_month"
): string {
  if (min === null && max === null) return "Comp undisclosed";

  const symbol =
    currency === "INR"
      ? "₹"
      : currency === "EUR"
        ? "€"
        : currency === "GBP"
          ? "£"
          : "$";

  const formatNum = (val: number) => {
    if (currency === "INR") {
      if (val >= 100000) return `${(val / 100000).toFixed(val % 100000 === 0 ? 0 : 1)}L`;
      if (val >= 1000) return `${Math.round(val / 1000)}k`;
      return String(val);
    }
    if (val >= 1000) return `${Math.round(val / 1000)}k`;
    return String(val);
  };

  const range =
    min !== null && max !== null && min !== max
      ? `${symbol}${formatNum(min)}–${symbol}${formatNum(max)}`
      : `${symbol}${formatNum(min ?? max ?? 0)}`;

  const suffix =
    period === "year"
      ? "/yr"
      : period === "month"
        ? "/mo"
        : period === "hour"
          ? "/hr"
          : "/mo stipend";

  return `${range} ${currency}${suffix}`;
}
