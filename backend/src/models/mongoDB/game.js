'use strict';

const mongoose = require('mongoose');

const Game = new mongoose.Schema({
    gameNumber: {
        type: Number,
        required: true
    },
    team1: {
        type: mongoose.Schema.Types.ObjectId,
        required: true
    },
    team2: {
        type: mongoose.Schema.Types.ObjectId,
        required: true
    },
    startTime: {
        type : Date,
        required: true
    },
	cricApiMatchId: {
		type: String,
        default: ""
	},
    toss: {
        type: mongoose.Schema.Types.ObjectId,
    },
    battingFirst: {
        type: mongoose.Schema.Types.ObjectId,
    },
    winner: {
        type: mongoose.Schema.Types.ObjectId,
    },
    matchEnded: {
        type: Boolean,
        required: true,
        default: false
    }
}, { versionKey: false })

module.exports = mongoose.model('game', Game)
