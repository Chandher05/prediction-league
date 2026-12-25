const Game = require('../../models/mongoDB/game');
const Team = require('../../models/mongoDB/team');
const Prediction = require('../../models/mongoDB/prediction');
const Users = require('../../models/mongoDB/users');
const constants = require('../../utils/constants');
const updateLeaderboard = require('../../utils/updateLeaderboard');
const updateStrategy = require('../../utils/updateStrategies');
const hasImpactLeft = require('../../utils/hasImpactLeft');
const { fetchResult } = require('../../utils/updateMatchWinner');

/**
 * Get all games in database.
 * @param  {Object} req request object
 * @param  {Object} res response object
 */
exports.getAllGames = async (req, res) => {
	try {

		let allTeams
		allTeams = await Team.find()

		let teamObj = {}
		for (var team of allTeams) {
			teamObj[team._id] = team
		}

		let allGames
		allGames = await Game.find().sort('startTime')

		let gameData = []
		for (var game of allGames) {
			gameData.push({
				gameId: game._id,
				gameNumber: game.gameNumber,
				team1: teamObj[game.team1],
				team2: teamObj[game.team2],
				startTime: game.startTime,
				toss: game.toss in teamObj? teamObj[game.toss]: {},
				battingFirst: game.battingFirst in teamObj? teamObj[game.battingFirst]: {},
				winner: game.winner in teamObj? teamObj[game.winner]: {}
			})
		}


		return res
			.status(constants.STATUS_CODE.CREATED_SUCCESSFULLY_STATUS)
			.send(gameData)
	} catch (error) {
		console.log(`Error while getting all games ${error}`)
		return res
			.status(constants.STATUS_CODE.INTERNAL_SERVER_ERROR_STATUS)
			.send(error.message)
	}
}


/**
 * Get game ny id from database.
 * @param  {Object} req request object
 * @param  {Object} res response object
 */
 exports.getGameById = async (req, res) => {
	try {

		let allTeams
		allTeams = await Team.find()

		let teamObj = {}
		for (var team of allTeams) {
			teamObj[team._id] = team
		}

		let game = await Game.findById(req.params.gameId)
		if (!game) {
			return res.status(constants.STATUS_CODE.NOT_FOUND_STATUS).send("Game not found")
		}

		let gameData = {
				gameId: game._id,
				gameNumber: game.gameNumber,
				team1: teamObj[game.team1],
				team2: teamObj[game.team2],
				startTime: game.startTime,
				toss: game.toss in teamObj? teamObj[game.toss]: {},
				battingFirst: game.battingFirst in teamObj? teamObj[game.battingFirst]: {},
				winner: game.winner in teamObj? teamObj[game.winner]: {}
			}


		return res
			.status(constants.STATUS_CODE.CREATED_SUCCESSFULLY_STATUS)
			.send(gameData)
	} catch (error) {
		console.log(`Error while getting all games ${error}`)
		return res
			.status(constants.STATUS_CODE.INTERNAL_SERVER_ERROR_STATUS)
			.send(error.message)
	}
}

/**
 * Get list of games that have not started in database.
 * @param  {Object} req request object
 * @param  {Object} res response object
 */
exports.scheduledGames = async (req, res) => {
	try {

		let allTeams
		allTeams = await Team.find()

		let teamObj = {}
		for (var team of allTeams) {
			teamObj[team._id] = team
		}

		let allGames = await Game.find({ startTime: { $gt: new Date() } }).sort('startTime')
		let myPredictions = await Prediction.find({
			userUID: req.body.userUID,
			gameId: { $in: allGames.map((game) => game._id) },
			isConsidered: true
		})
		let myPredictionByGame = {}
		for (var prediction of myPredictions) {
			myPredictionByGame[prediction.gameId] = {
				confidence: prediction.confidence,
				predictedTeamId: prediction.predictedTeamId,
				predictionTime: prediction.predictionTime
			}
		}

		let gameData = []
		for (var game of allGames) {
			gameData.push({
				gameId: game._id,
				gameNumber: game.gameNumber,
				team1: teamObj[game.team1],
				team2: teamObj[game.team2],
				startTime: game.startTime,
				myPrediction: myPredictionByGame[game._id] || null
			})
		}


		return res
			.status(constants.STATUS_CODE.CREATED_SUCCESSFULLY_STATUS)
			.send(gameData)
	} catch (error) {
		console.log(`Error while getting scheduled game ${error}`)
		return res
			.status(constants.STATUS_CODE.INTERNAL_SERVER_ERROR_STATUS)
			.send(error.message)
	}
}

