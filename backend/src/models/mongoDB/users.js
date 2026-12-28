'use strict';

const mongoose = require('mongoose');
const constants = require('../../utils/constants');

const Users = new mongoose.Schema({
	userUID: {
		type: String,
		required: true,
		unique: true,
	},
	username: {
		type: String,
		maxlength: 50,
		required: true,
	},
    email: {
		type: String,
        required: true
    },
	totalScore: {
		type: Number,
		required: true,
		default: 0
	},
	// Games behind totalScore. 0 means no score yet, which is different from a perfect 0.
	scoredGames: {
		type: Number,
		default: 0
	},
	freeHitsRemaining: {
		type: Number,
		required: true,
		default: constants.PREDICTION_INFO.MAX_FH_PER_PLAYER,
		min: 0
	},
	leavesRemaining: {
		type: Number,
		required: true,
		default: constants.PREDICTION_INFO.MAX_LEAVES_PER_PLAYER,
		min: 0
	},
	impactRemaining: {
		type: Number,
		required: true,
		default: constants.PREDICTION_INFO.MAX_IMPACT_PER_PLAYER,
		min: 0
	},
	positionOnLeaderoard:{
		type: Number,
		required: true,
		default: 0
	},
    isAdmin: {
        type: Boolean,
        required: true,
        default: false
    },
	sendEmail: {
		type: Boolean,
        required: true,
        default: true	
	},
    isActive: {
        type: Boolean,
        required: true,
        default: true
    }
}, { versionKey: false })

module.exports = mongoose.model('users', Users)
