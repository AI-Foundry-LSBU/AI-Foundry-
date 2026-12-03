import { useEffect, useState } from "react";
import { useApp } from "../context/AppContext";
import { requestJson } from "./apiRequest";

const unavailableMessage = "Potential benefits are unavailable. Check that the backend is running and try again.";

function statedAmount(value) {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function reviewAmounts(items, unit) {
  return (items ?? []).filter((item) => item.unit === unit && item.estimated != null);
}

// A completed opportunity is already in the measured report. An entered amount
// replaces the earlier review figure for that unit so the two cannot disagree.
export function potentialBenefits(reviews) {
  const benefits = [];
  for (const review of reviews ?? []) {
    if (review.recommendation !== "worth_pursuing" || review.status === "completed") continue;
    const items = review.benefits ?? [];
    const statedHours = statedAmount(review.statedHoursPerMonth);
    const statedMoney = statedAmount(review.statedSavingsPerYear);
    if (statedHours == null && statedMoney == null) {
      benefits.push(...items);
      continue;
    }
    benefits.push(...(statedHours == null ? reviewAmounts(items, "Hours/month") : [{
      unit: "Hours/month", estimated: statedHours, category: "efficiency", description: "Time saved"
    }]));
    benefits.push(...(statedMoney == null ? reviewAmounts(items, "GBP/year") : [{
      unit: "GBP/year", estimated: statedMoney, category: "financial", description: "Money saved"
    }]));
  }
  const sum = (unit) => benefits.filter((item) => item.unit === unit).reduce((total, item) => total + item.estimated, 0);
  return { hours: sum("Hours/month"), savings: sum("GBP/year"), benefits };
}

export function usePotentialBenefits() {
  const { currentUser, role } = useApp();
  const isLive = role === currentUser?.role && role !== "Staff";
  const email = isLive ? currentUser.email : null;
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState(null);

  useEffect(() => {
    if (!email) return undefined;
    const controller = new AbortController();
    requestJson(email, "/benefit-reviews", { signal: controller.signal }, unavailableMessage).then(
      (data) => { if (!controller.signal.aborted) setResult({ email, attempt, data }); },
      (error) => { if (!controller.signal.aborted) setResult({ email, attempt, error }); }
    );
    return () => controller.abort();
  }, [email, attempt]);

  const current = result?.email === email && result?.attempt === attempt ? result : null;
  const reviews = current?.data ?? [];
  const summed = potentialBenefits(reviews);
  return {
    isLive,
    reviews,
    benefits: summed.benefits,
    hours: summed.hours,
    savings: summed.savings,
    error: current?.error,
    loading: isLive && !current,
    retry: () => setAttempt((previous) => previous + 1)
  };
}
