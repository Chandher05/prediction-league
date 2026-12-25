const Strategy = require('../../models/mongoDB/strategy');
const Users = require('../../models/mongoDB/users');
const constants = require('../../utils/constants');

/**
 * Login user. checkAuth has already created the player if they are new.
 * @param  {Object} req request object
 * @param  {Object} res response object
 */
exports.loginUser = (req, res) =>
	res.status(constants.STATUS_CODE.CREATED_SUCCESSFULLY_STATUS).send("User login success")

/**
 * The signed-in player, and the rules the app shows.
 * @param  {Object} req request object
 * @param  {Object} res response object
 */
exports.me = async (req, res) => {
	try {
		const user = await Users.findOne({ userUID: req.body.userUID })
		const rules = constants.PREDICTION_INFO
		return res
			.status(constants.STATUS_CODE.SUCCESS_STATUS)
			.send({
				username: user.username,
				isAdmin: req.isAdmin,
				freeHitsRemaining: user.freeHitsRemaining,
				leavesRemaining: user.leavesRemaining,
				impactRemaining: user.impactRemaining,
				rules: {
					maxLeaves: rules.MAX_LEAVES_PER_PLAYER,
					maxFreeHits: rules.MAX_FH_PER_PLAYER,
					maxImpact: rules.MAX_IMPACT_PER_PLAYER,
					extraLeaveScore: rules.EXTRA_LEAVES_SCORE,
					impactWindowMinutes: rules.TIME_SINCE_START_FOR_IMPACT
				}
			})
	} catch (error) {
		console.log(`Error in users/me ${error}`)
		return res
			.status(constants.STATUS_CODE.INTERNAL_SERVER_ERROR_STATUS)
			.send(error.message)
	}
}

/**
 * Add an admin in database.
 * @param  {Object} req request object
 * @param  {Object} res response object
 */
exports.addAdmin = async (req, res) => {
	try {


		var confidence = req.body.confidence
		var confidenceRegex = new RegExp('^(5[1-9]|[6-9][0-9]|100)$')
		if (!confidenceRegex.test(confidence)) {
			return res
			.status(constants.STATUS_CODE.CONFLICT_ERROR_STATUS)
			.send("Confidence has to be a between 51-100")
		}

		var typeOfStrategy = req.body.typeOfStrategy
		if (typeOfStrategy !== constants.STRATEGY.BATTING_FIRST && typeOfStrategy !== constants.STRATEGY.BOWLING_FIRST && typeOfStrategy !== constants.STRATEGY.TOSS_WINNER && typeOfStrategy !== constants.STRATEGY.TOSS_LOSER) {
			return res
			.status(constants.STATUS_CODE.CONFLICT_ERROR_STATUS)
			.send("typeOfStrategy has to be TOSS_WINNER or BATTING_FIRST or BOWLING_FIRST or TOSS_LOSER")
		}


		const userData = new Users({
			userUID: req.body.adminId,
			username: req.body.adminName,
			email: "admin",
			isAdmin: true,
			sendEmail: false
		})

		await userData.save()

		const strategy = new Strategy({
			userId: userData._id,
			userUID: req.body.adminId,
			confidence: confidence,
			typeOfStrategy: typeOfStrategy
		})

		await strategy.save()

		return res
			.status(constants.STATUS_CODE.CREATED_SUCCESSFULLY_STATUS)
			.send({
				createdUser: userData._id
			})
	} catch (error) {
		console.log(`Error while adding user ${error}`)
		return res
			.status(constants.STATUS_CODE.INTERNAL_SERVER_ERROR_STATUS)
			.send(error.message)
	}
}

/**
 * View all users.
 * @param  {Object} req request object
 * @param  {Object} res response object
 */
exports.allUsers = async (req, res) => {
	try {

		let allUserData
		allUserData = await Users.find()
		
		let userData = []
		for (var user of allUserData) {
			userData.push({
				mongoId: user._id,
				username: user.username,
				email: user.email,
				isAdmin: user.isAdmin,
				isActive: user.isActive
			})
		}

		return res
			.status(constants.STATUS_CODE.CREATED_SUCCESSFULLY_STATUS)
			.send(userData)
	} catch (error) {
		console.log(`Error while viewing all users ${error}`)
		return res
			.status(constants.STATUS_CODE.INTERNAL_SERVER_ERROR_STATUS)
			.send(error.message)
	}
}

