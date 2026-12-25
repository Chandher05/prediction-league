'use strict';

const mongoose = require('mongoose');

const Strategy = new mongoose.Schema({
	userId: {
        type: mongoose.Schema.Types.ObjectId,
        required: true
	},
	userUID: {
		type: String,
		required: true,
	},
	confidence: {
		type: String,
		required: true,
	},
	typeOfStrategy: {
		type: String,
		required: true,
	}
}, { versionKey: false })

module.exports = mongoose.model('strategy', Strategy)
