export const ROUND_NAMES = { duel: "Duel", semi: "Semi-finals", final: "Final" };

export const roundTitle = (round) =>
  round.kind === "duel" ? `Duel ${round.number} of 6` : ROUND_NAMES[round.kind];

export const opponentName = (duel, player) =>
  player ? player.username : duel.bye ? "Bye" : "League average";

// The same duel with the signed-in player first, or null when they are not in it.
export function fromMySide(duel) {
  if (duel.a.isMe) return duel;
  if (!duel.b?.isMe) return null;
  return {
    ...duel,
    a: duel.b,
    b: duel.a,
    scoreA: duel.scoreB,
    scoreB: duel.scoreA,
    result: { a: "b", b: "a" }[duel.result] || duel.result,
    picks: duel.picks.map(({ a, b }) => ({ a: b, b: a })),
  };
}

// What to say about a duel that has the signed-in player first.
export function duelStatus(duel, round) {
  const knockout = round.kind !== "duel";
  const them = opponentName(duel, duel.b);
  if (duel.bye) return "No opponent this time. You go through.";
  if (duel.result === "draw") return "A draw. 1 point each.";
  if (duel.result === "a")
    return round.kind === "final" ? "You won the final!" : knockout ? "You're through to the final!" : "You won. 2 points.";
  if (duel.result === "b") return knockout ? `${them} won this one.` : `${them} won. No points this time.`;
  if (duel.scoreA === null) return `First game: ${round.games[0]?.teams.join(" v ")}.`;
  if (duel.scoreA === duel.scoreB) return "All level so far.";
  return duel.scoreA < duel.scoreB ? "You're ahead. Lower is better." : `${them} is ahead. Lower is better.`;
}
