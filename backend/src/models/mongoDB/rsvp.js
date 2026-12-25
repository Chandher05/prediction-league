'use strict';

const mongoose = require('mongoose');

const RSVP = new mongoose.Schema({
	name: {
		type: String,
		required: true,
	},
	guests: {
		type: Number,
		required: true,
	},
	attending: {
		type: Boolean,
		required: true,
	},
	message: {
		type: String
	},
    rsvpDate : {
        type : Date,
        default : Date.now,
    },
	isDeleted: {
		type: Boolean,
		default: false,
	}
}, { versionKey: false })

module.exports = mongoose.model('rsvp', RSVP)
