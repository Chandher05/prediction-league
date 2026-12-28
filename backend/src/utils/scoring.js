'use strict';

const constants = require('./constants')

const { MAX_FH_PER_PLAYER, MAX_LEAVES_PER_PLAYER, EXTRA_LEAVES_SCORE } = constants.PREDICTION_INFO

// Points for one prediction. Lower is better.
const pointsFor = (confidence, isRight, freeHitsUsed) => {
	if (confidence === 'FH') {
		if (isRight) return 0
		return freeHitsUsed < MAX_FH_PER_PLAYER ? 0.25 : 1
	}
	const error = (isRight ? 100 - confidence : Number(confidence)) / 100
	return error * error
}

/**
 * Play the season through once per user.
 * @param  {Array} userUIDs
 * @param  {Array} games with a winner, ordered by start time
 * @param  {Array} predictions considered predictions for those games
 * @returns {Object} by userUID: { score, history (score after each game, Infinity before the first), costs (points by gameId), scoredGames, leavesTaken, freeHitsUsed, impactsUsed }
 */
const computeStandings = (userUIDs, games, predictions) => {
	const byGameAndUser = new Map(predictions.map((p) => [`${p.gameId}:${p.userUID}`, p]))
	const standings = {}
	for (const userUID of userUIDs) {
		let total = 0, scoredGames = 0
		const result = { score: 0, history: [], costs: {}, scoredGames: 0, leavesTaken: 0, freeHitsUsed: 0, impactsUsed: 0 }
		for (const game of games) {
			const prediction = byGameAndUser.get(`${game._id}:${userUID}`)
			if (prediction) {
				const isRight = String(prediction.predictedTeamId) === String(game.winner)
				const points = pointsFor(prediction.confidence, isRight, result.freeHitsUsed)
				total += points
				result.costs[game._id] = points
				scoredGames += 1
				if (prediction.confidence === 'FH') result.freeHitsUsed += 1
				if (prediction.isImpact) result.impactsUsed += 1
			} else {
				result.leavesTaken += 1
				if (result.leavesTaken > MAX_LEAVES_PER_PLAYER) {
					total += EXTRA_LEAVES_SCORE
					scoredGames += 1
				}
			}
			result.score = scoredGames ? Number((total / scoredGames).toFixed(7)) : 0
			result.history.push(scoredGames ? result.score : Infinity)
		}
		result.scoredGames = scoredGames
		standings[userUID] = result
	}
	return standings
}

// Leaderboard order: lowest score first, players without a score yet last.
const byRank = (a, b) => !a.scoredGames - !b.scoredGames || a.totalScore - b.totalScore

module.exports = { pointsFor, computeStandings, byRank }
