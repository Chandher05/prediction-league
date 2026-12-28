'use strict';

const DuelRound = require('../models/mongoDB/duelRound')
const Game = require('../models/mongoDB/game')
const Prediction = require('../models/mongoDB/prediction')
const Users = require('../models/mongoDB/users')
const constants = require('./constants')
const { computeStandings } = require('./scoring')

// shortcut: sized for the WPL (20 league games, eliminator, final), change it for a longer season
const PLAN = [
	...Array(6).fill({ kind: 'duel', size: 3 }),
	{ kind: 'semi', size: 2 },
	{ kind: 'final', size: 2 },
]
const HOUR = 60 * 60 * 1000
const FIRST_DRAW_BEFORE = 24 * HOUR
// A game with no result by then was probably abandoned, and must not hold up the next round.
const GIVE_UP_AFTER = 20 * HOUR

const sameGame = (id) => (game) => String(game._id) === String(id)
const hasStarted = (game) => game.startTime <= Date.now()
const isOver = (game) => Boolean(game.winner || game.matchEnded || game.startTime <= Date.now() - GIVE_UP_AFTER)

const load = async () => {
	const [games, users, predictions, rounds] = await Promise.all([
		Game.find().sort('startTime gameNumber').lean(),
		Users.find({ isAdmin: { $ne: true } }).lean(),
		Prediction.find({ isConsidered: true }).lean(),
		DuelRound.find().sort('_id').lean(),
	])
	const finished = games.filter((game) => game.winner)
	const standings = computeStandings(users.map((user) => user.userUID), finished, predictions)
	return { games, users, predictions, standings, rounds }
}

const gamesOf = (round, { games }) => round.gameIds.map((id) => games.find(sameGame(id))).filter(Boolean)
const isDone = (round, data) => {
	const games = gamesOf(round, data)
	return games.length >= PLAN[round._id - 1].size && games.every(isOver)
}

/** Every duel of a round with its scores. result: a | b | draw, or null while it is being played. */
const judge = (round, data) => {
	const scored = gamesOf(round, data).filter((game) => game.winner)
	// Free skips don't count here, or skipping two games after one good pick would win duels.
	const cost = (uid, game) => data.standings[uid]?.costs[game._id] ?? constants.PREDICTION_INFO.EXTRA_LEAVES_SCORE
	const mean = (list) => list.length ? list.reduce((sum, value) => sum + value, 0) / list.length : null
	const scoreOf = (uid) => mean(scored.map((game) => cost(uid, game)))
	const everyone = round.pairs.flat().filter(Boolean)
	const done = isDone(round, data)

	return round.pairs.map(([a, b]) => {
		const scoreA = scoreOf(a)
		const bye = !b && round.kind !== 'duel'
		const scoreB = b ? scoreOf(b) : bye || scoreA === null ? null : mean(everyone.filter((uid) => uid !== a).map(scoreOf))
		const gap = scoreA === null || scoreB === null ? 0 : scoreA - scoreB
		let result = null
		if (done) {
			if (Math.abs(gap) > 1e-9) result = gap < 0 ? 'a' : 'b'
			// In the knockouts the better seed, always listed first, goes through.
			else result = round.kind === 'duel' ? 'draw' : 'a'
		}
		return { a, b: b || null, bye, scoreA, scoreB, result }
	})
}

/** Win 2, draw 1. The main league score settles ties. */
const duelTable = (data) => {
	const rows = new Map()
	for (const round of data.rounds.filter(({ kind }) => kind === 'duel')) {
		for (const { a, b, result } of judge(round, data)) {
			for (const [uid, side] of [[a, 'a'], [b, 'b']]) {
				if (!uid) continue
				if (!rows.has(uid)) rows.set(uid, { uid, won: 0, drawn: 0, lost: 0, points: 0 })
				const row = rows.get(uid)
				if (!result) continue
				if (result === 'draw') row.drawn += 1
				else if (result === side) row.won += 1
				else row.lost += 1
				row.points = row.won * 2 + row.drawn
			}
		}
	}
	const league = ({ uid }) => data.standings[uid]?.scoredGames ? data.standings[uid].score : Infinity
	return [...rows.values()].sort((x, y) =>
		y.points - x.points || (league(x) === league(y) ? 0 : league(x) - league(y)) || x.uid.localeCompare(y.uid))
}

/**
 * Pair neighbours in the given order, meeting as few old opponents as possible.
 * @param  {Array} order userUIDs, best first
 * @param  {Array} pastPairs [a, b] of earlier rounds, b null for a duel against the average
 */