/**
 * Get list of games that have started/completed in database.
 * @param  {Object} req request object
 * @param  {Object} res response object
 */
exports.completedGames = async (req, res) => {
	try {

		let allTeams
		allTeams = await Team.find()

		let teamObj = {}
		for (var team of allTeams) {
			teamObj[team._id] = team
		}

		let allGames
		allGames = await Game.find({
			startTime: {
				$lte: new Date()
			}
		})
		.sort('startTime')

		let gameData = []
		for (var game of allGames) {
			gameData.push({
				gameId: game._id,
				gameNumber: game.gameNumber,
				team1: teamObj[game.team1],
				team2: teamObj[game.team2],
				startTime: game.startTime,
				toss: game.toss in teamObj? teamObj[game.toss]: {},
				battingFirst: game.battingFirst in teamObj? teamObj[game.battingFirst]: {},
				winner: game.winner in teamObj? teamObj[game.winner]: {}
			})
		}


		return res
			.status(constants.STATUS_CODE.CREATED_SUCCESSFULLY_STATUS)
			.send(gameData)
	} catch (error) {
		console.log(`Error while getting scheduled game ${error}`)
		return res
			.status(constants.STATUS_CODE.INTERNAL_SERVER_ERROR_STATUS)
			.send(error.message)
	}
}

/**
 * Add a game.
 * @param  {Object} req request object
 * @param  {Object} res response object
 */
exports.addGame = async (req, res) => {
	try {		

		if (!req.body.startTime || isNaN(new Date(req.body.startTime))) {
			return res
				.status(constants.STATUS_CODE.BAD_REQUEST_ERROR_STATUS)
				.send("A valid start time is required")
		}

		var existingGame = await Game.find({
			gameNumber: req.body.gameNumber
		})

		if (existingGame.length > 0) {
			return res
				.status(constants.STATUS_CODE.CONFLICT_ERROR_STATUS)
				.send("Game number already exists")
		}

		existingGame = req.body.cricApiMatchId ? await Game.find({
			cricApiMatchId: req.body.cricApiMatchId
		}) : []

		if (existingGame.length > 0) {
			return res
				.status(constants.STATUS_CODE.CONFLICT_ERROR_STATUS)
				.send("Game API ID already exists")
		}

		if (req.body.team1 == req.body.team2) {
			return res
				.status(constants.STATUS_CODE.CONFLICT_ERROR_STATUS)
				.send("Team 1 and 2 cannot be the same")
		}
		
		let teamInfo

		teamInfo = await Team.findById(req.body.team1)

		if (!teamInfo) {
			return res
				.status(constants.STATUS_CODE.CONFLICT_ERROR_STATUS)
				.send("Team 1 does not exist")
		}

		teamInfo = await Team.findById(req.body.team2)

		if (!teamInfo) {
			return res
				.status(constants.STATUS_CODE.CONFLICT_ERROR_STATUS)
				.send("Team 2 does not exist")
		}

		const gameData = new Game({
			gameNumber: req.body.gameNumber,
			team1: req.body.team1,
			team2: req.body.team2,
			startTime: req.body.startTime,
			cricApiMatchId: req.body.cricApiMatchId,
			battingFirst: null,
			toss: null,
			winner: null
		})

		await gameData.save()

		return res
			.status(constants.STATUS_CODE.CREATED_SUCCESSFULLY_STATUS)
			.send({
				createdGame: gameData._id
			})

	} catch (error) {
		console.log(`Error in adding a game ${error}`)
		return res
			.status(constants.STATUS_CODE.INTERNAL_SERVER_ERROR_STATUS)
			.send(error.message)
	}
}

/**
 * Update a game.
 * @param  {Object} req request object
 * @param  {Object} res response object
 */
