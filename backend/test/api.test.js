'use strict';

process.env.ADMIN_EMAILS = 'Boss@example.com'
process.env.CRICAPI_KEY = 'secret-key'

const { test, before, after, mock } = require('node:test')
const assert = require('node:assert/strict')
const https = require('node:https')
const axios = require('axios')
const mongoose = require('mongoose')
const { MongoMemoryServer } = require('mongodb-memory-server-core')
const { getAuth } = require('firebase-admin/auth')
const app = require('../src/app')
const Game = require('../src/models/mongoDB/game')
const Prediction = require('../src/models/mongoDB/prediction')
const Team = require('../src/models/mongoDB/team')
const Users = require('../src/models/mongoDB/users')
const { pointsFor } = require('../src/utils/scoring')
const { fetchResult } = require('../src/utils/updateMatchWinner')
const { byRank } = require('../src/utils/scoring')
const { seedDemo, parseGames } = require('../scripts/import')

const people = {
	boss: { uid: 'boss', email: 'boss@example.com', email_verified: true, name: 'Boss' },
	unverified: { uid: 'fake', email: 'boss@example.com', email_verified: false, name: 'Fake' },
	player: { uid: 'player', email: 'player@example.com', email_verified: true },
}
let mongo, server, base, verifyIdToken

const call = async (who, path, method = 'GET', body) => {
	const res = await fetch(base + path, {
		method,
		headers: { ...(who && { Authorization: `Bearer ${who}` }), 'Content-Type': 'application/json' },
		body: body && JSON.stringify(body),
	})
	const text = await res.text()
	let data = text
	try { data = JSON.parse(text) } catch { /* plain text */ }
	return { status: res.status, data }
}

before(async () => {
	verifyIdToken = getAuth().verifyIdToken.bind(getAuth())
	mock.method(getAuth(), 'verifyIdToken', async (token) => {
		if (token.includes('.')) return verifyIdToken(token)
		if (!people[token]) throw new Error('bad token')
		return people[token]
	})
	mongo = await MongoMemoryServer.create()
	await mongoose.connect(mongo.getUri())
	await Users.init()
	await seedDemo()
	server = app.listen(0)
	base = `http://127.0.0.1:${server.address().port}`
})

after(async () => {
	server.close()
	await mongoose.disconnect()
	await mongo.stop()
})

test('scoring', () => {
	assert.equal(pointsFor('100', true, 0), 0)
	assert.equal(pointsFor('100', false, 0), 1)
	assert.equal(pointsFor('80', true, 0).toFixed(4), '0.0400')
	assert.equal(pointsFor('80', false, 0).toFixed(4), '0.6400')
	assert.equal(pointsFor('FH', true, 5), 0)
	assert.equal(pointsFor('FH', false, 1), 0.25)
	assert.equal(pointsFor('FH', false, 2), 1)
})

test('fixture times are read as IST', () => {
	const [game] = parseGames('No,Date,Month,Match,Time (IST)\n22,8,Apr,A vs B,19:30', 2027, (name) => name)
	assert.equal(game.startTime.toISOString(), '2027-04-08T14:00:00.000Z')
})

test('a token is only called expired when Google could be reached to check it', async () => {
	const encode = (data) => Buffer.from(JSON.stringify(data)).toString('base64url')
	const now = Math.floor(Date.now() / 1000)
	const project = 'prediction-league-4893a'
	const claims = { sub: 'player', iat: now, exp: now + 3600, aud: project, iss: `https://securetoken.google.com/${project}` }
	const token = `${encode({ alg: 'RS256', kid: 'key' })}.${encode(claims)}.signature`
	mock.method(console, 'error', () => {})
	const request = mock.method(https, 'request', () => { throw new Error('offline') })
	assert.equal((await call(token, '/game/all')).status, 503)
	assert.ok(request.mock.callCount() > 0)
	request.mock.restore()
	console.error.mock.restore()
	assert.equal((await call('not.a.token', '/game/all')).status, 401)
})

test('sign-in is required, and parallel first requests create one player', async () => {
	assert.equal((await call(null, '/game/all')).status, 401)
	assert.equal((await call('garbage', '/game/all')).status, 401)
	const results = await Promise.all(Array.from({ length: 8 }, () => call('player', '/users/me')))
	assert.deepEqual([...new Set(results.map((r) => r.status))], [200])
	assert.equal(await Users.countDocuments({ userUID: 'player' }), 1)
	assert.equal(results[0].data.username, 'player@example.com')
	assert.equal(results[0].data.isAdmin, false)
	assert.equal((await call('boss', '/users/me')).data.isAdmin, true)
})

