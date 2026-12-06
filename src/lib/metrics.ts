export function speedPercentageOfPlan(
  measuredMbps: number,
  subscribedMbps: number
): number {
  if (
    !Number.isFinite(measuredMbps) ||
    measuredMbps <= 0 ||
    !Number.isFinite(subscribedMbps) ||
    subscribedMbps <= 0
  ) {
    return 0;
  }

  return Math.min(100, Math.round((measuredMbps / subscribedMbps) * 100));
}
