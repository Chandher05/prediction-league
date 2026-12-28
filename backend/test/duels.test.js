'use strict';

const { test, before, after, beforeEach, mock } = require('node:test')
const assert = require('node:assert/strict')
const mongoose = require('mongoose')
const { MongoMemoryServer } = require('mongodb-memory-server-core')
const { getAuth } = require('firebase-admin/auth')
const cron = require('node-cron')
const app = require('../src/app')
const DuelRound = require('../src/models/mongoDB/duelRound')
const Game = require('../src/models/mongoDB/game')
const Prediction = require('../src/models/mongoDB/prediction')
const Team = require('../src/models/mongoDB/team')
const Users = require('../src/models/mongoDB/users')
const { drawPairs, syncDuels, judge, duelTable, isDone } = require('../src/utils/duels')
const { startWinnerCron } = require('../src/utils/updateMatchWinner')

const HOUR = 60 * 60 * 1000
const DAY = 24 * HOUR
let mongo, server, teams, start, now

before(async () => {
	mock.method(getAuth(), 'verifyIdToken', async (uid) => ({ uid, email: `${uid}@example.com`, name: uid }))
	mongo = await MongoMemoryServer.create()
	await mongoose.connect(mongo.getUri())
	server = app.listen(0)
	mock.method(Date, 'now', () => now)
})
after(async () => {
	server.close()
	await mongoose.disconnect()
	await mongo.stop()
})
beforeEach(async () => {
	await mongoose.connection.dropDatabase()
	teams = await Team.create(['AA', 'BB'].map((shortName) => ({ shortName, fullName: shortName, colorCode: '#000' })))
	start = new Date('2027-01-14T14:00:00Z').getTime()
	now = start - 10 * DAY
})

const addPlayers = (...names) => Users.create(names.map((name) => ({ userUID: name, username: name, email: name })))
const addGames = (from, to) => Game.create(Array.from({ length: to - from + 1 }, (_, i) => (
	{ gameNumber: from + i, team1: teams[0]._id, team2: teams[1]._id, startTime: new Date(start + (from + i - 1) * DAY) }
)))
const pick = (name, game, confidence, team = teams[0]) => Prediction.create(
	{ userUID: name, gameId: game._id, predictedTeamId: team._id, confidence: String(confidence), predictionTime: new Date(now) })
const finish = async (game, winner = teams[0]) => {
	now = Math.max(now, game.startTime.getTime() + 4 * HOUR)
	await Game.updateOne({ _id: game._id }, { winner: winner?._id || null, matchEnded: true })
	return syncDuels()
}
const view = async (who) => (await fetch(`http://127.0.0.1:${server.address().port}/duel`, { headers: { Authorization: `Bearer ${who}` } })).json()

test('opponents: new ones first, neighbours preferred, the odd one out rotates', () => {
	assert.deepEqual(drawPairs(['a', 'b', 'c', 'd'], []), [['a', 'b'], ['c', 'd']])
	assert.deepEqual(drawPairs(['a', 'b', 'c', 'd'], [['a', 'b'], ['c', 'd']]), [['a', 'c'], ['b', 'd']])
	assert.deepEqual(drawPairs(['a', 'b', 'c'], [['c', null], ['a', 'b']]), [['a', 'c'], ['b', null]])

	for (const count of [2, 3, 7, 8, 25, 40]) {
		const players = Array.from({ length: count }, (_, i) => `p${i}`)
		const past = []
		for (let round = 0; round < 6; round++) {
			const pairs = drawPairs(players, past)
			assert.deepEqual(pairs.flat().filter(Boolean).sort(), [...players].sort(), 'everyone plays once')
			past.push(...pairs)
		}
		const meetings = past.filter(([, b]) => b).map((pair) => [...pair].sort().join())
		if (count > 6) assert.equal(new Set(meetings).size, meetings.length, `no repeats with ${count} players`)
	}
})

test('the server draws the first duel on time when nobody opens the app', async () => {
	const schedule = mock.method(cron, 'schedule', () => {})
	startWinnerCron()
	const tick = schedule.mock.calls[0].arguments[1]
	schedule.mock.restore()
	await addPlayers('p1', 'p2')
	const [first] = await addGames(1, 3)
	now = start - HOUR
	await tick()
	const [round] = await DuelRound.find()
	assert.equal(String(round.gameIds[0]), first.id)
})

