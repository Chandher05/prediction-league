'use strict';

const Prediction = require('../models/mongoDB/prediction')
const { MAX_IMPACT_PER_PLAYER } = require('./constants').PREDICTION_INFO

// user.impactRemaining only drops once a result is in, so also count the impacts already made.
const hasImpactLeft = async (user) => {
	if (user.impactRemaining === 0) return false
	const used = await Prediction.countDocuments({ userUID: user.userUID, isImpact: true, isConsidered: true })
	return used < MAX_IMPACT_PER_PLAYER
}

module.exports = hasImpactLeft