exports.updateGame = async (req, res) => {
	try {	


		if (!req.body.startTime || isNaN(new Date(req.body.startTime))) {
			return res
				.status(constants.STATUS_CODE.BAD_REQUEST_ERROR_STATUS)
				.send("A valid start time is required")
		}

		for (const field of ["winner", "toss", "battingFirst"]) {
			req.body[field] = req.body[field] || ""
		}

		var oldValues = await Game.findById(req.body.gameId)
		if (!oldValues) {
			return res.status(constants.STATUS_CODE.NOT_FOUND_STATUS).send("Game not found")
		}

		var existingGame = await Game.find({
			_id: {
				$ne: req.body.gameId
			},
			gameNumber: req.body.gameNumber
		})

		if (existingGame.length > 0) {
			return res
				.status(constants.STATUS_CODE.CONFLICT_ERROR_STATUS)
				.send("Game number already exists")
		}

		if (req.body.team1 == req.body.team2) {
			return res
				.status(constants.STATUS_CODE.CONFLICT_ERROR_STATUS)
				.send("Team 1 and 2 cannot be the same")
		}
		

		if (req.body.winner != req.body.team1 && req.body.winner != req.body.team2 && req.body.winner != "") {
			return res
				.status(constants.STATUS_CODE.CONFLICT_ERROR_STATUS)
				.send("Winner is required in request. Winner must be blank or from one of the teams playing the game")
		}


		if (req.body.battingFirst != req.body.team1 && req.body.battingFirst != req.body.team2 && req.body.battingFirst != "") {
			return res
				.status(constants.STATUS_CODE.CONFLICT_ERROR_STATUS)
				.send("Team batting first is required in request. Team batting first must be blank or from one of the teams playing the game")
		}


		if (req.body.toss != req.body.team1 && req.body.toss != req.body.team2 && req.body.toss != "") {
			return res
				.status(constants.STATUS_CODE.CONFLICT_ERROR_STATUS)
				.send("Team winning toss is required in request. Team winning toss must be blank or from one of the teams playing the game")
		}

		if (req.body.winner != "" && (req.body.battingFirst == "" || req.body.toss == "")) {
			return res
				.status(constants.STATUS_CODE.CONFLICT_ERROR_STATUS)
				.send("Team winning toss and batting first must not be blank if winner is provided")
		}

		let teamInfo

		teamInfo = await Team.findById(req.body.team1)

		if (!teamInfo) {
			return res
				.status(constants.STATUS_CODE.CONFLICT_ERROR_STATUS)
				.send("Team 1 does not exist")
		}

		teamInfo = await Team.findById(req.body.team2)

		if (!teamInfo) {
			return res
				.status(constants.STATUS_CODE.CONFLICT_ERROR_STATUS)
				.send("Team 2 does not exist")
		}

		// Move predictions only from teams that are no longer in the game.
		const oldTeams = [oldValues.team1, oldValues.team2].map(String)
		const newTeams = [req.body.team1, req.body.team2].map(String)
		const removedTeams = oldTeams.filter((team) => !newTeams.includes(team))
		const addedTeams = newTeams.filter((team) => !oldTeams.includes(team))
		for (const [index, team] of removedTeams.entries()) {
			await Prediction.updateMany(
				{ gameId: oldValues._id, predictedTeamId: team },
				{ predictedTeamId: addedTeams[index] }
			)
		}

		await Game.findByIdAndUpdate(
			req.body.gameId,
			{
				gameNumber: req.body.gameNumber,
				team1: req.body.team1,
				team2: req.body.team2,
				startTime: req.body.startTime,
				cricApiMatchId: oldValues.cricApiMatchId,
				battingFirst: req.body.battingFirst.length > 0? req.body.battingFirst: null,
				toss: req.body.toss.length > 0? req.body.toss: null,
				winner: req.body.winner.length > 0? req.body.winner: null,
				matchEnded: req.body.winner.length > 0? true: false
			}
		)

		let allGames
		allGames = await Game.find()

		let gameData = []
		for (var game of allGames) {
			gameData.push({
				gameId: game._id,
				gameNumber: game.gameNumber,
				team1: game.team1,
				team2: game.team2,
				startTime: game.startTime,
				toss: game.toss? game.toss: {},
				battingFirst: game.battingFirst? game.battingFirst: {},
				winner: game.winner? game.winner: {},
			})
		}

		await updateStrategy(req.body.gameId)


		await updateLeaderboard()


		return res
			.status(constants.STATUS_CODE.CREATED_SUCCESSFULLY_STATUS)
			.send(gameData)

	} catch (error) {
		console.log(`Error game/update ${error}`)
		return res
			.status(constants.STATUS_CODE.INTERNAL_SERVER_ERROR_STATUS)
			.send(error.message)
	}
}


/**
 * Delete a game.
 * @param  {Object} req request object
 * @param  {Object} res response object
 */