test('a whole season: 6 duels, semi-finals, final', async () => {
	const names = ['p1', 'p2', 'p3', 'p4', 'p5']
	await addPlayers(...names)
	const games = await addGames(1, 21)
	await syncDuels()
	assert.equal(await DuelRound.countDocuments(), 0, 'nothing is drawn days ahead')
	now = start - 2 * HOUR
	await Promise.all([syncDuels(), syncDuels(), syncDuels()])
	assert.equal(await DuelRound.countDocuments(), 1)

	// p1 is the best at every game, p5 the worst
	for (const game of games) for (const [i, name] of names.entries()) await pick(name, game, 95 - i * 10)
	for (const game of games.slice(0, 18)) await finish(game)
	let data = await syncDuels()
	assert.deepEqual(data.rounds.map((round) => round.kind), [...Array(6).fill('duel'), 'semi'])
	const table = duelTable(data)
	assert.ok(table.every((row) => row.won + row.drawn + row.lost === 6))
	assert.equal(table[0].uid, 'p1')
	const seeds = table.map((row) => row.uid)
	assert.deepEqual(data.rounds[6].pairs, [[seeds[0], seeds[3]], [seeds[1], seeds[2]]])

	await finish(games[18])
	data = await finish(games[19])
	const final = data.rounds[7]
	assert.equal(final.kind, 'final')
	data = await finish(games[20])
	assert.equal(isDone(data.rounds[7], data), false, 'waits for the second game to be added')
	const [last] = await addGames(22, 22)
	for (const name of names) await pick(name, last, 95 - names.indexOf(name) * 10)
	data = await finish(last)
	assert.equal(data.rounds.length, 8)
	const [champion] = judge(data.rounds[7], data)
	assert.equal(champion[champion.result], 'p1')
	assert.equal((await view('p1')).rounds[7].duels[0].result, champion.result)
})

test('missed games cost points, abandoned ones do not count, and picks stay hidden', async () => {
	await addPlayers('x', 'y')
	const games = await addGames(1, 4)
	now = start - HOUR
	await syncDuels()
	for (const game of games) await pick('x', game, 60)
	await pick('y', games[0], 90)

	const before = (await view('y')).rounds[0].duels[0]
	const side = before.a.username === 'y' ? ['a', 'b'] : ['b', 'a']
	assert.equal(before.picks[0][side[1]], null)
	assert.equal(before.picks[0][side[0]].confidence, '90')

	now = start + 1
	assert.equal((await view('y')).rounds[0].duels[0].picks[0][side[1]].confidence, '60')

	await finish(games[0])
	await finish(games[1], null)
	const data = await finish(games[2])
	const [duel] = judge(data.rounds[0], data)
	const score = { [duel.a]: duel.scoreA, [duel.b]: duel.scoreB }
	assert.equal(score.x.toFixed(4), '0.1600')
	assert.equal(score.y.toFixed(4), ((0.01 + 0.35) / 2).toFixed(4))
	assert.equal(duel[duel.result], 'x')

	// correcting an old result changes the scores, never the draw
	const drawn = await DuelRound.find().lean()
	await Game.updateOne({ _id: games[0]._id }, { winner: teams[1]._id })
	await syncDuels()
	assert.deepEqual(await DuelRound.find().lean(), drawn)
})

test('late joiners get in until the round starts, and moved games are followed', async () => {
	await addPlayers('a', 'b', 'c')
	const games = await addGames(1, 5)
	now = start - HOUR
	let data = await syncDuels()
	assert.equal(data.rounds[0].pairs.at(-1)[1] || null, null)

	await addPlayers('d')
	await pick('d', games[0], 70)
	data = await syncDuels()
	assert.deepEqual(data.rounds[0].pairs.flat().sort(), ['a', 'b', 'c', 'd'])

	await Game.updateOne({ _id: games[1]._id }, { startTime: new Date(start + 30 * DAY) })
	now = start + HOUR
	await addPlayers('e')
	await pick('e', games[2], 70)
	data = await syncDuels()
	assert.ok(!data.rounds[0].pairs.flat().includes('e'), 'too late for this round')
	assert.deepEqual(data.rounds[0].gameIds.map(String), [games[0], games[2], games[3]].map((game) => game.id))
})