const drawPairs = (order, pastPairs) => {
	const key = (a, b) => [a, b].sort().join('|')
	const met = new Map()
	const averages = new Map()
	for (const [a, b] of pastPairs) {
		if (b) met.set(key(a, b), (met.get(key(a, b)) || 0) + 1)
		else averages.set(a, (averages.get(a) || 0) + 1)
	}
	const pool = [...order]
	let odd
	if (pool.length % 2) {
		const fewest = Math.min(...pool.map((uid) => averages.get(uid) || 0))
		odd = pool.findLast((uid) => (averages.get(uid) || 0) === fewest)
		pool.splice(pool.indexOf(odd), 1)
	}
	let steps
	const pairUp = (left, limit) => {
		if (!left.length) return []
		if (++steps > 5000) return null
		const [first, ...others] = left
		for (const other of others) {
			if ((met.get(key(first, other)) || 0) > limit) continue
			const rest = pairUp(others.filter((uid) => uid !== other), limit)
			if (rest) return [[first, other], ...rest]
		}
		return null
	}
	let pairs = null
	for (let limit = 0; !pairs; limit++) {
		steps = 0
		pairs = pairUp(pool, limit)
	}
	return odd ? [...pairs, [odd, null]] : pairs
}

const shuffle = (list) => {
	const result = [...list]
	for (let i = result.length - 1; i > 0; i--) {
		const j = Math.floor(Math.random() * (i + 1));
		[result[i], result[j]] = [result[j], result[i]]
	}
	return result
}

const eligible = ({ users, predictions, rounds }) => {
	const picked = new Set(predictions.map((prediction) => prediction.userUID))
	// After the first draw, people who signed up but never pick would only hand out free wins.
	return users.filter((user) => user.isActive && (!rounds.length || picked.has(user.userUID))).map((user) => user.userUID)
}

const pairsFor = (kind, data) => {
	if (kind === 'final') {
		const semis = data.rounds.at(-1)
		const winners = judge(semis, data).map((duel) => duel[duel.result])
		return winners.length === 2 ? [winners] : []
	}
	const table = duelTable(data).map(({ uid }) => uid)
	if (kind === 'semi') {
		const [first, second, third, fourth] = table
		return second ? [[first, fourth || null], [second, third || null]] : []
	}
	const players = eligible(data)
	if (!data.rounds.length) return drawPairs(shuffle(players), [])
	const order = [...table.filter((uid) => players.includes(uid)), ...players.filter((uid) => !table.includes(uid))]
	return drawPairs(order, data.rounds.flatMap((round) => round.pairs))
}

// The round's started games, topped up with the next ones. This follows moved, deleted and late-added games.
const pickGames = (round, size, { games, rounds }) => {
	const taken = new Set(rounds.filter(({ _id }) => _id !== round?._id).flatMap(({ gameIds }) => gameIds.map(String)))
	const kept = round ? gamesOf(round, { games }).filter(hasStarted) : []
	// The duels move forward from here. Games played before the very first draw never count.
	const from = games.findLast((game) => taken.has(String(game._id)))?.startTime || kept[0]?.startTime
	const next = games.filter((game) => !taken.has(String(game._id)) && !kept.includes(game)
		&& (from ? game.startTime >= from : !isOver(game)))
	return [...kept, ...next].slice(0, size).map((game) => game._id)
}

const addNewcomers = (round, data) => {
	const pairs = round.pairs.map((pair) => [...pair])
	if (round.kind !== 'duel' || gamesOf(round, data).some(hasStarted)) return pairs
	const playing = new Set(pairs.flat())
	for (const uid of eligible(data).filter((player) => !playing.has(player))) {
		const alone = pairs.find((pair) => !pair[1])
		if (alone) alone[1] = uid
		else pairs.push([uid, null])
	}
	return pairs
}

/** Draw the next round when it is due, and keep the current one up to date. Returns the loaded data. */
const syncDuels = async () => {
	let data
	// Each pass saves at most one change, or finds that another request saved it first, and then looks again.
	for (let pass = 0; pass < 12; pass++) {
		data = await load()
		const last = data.rounds.at(-1)
		if (last && !isDone(last, data)) {
			const gameIds = pickGames(last, PLAN[last._id - 1].size, data)
			const pairs = addNewcomers(last, data)
			if (JSON.stringify([gameIds, pairs]) === JSON.stringify([last.gameIds, last.pairs])) return data
			await DuelRound.updateOne({ _id: last._id, revision: last.revision }, { $set: { gameIds, pairs }, $inc: { revision: 1 } })
			continue
		}
		const plan = PLAN[data.rounds.length]
		const gameIds = plan ? pickGames(null, plan.size, data) : []
		if (!gameIds.length) return data
		const firstStart = data.games.find(sameGame(gameIds[0])).startTime
		if (!last && firstStart - Date.now() > FIRST_DRAW_BEFORE) return data
		const pairs = pairsFor(plan.kind, data)
		if (!pairs.length || !pairs.some(([, b]) => b)) return data
		try {
			await DuelRound.create({ _id: data.rounds.length + 1, kind: plan.kind, gameIds, pairs })
		} catch (err) {
			if (err.code !== 11000) throw err
		}
	}
	return data
}

module.exports = { PLAN, FIRST_DRAW_BEFORE, syncDuels, gamesOf, isDone, judge, duelTable, drawPairs, pickGames, hasStarted }
