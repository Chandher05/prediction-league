'use strict';

const Game = require('../models/mongoDB/game')
const Users = require('../models/mongoDB/users')
const Prediction = require('../models/mongoDB/prediction')
const constants = require('./constants')
const { computeStandings, byRank } = require('./scoring')
const { syncDuels } = require('./duels')

const { MAX_LEAVES_PER_PLAYER, MAX_FH_PER_PLAYER, MAX_IMPACT_PER_PLAYER } = constants.PREDICTION_INFO

const updateLeaderboard = async () => {
	const users = await Users.find({ isActive: true })
	const games = await Game.find({ winner: { $ne: null } }).sort('startTime gameNumber')
	const predictions = await Prediction.find({ gameId: { $in: games.map((game) => game._id) }, isConsidered: true })
	const standings = computeStandings(users.map((user) => user.userUID), games, predictions)

	for (const user of users) {
		user.totalScore = standings[user.userUID].score
		user.scoredGames = standings[user.userUID].scoredGames
	}
	users.sort(byRank)

	let position = 1
	for (const user of users) {
		const { leavesTaken, freeHitsUsed, impactsUsed } = standings[user.userUID]
		const update = { totalScore: user.totalScore, scoredGames: user.scoredGames }
		// isAdmin marks a strategy bot, which has no place on the table
		if (!user.isAdmin) {
			update.positionOnLeaderoard = position++
			update.leavesRemaining = Math.max(0, MAX_LEAVES_PER_PLAYER - leavesTaken)
			update.freeHitsRemaining = Math.max(0, MAX_FH_PER_PLAYER - freeHitsUsed)
		}
		const change = { $set: update }
		// $min so that "disable impact for all users" is not undone by the next result
		if (!user.isAdmin) change.$min = { impactRemaining: Math.max(0, MAX_IMPACT_PER_PLAYER - impactsUsed) }
		await Users.updateOne({ _id: user._id }, change)
	}
	// The duels are a side contest: a problem there must not stop a result from being saved.
	await syncDuels().catch((err) => console.error(`Could not update duels: ${err.message}`))
}

module.exports = updateLeaderboard
