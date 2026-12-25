'use strict';

const mongoose = require('mongoose');

const Teams = new mongoose.Schema({
	fullName: {
		type: String,
		required: true,
	},
	shortName: {
		type: String,
		required: true,
	},
	colorCode: {
		type: String,
		required: true,
	},
	logo: {
		type: String
	}
}, { versionKey: false })

module.exports = mongoose.model('teams', Teams)
