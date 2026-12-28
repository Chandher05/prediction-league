'use strict';

const cron = require('node-cron')
const Game = require('../models/mongoDB/game')
const Team = require('../models/mongoDB/team')
const updateLeaderboard = require('./updateLeaderboard')
const updateStrategy = require('./updateStrategies')
const { syncDuels } = require('./duels')
const { cricapi, canonicalName, teamFinder } = require('./cricapi')

/**
 * Fetch a game's result from CricAPI and save it.
 * @returns {Boolean} false when the match has not ended yet
 */
const fetchResult = async (game) => {
	const { data } = await cricapi('match_info', { id: game.cricApiMatchId })
	if (!data) throw new Error('CricAPI returned no match')
	if (!data.matchEnded) return false

	const teams = data.teams || []
	const winnerPlayed = teams.some((team) => canonicalName(team) === canonicalName(data.matchWinner))
	// No winner among the teams means the match was abandoned.
	if (data.matchWinner && winnerPlayed) {
		const findTeam = teamFinder(await Team.find({ _id: { $in: [game.team1, game.team2] } }))
		const winner = findTeam(data.matchWinner)
		if (!winner) throw new Error(`Winner "${data.matchWinner}" is not one of this game's teams`)
		const toss = findTeam(data.tossWinner)
		const otherTeam = String(toss) === String(game.team1) ? game.team2 : game.team1
		game.winner = winner
		game.toss = toss || null
		game.battingFirst = toss ? (String(data.tossChoice).toLowerCase().startsWith('bowl') ? otherTeam : toss) : null
	}
	game.matchEnded = true
	await game.save()
	await updateStrategy(game._id)
	await updateLeaderboard()
	return true
}

const updatePendingGames = async () => {
	try {
		const now = new Date()
		const games = await Game.find({
			startTime: { $lte: now, $gte: new Date(now - 8 * 60 * 60 * 1000) },
			matchEnded: { $ne: true },
			cricApiMatchId: { $nin: ['', null] },
		}).sort('startTime')
		for (const game of games) {
			try {
				const ended = await fetchResult(game)
				console.log(`Game ${game.gameNumber}: ${ended ? 'result saved' : 'still in progress'}`)
			} catch (err) {
				console.error(`Game ${game.gameNumber}: could not update winner: ${err.message}`)
			}
		}
	} catch (err) {
		console.error(`Could not update match winners: ${err.message}`)
	}
}

const startWinnerCron = () => cron.schedule('*/10 * * * *', async () => {
	await updatePendingGames()
	// Duels must be drawn on time even when nobody opens the app.
	await syncDuels().catch((err) => console.error(`Could not update duels: ${err.message}`))
})

module.exports = { fetchResult, updatePendingGames, startWinnerCron }
