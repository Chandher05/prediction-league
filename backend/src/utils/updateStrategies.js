'use strict';

const Game = require('../models/mongoDB/game')
const Prediction = require('../models/mongoDB/prediction')
const Strategy = require('../models/mongoDB/strategy')
const constants = require('./constants')

const { TOSS_WINNER, TOSS_LOSER, BATTING_FIRST, BOWLING_FIRST } = constants.STRATEGY

// Re-make every strategy bot's prediction from the toss and batting order.
const updateStrategy = async (gameId) => {
	const game = await Game.findById(gameId)
	const otherTeam = (team) => team && (String(team) === String(game.team1) ? game.team2 : game.team1)
	const picks = {
		[TOSS_WINNER]: game.toss,
		[TOSS_LOSER]: otherTeam(game.toss),
		[BATTING_FIRST]: game.battingFirst,
		[BOWLING_FIRST]: otherTeam(game.battingFirst),
	}

	for (const strategy of await Strategy.find()) {
		await Prediction.updateMany({ userUID: strategy.userUID, gameId }, { isConsidered: false })
		const predictedTeamId = picks[strategy.typeOfStrategy]
		if (!predictedTeamId) continue
		await Prediction.create({
			confidence: strategy.confidence,
			predictedTeamId,
			userUID: strategy.userUID,
			gameId,
			isStrategy: true,
		})
	}
}

module.exports = updateStrategy
