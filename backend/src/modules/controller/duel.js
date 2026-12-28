'use strict';

const Team = require('../../models/mongoDB/team')
const constants = require('../../utils/constants')
const duels = require('../../utils/duels')

/**
 * The duels: rounds, table, and the signed-in player's current one.
 * @param  {Object} req request object
 * @param  {Object} res response object
 */
exports.getDuels = async (req, res) => {
	try {
		const me = req.body.userUID
		const data = await duels.syncDuels()
		const { games, users, rounds, predictions, standings } = data
		const teams = new Map((await Team.find().lean()).map((team) => [String(team._id), team.shortName]))
		const names = new Map(users.map((user) => [user.userUID, user.username]))
		const player = (uid) => uid && { username: names.get(uid) || 'Former player', isMe: uid === me }

		// A pick is only shown once its game has started, except your own.
		const pickOf = (uid, game) => {
			if (!uid || (uid !== me && !duels.hasStarted(game))) return null
			const pick = predictions.find((p) => p.userUID === uid && String(p.gameId) === String(game._id))
			return {
				team: pick ? teams.get(String(pick.predictedTeamId)) : null,
				confidence: pick ? pick.confidence : null,
				points: game.winner ? standings[uid]?.costs[game._id] ?? constants.PREDICTION_INFO.EXTRA_LEAVES_SCORE : null,
			}
		}

		const view = rounds.map((round) => ({
			number: round._id,
			kind: round.kind,
			done: duels.isDone(round, data),
			gamesMissing: Math.max(0, duels.PLAN[round._id - 1].size - duels.gamesOf(round, data).length),
			games: duels.gamesOf(round, data).map((game) => ({
				gameId: game._id,
				gameNumber: game.gameNumber,
				startTime: game.startTime,
				started: duels.hasStarted(game),
				teams: [game.team1, game.team2].map((id) => teams.get(String(id))),
				winner: game.winner ? teams.get(String(game.winner)) : null,
			})),
			duels: duels.judge(round, data).map(({ a, b, ...duel }) => ({
				...duel,
				a: player(a),
				b: player(b),
				...([a, b].includes(me) && {
					picks: duels.gamesOf(round, data).map((game) => ({ a: pickOf(a, game), b: pickOf(b, game) })),
				}),
			})),
		}))

		const [firstId] = rounds.length ? [] : duels.pickGames(null, 1, data)
		const firstGame = firstId && games.find((game) => String(game._id) === String(firstId))
		return res
			.status(constants.STATUS_CODE.SUCCESS_STATUS)
			.send({
				drawTime: firstGame ? new Date(firstGame.startTime - duels.FIRST_DRAW_BEFORE) : null,
				rounds: view,
				table: duels.duelTable(data).map(({ uid, ...row }, i) => ({ ...row, ...player(uid), position: i + 1 })),
			})
	} catch (error) {
		console.log(`Error in duel ${error}`)
		return res
			.status(constants.STATUS_CODE.INTERNAL_SERVER_ERROR_STATUS)
			.send(error.message)
	}
}
