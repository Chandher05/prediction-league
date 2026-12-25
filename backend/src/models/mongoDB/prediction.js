'use strict';

const mongoose = require('mongoose');

const Prediction = new mongoose.Schema({
    confidence: {
        type: String,
        required: true
    },
    predictedTeamId: {
        type: mongoose.Schema.Types.ObjectId,
        required: true
    },
    userUID: {
        type: String,
        required: true
    },
    gameId: {
        type: mongoose.Schema.Types.ObjectId,
        required: true
    },
    isConsidered : {
        type : Boolean,
        required: true,
        default: true
    },
    isStrategy : {
        type : Boolean,
        required: true,
        default: false
    },
    isImpact : {
        type : Boolean,
        required: true,
        default: false
    },
    addedByAdmin : {
        type : Boolean,
        required: true,
        default: false
    },
    predictionTime : {
        type : Date,
        default : Date.now,
    }
}, { versionKey: false })

module.exports = mongoose.model('prediction', Prediction)
