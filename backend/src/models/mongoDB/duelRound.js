'use strict';

const mongoose = require('mongoose');

// The draw is stored, scores are not: correcting a result must not change who played whom.
const DuelRound = new mongoose.Schema({
	// The round number, so two servers or requests can't draw the same round twice.
	_id: Number,
	// duel | semi | final
	kind: { type: String, required: true },
	gameIds: [mongoose.Schema.Types.ObjectId],
	// [userUID, userUID]. The second is null for the odd player out: they play the average, or get a bye in the semis.
	pairs: { type: [[String]], default: [] },
	revision: { type: Number, default: 0 },
}, { versionKey: false })

module.exports = mongoose.model('duelRound', DuelRound)