test('admin routes refuse everyone else', async () => {
	const game = await Game.findOne()
	const routes = [
		['/game/add', 'POST'], ['/game/update', 'PUT'], [`/game/delete/${game._id}`, 'DELETE'],
		[`/game/update-winner/${game._id}`, 'PUT'], ['/teams/add', 'POST'], ['/teams/update', 'PUT'],
		['/users/add', 'POST'], ['/users/all', 'GET'], ['/users/update', 'PUT'], ['/users/disable/impact', 'POST'],
		['/cricapi/series-id', 'GET'], ['/prediction/admin/new', 'POST'], [`/prediction/game/${game._id}`, 'GET'],
	]
	for (const [path, method] of routes) {
		for (const who of ['player', 'unverified']) {
			assert.equal((await call(who, path, method, method === 'GET' ? undefined : {})).status, 403, `${who} ${path}`)
		}
	}
	assert.equal((await call('boss', '/users/all')).status, 201)
	assert.equal((await call('boss', `/prediction/game/${game._id}`)).status, 201)
})

test('predict, see it, then leave', async () => {
	const { data: games } = await call('player', '/game/scheduled')
	assert.equal(games.length, 6)
	assert.equal(games[0].myPrediction, null)
	const body = { gameId: games[0].gameId, predictedTeamId: games[0].team2._id, confidence: '75' }
	assert.equal((await call('player', '/prediction/new', 'POST', { ...body, confidence: '50' })).status, 409)
	const created = await call('player', '/prediction/new', 'POST', body)
	assert.equal(created.status, 201)
	const { predictionTime } = created.data
	assert.ok(Date.now() - new Date(predictionTime) < 10000)
	const mine = async () => (await call('player', '/game/scheduled')).data[0].myPrediction
	assert.deepEqual(await mine(), { confidence: '75', predictedTeamId: games[0].team2._id, predictionTime })
	const row = async () => (await call('player', '/prediction/user')).data.predictions.find((p) => p.gameId === games[0].gameId)
	assert.equal((await row()).predictionTime, predictionTime)

	const hidden = await call('player', `/prediction/sorted/game/${games[0].gameId}`)
	assert.equal(hidden.status, 403)
	assert.equal(hidden.data, 'Predictions are hidden until the game starts')

	assert.equal((await call('player', '/prediction/new', 'POST', { ...body, confidence: 'L' })).status, 201)
	assert.equal(await mine(), null)
	assert.equal((await row()).predictionTime, null)

	const { data: { predictions } } = await call('player', '/prediction/user')
	assert.ok(predictions.every((row) => row.gameId && row.startTime))
	const started = await Game.findOne({ winner: { $ne: null } })
	assert.equal((await call('player', '/prediction/new', 'POST', { ...body, gameId: started._id })).status, 409)
	const shown = await call('player', `/prediction/sorted/game/${started._id}`)
	assert.equal(shown.status, 201)
	assert.ok(shown.data.length > 0)
	assert.ok(shown.data.every((pick) => pick.prediction.predictionTime))
})

test('trends end in the same order as the leaderboard', async () => {
	const { data: board } = await call('player', '/prediction/leaderboard')
	assert.equal(board.filter((row) => row.isMe).length, 1)
	const scoreOf = Object.fromEntries(board.map((row) => [row.username, row.score]))
	const { data: graph } = await call('player', '/prediction/graph')
	assert.equal(graph.gameNumbers.length, 6)
	const finalScores = Object.values(graph.userScores)
		.sort((a, b) => a.scores.at(-1) - b.scores.at(-1))
		.map((row) => scoreOf[row.username])
	assert.ok(finalScores.some((score) => score > 0))
	assert.deepEqual(finalScores, [...finalScores].sort((a, b) => a - b))
})

test('no score yet ranks last, a perfect 0 ranks first', () => {
	const rows = [['skipper', 0, 0], ['usual', 0.2, 3], ['perfect', 0, 1]]
		.map(([name, totalScore, scoredGames]) => ({ name, totalScore, scoredGames }))
	assert.deepEqual(rows.sort(byRank).map((row) => row.name), ['perfect', 'usual', 'skipper'])
})

test('impact switches team, twice per season at most', async () => {
	const live = await Game.findOne({ startTime: { $lt: new Date() }, winner: null })
	const pick = { userUID: 'player', gameId: live._id, predictedTeamId: live.team1, confidence: '70' }
	const impact = () => call('player', '/prediction/impact', 'POST', {
		gameId: live._id, predictedTeamId: live.team2, confidence: '70',
	})
	await Prediction.create(pick)
	const old = { ...pick, isImpact: true }
	await Prediction.create([{ ...old, gameId: new mongoose.Types.ObjectId() }, { ...old, gameId: new mongoose.Types.ObjectId() }])
	assert.equal((await call('player', '/game/impact/active')).status, 409)
	const refused = await impact()
	assert.equal(refused.status, 409)
	assert.equal(refused.data, 'No impact remaining for user')

	await Prediction.deleteOne({ userUID: 'player', isImpact: true })
	assert.equal((await call('player', '/game/impact/active')).status, 200)
	assert.equal((await impact()).status, 201)
	assert.equal((await impact()).status, 409)
})