exports.deleteGame = async (req, res) => {
	try {

		let game
		game = await Game.findByIdAndDelete(
			req.params.gameId
		)


		if (!game) {
			return res
				.status(constants.STATUS_CODE.UNPROCESSABLE_ENTITY_STATUS)
				.send("Invalid game ID")
		}

		if (game.winner) await updateLeaderboard()

		return res
			.status(constants.STATUS_CODE.ACCEPTED_STATUS)
			.send(game)

	} catch (error) {
		console.log(`Error game/startGame ${error}`)
		return res
			.status(constants.STATUS_CODE.INTERNAL_SERVER_ERROR_STATUS)
			.send(error.message)
	}
}


/**
 * Update match winner using cric api.
 * @param  {Object} req request object
 * @param  {Object} res response object
 */
 exports.updateWinner = async (req, res) => {
	try {

		let game = await Game.findById(req.params.gameId)
		if (!game) {
			return res.status(constants.STATUS_CODE.NOT_FOUND_STATUS).send("Game not found")
		}
		if (!game.cricApiMatchId) {
			return res
				.status(constants.STATUS_CODE.UNPROCESSABLE_ENTITY_STATUS)
				.send("Cric API match id not available")
		}
		if (game.matchEnded) {
			return res
				.status(constants.STATUS_CODE.UNPROCESSABLE_ENTITY_STATUS)
				.send("Match has ended on database. Nothing to update")
		}
		if (!await fetchResult(game)) {
			return res
				.status(constants.STATUS_CODE.UNPROCESSABLE_ENTITY_STATUS)
				.send("Cannot update winner before match has ended")
		}

		return res
			.status(constants.STATUS_CODE.CREATED_SUCCESSFULLY_STATUS)
			.send(game)
	} catch (error) {
		console.log(`Error while getting all games ${error}`)
		return res
			.status(constants.STATUS_CODE.INTERNAL_SERVER_ERROR_STATUS)
			.send(error.message)
	}
}

/**
 * Check if user is able to add impact prediction.
 * @param  {Object} req request object
 * @param  {Object} res response object
 */
exports.isImpactActive = async (req, res) => {
	try {
		var user = await Users.findOne({
			userUID: req.body.userUID,
			isActive: true
		})
		
		if (!user) {
			return res
			.status(constants.STATUS_CODE.CONFLICT_ERROR_STATUS)
			.send("User not active")
		}

		if (!await hasImpactLeft(user)) {
			return res
			.status(constants.STATUS_CODE.CONFLICT_ERROR_STATUS)
			.send("No impact remaining for user")
		}

		let allTeams
		allTeams = await Team.find()

		let teamObj = {}
		for (var team of allTeams) {
			teamObj[team._id] = team
		}

		let allGames
		allGames = await Game.find({
			startTime: {
				$lte: new Date()
			}
		})
		.sort({startTime : -1})
		.limit(1)

		if (allGames.length == 0) {
			return res
			.status(constants.STATUS_CODE.CONFLICT_ERROR_STATUS)
			.send("Tournament has not started")
		}
		let timeSinceStart = (new Date() - allGames[0].startTime) / (1000 * 60)

		if (timeSinceStart > constants.PREDICTION_INFO.TIME_SINCE_START_FOR_IMPACT) {
			return res
			.status(constants.STATUS_CODE.CONFLICT_ERROR_STATUS)
			.send("Cannot add impact prediction " + constants.PREDICTION_INFO.TIME_SINCE_START_FOR_IMPACT + " mins after match started")
		}

		let allPredictions = await Prediction.find({
			userUID: req.body.userUID,
			isConsidered: true,
			gameId: allGames[0]._id
		})

		if (allPredictions.length == 0) {
			return res
			.status(constants.STATUS_CODE.CONFLICT_ERROR_STATUS)
			.send("No prediction in latest game")
		}

		if (allPredictions[0].isImpact) {
			return res
			.status(constants.STATUS_CODE.CONFLICT_ERROR_STATUS)
			.send("Impact used for this game")
		}
		
		return res
			.status(constants.STATUS_CODE.SUCCESS_STATUS)
			.send({
				confidence: allPredictions[0].confidence,
				predictedTeam: teamObj[allPredictions[0].predictedTeamId],
				game: {
					gameId: allGames[0]._id,
					gameNumber: allGames[0].gameNumber,
					team1: teamObj[allGames[0].team1],
					team2: teamObj[allGames[0].team2]
				}
			})
	} catch (error) {
		console.log(`Error while getting scheduled game ${error}`)
		return res
			.status(constants.STATUS_CODE.INTERNAL_SERVER_ERROR_STATUS)
			.send(error.message)
	}
}
