// The server works in 0 to 1. Every score on screen is shown out of 100, to 3 decimals.
export const formatScore = (score) => (Number(score || 0) * 100).toFixed(3);

// Lower is better. Mirrors the server, which stays the authority on real scores.
export const costIfRight = (confidence) =>
  confidence === "FH" ? 0 : ((100 - confidence) / 100) ** 2;

export const costIfWrong = (confidence, freeHitsLeft) => {
  if (confidence === "FH") return freeHitsLeft > 0 ? 0.25 : 1;
  return (confidence / 100) ** 2;
};

// Adds `points` (number, or null when the game does not count) to rows sorted by start time.
export function withPoints(rows, rules) {
  let freeHitsLeft = rules.maxFreeHits;
  let skipsLeft = rules.maxLeaves;
  return rows.map((row) => {
    if (!row.winner?._id) return { ...row, points: null, outcome: "pending" };
    if (!row.predictedTeam?._id) {
      const free = skipsLeft > 0;
      skipsLeft -= 1;
      return {
        ...row,
        points: free ? null : rules.extraLeaveScore,
        outcome: "skipped",
      };
    }
    const right = row.predictedTeam._id === row.winner._id;
    const points = right
      ? costIfRight(row.confidence)
      : costIfWrong(row.confidence, freeHitsLeft);
    if (row.confidence === "FH") freeHitsLeft -= 1;
    return { ...row, points, outcome: right ? "right" : "wrong" };
  });
}