/**
 * Update user.
 * @param  {Object} req request object
 * @param  {Object} res response object
 */
exports.updateAdmin = async (req, res) => {
	try {

		var confidence = req.body.confidence
		var confidenceRegex = new RegExp('^(5[1-9]|[6-9][0-9]|100)$')
		if (!confidenceRegex.test(confidence)) {
			return res
			.status(constants.STATUS_CODE.CONFLICT_ERROR_STATUS)
			.send("Confidence has to be a between 51-100")
		}

		var typeOfStrategy = req.body.typeOfStrategy
		if (typeOfStrategy !== constants.STRATEGY.BATTING_FIRST && typeOfStrategy !== constants.STRATEGY.BOWLING_FIRST && typeOfStrategy !== constants.STRATEGY.TOSS_WINNER && typeOfStrategy !== constants.STRATEGY.TOSS_LOSER) {
			return res
			.status(constants.STATUS_CODE.CONFLICT_ERROR_STATUS)
			.send("typeOfStrategy has to be TOSS_WINNER or BATTING_FIRST or BOWLING_FIRST or TOSS_LOSER")
		}

		var existingUser
		
		existingUser = await Users.find({
			_id: req.body.mongoId,
			isAdmin: false
		})

		if (existingUser.length > 0) {
			return res
			.status(constants.STATUS_CODE.CONFLICT_ERROR_STATUS)
			.send("Cannot update non admin user info")
		}

		await Strategy.findOneAndUpdate(
			{
				userId: req.body.mongoId
			},
			{
				userUID: req.body.adminId,
				confidence: confidence,
				typeOfStrategy: typeOfStrategy
			}
		)

		await Users.findByIdAndUpdate(
			req.body.mongoId,
			{
				userUID: req.body.adminId,
				username: req.body.adminName
			}
		)
		
		let allUserData
		allUserData = await Users.find()
		
		let userData = []
		for (var user of allUserData) {
			userData.push({
				mongoId: user._id,
				username: user.username,
				isAdmin: user.isAdmin,
				isActive: user.isActive
			})
		}

		return res
			.status(constants.STATUS_CODE.CREATED_SUCCESSFULLY_STATUS)
			.send(userData)


	} catch (error) {
		console.log(`Error in game/isUserPartOfGame ${error}`)
		return res
			.status(constants.STATUS_CODE.INTERNAL_SERVER_ERROR_STATUS)
			.send(error.message)
	}
}

/**
 * Unsubscribe from email updates user.
 * @param  {Object} req request object
 * @param  {Object} res response object
 */
 exports.unsubscribeUser = async (req, res) => {
	try {

		await Users.findOneAndUpdate(
			{
				userUID: req.body.userUID
			},
			{
				sendEmail: false
			}
		)

		return res
			.status(constants.STATUS_CODE.CREATED_SUCCESSFULLY_STATUS)
			.send("Unsubscribed from email")


	} catch (error) {
		console.log(`Error in game/unsubscribeUser ${error}`)
		return res
			.status(constants.STATUS_CODE.INTERNAL_SERVER_ERROR_STATUS)
			.send(error.message)
	}
}

/**
 * Resubscribe email updates for user.
 * @param  {Object} req request object
 * @param  {Object} res response object
 */
 exports.resubscribeUser = async (req, res) => {
	try {

		await Users.findOneAndUpdate(
			{
				userUID: req.body.userUID
			},
			{
				sendEmail: true
			}
		)

		return res
			.status(constants.STATUS_CODE.CREATED_SUCCESSFULLY_STATUS)
			.send("Resubscribed to email")


	} catch (error) {
		console.log(`Error in game/resubscribeUser ${error}`)
		return res
			.status(constants.STATUS_CODE.INTERNAL_SERVER_ERROR_STATUS)
			.send(error.message)
	}
}

/**
 * Disable impact for all users.
 * @param  {Object} req request object
 * @param  {Object} res response object
 */
 exports.disableImpact = async (req, res) => {
	try {

		await Users.updateMany(
			{
				isActive: true,
			},
			{
				$set: {
					impactRemaining: 0
				}
			}
		)

		return res
			.status(constants.STATUS_CODE.CREATED_SUCCESSFULLY_STATUS)
			.send("Disabled impact for all users")


	} catch (error) {
		console.log(`Error in game/disableImpact ${error}`)
		return res
			.status(constants.STATUS_CODE.INTERNAL_SERVER_ERROR_STATUS)
			.send(error.message)
	}
}