test('editing a game', async () => {
	const game = await Game.findOne({ startTime: { $gt: new Date() } })
	const other = await Team.findOne({ _id: { $nin: [game.team1, game.team2] } })
	const [a, b] = await Prediction.create([game.team1, game.team2].map((predictedTeamId, i) => (
		{ userUID: `remap-${i}`, gameId: game._id, predictedTeamId, confidence: '60' }
	)))
	const body = {
		gameId: game._id, gameNumber: game.gameNumber, startTime: game.startTime.toISOString(), toss: '', battingFirst: '', winner: '',
	}
	const teamsPicked = async () => [
		String((await Prediction.findById(a._id)).predictedTeamId), String((await Prediction.findById(b._id)).predictedTeamId),
	]
	// swapping sides moves nobody
	assert.equal((await call('boss', '/game/update', 'PUT', { ...body, team1: game.team2, team2: game.team1 })).status, 201)
	assert.deepEqual(await teamsPicked(), [String(game.team1), String(game.team2)])
	// replacing one team moves only its backers
	assert.equal((await call('boss', '/game/update', 'PUT', { ...body, team1: game.team1, team2: other._id })).status, 201)
	assert.deepEqual(await teamsPicked(), [String(game.team1), String(other._id)])

	const bad = await call('boss', '/game/update', 'PUT', { ...body, team1: game.team1, team2: other._id, startTime: '' })
	assert.equal(bad.status, 400)
	// toss known but batting order not yet
	const toss = await call('boss', '/game/update', 'PUT', { ...body, team1: game.team1, team2: other._id, toss: game.team1 })
	assert.equal(toss.status, 201)

	// the winner alone is enough, and can be taken back
	for (const [winner, ended] of [[String(game.team1), true], ['', false]]) {
		assert.equal((await call('boss', '/game/update', 'PUT', { ...body, team1: game.team1, team2: other._id, winner })).status, 201)
		const saved = await Game.findById(game._id)
		assert.deepEqual([String(saved.winner || ''), saved.matchEnded], [winner, ended])
	}

	for (const gameNumber of [101, 102]) {
		const added = await call('boss', '/game/add', 'POST', {
			gameNumber, team1: game.team1, team2: other._id, startTime: body.startTime, cricApiMatchId: '',
		})
		assert.equal(added.status, 201)
		assert.equal((await call('boss', `/game/delete/${added.data.createdGame}`, 'DELETE')).status, 202)
	}
})

test('results from CricAPI', async () => {
	const live = await Game.findOne({ startTime: { $lt: new Date() }, winner: null })
	const [team1, team2] = [await Team.findById(live.team1), await Team.findById(live.team2)]
	live.cricApiMatchId = 'abc'
	const data = {
		matchEnded: true, teams: [team1.fullName, team2.fullName], matchWinner: team2.fullName,
		tossWinner: team1.fullName.toLowerCase(), tossChoice: 'bowl',
	}
	const get = mock.method(axios, 'get', async () => { throw new Error('https://x?apikey=secret-key') })
	await assert.rejects(fetchResult(live), (err) => !err.message.includes('secret-key'))

	get.mock.mockImplementation(async () => ({ data: { data } }))
	assert.equal(await fetchResult(live), true)
	const saved = await Game.findById(live._id)
	assert.deepEqual([saved.winner, saved.toss, saved.battingFirst].map(String), [team2.id, team1.id, team2.id])
	get.mock.restore()
})

test('undecided playoff teams do not stop a series being added', async () => {
	const matchList = [
		{ id: 'w1', dateTimeGMT: '2027-01-14T14:00:00', teams: ['Royal Challengers Bengaluru Women', 'Up Warriorz Women'] },
		{ id: 'w2', dateTimeGMT: '2027-02-07T14:00:00', teams: ['Tbc', 'Tbc'] },
	]
	const get = mock.method(axios, 'get', async () => ({ data: { data: { matchList } } }))
	const routes = await call('boss', '/cricapi/validate-and-add', 'POST', { seriesId: 's' })
	assert.deepEqual([routes.status, routes.data.createdCount], [201, 2])
	const games = await call('boss', '/cricapi/add-games', 'POST', { seriesId: 's', matchIds: ['w1', 'w2'] })
	assert.deepEqual([games.data.added.length, games.data.invalid], [1, ['w2']])
	get.mock.restore()
})

test('public stats, health and unknown routes', async () => {
	const { data } = await call(null, '/stats/message')
	assert.match(data.message, /1\. .+ - \d+\.\d{3}\n/)
	assert.doesNotMatch(data.message, /null\./)
	for (const path of ['/stats/get/predictions', '/stats/next-game', '/stats/current-game-predictions', '/rsvp/get']) {
		assert.equal((await call(null, path)).status, 201, path)
	}
	assert.equal((await call(null, '/stats/leaderboard')).status, 202)
	assert.equal((await call(null, '/health')).status, 200)
	assert.equal((await call('player', '/game/nope')).status, 404)
})
