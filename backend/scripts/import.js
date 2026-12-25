'use strict';

// node scripts/import.js teams
// node scripts/import.js games <csv> <year>
// CSV columns: No,Date,Month,Match,Time (IST)

const fs = require('fs')
const Game = require('../src/models/mongoDB/game')
const Prediction = require('../src/models/mongoDB/prediction')
const Strategy = require('../src/models/mongoDB/strategy')
const Team = require('../src/models/mongoDB/team')
const Users = require('../src/models/mongoDB/users')
const teamNames = require('../src/utils/teamNames')
const { teamFinder } = require('../src/utils/cricapi')
const updateLeaderboard = require('../src/utils/updateLeaderboard')
const updateStrategy = require('../src/utils/updateStrategies')

const IPL = ['CSK', 'DC', 'GT', 'KKR', 'LSG', 'MI', 'PBKS', 'RR', 'RCB', 'SRH']

const importTeams = async () => {
	for (const { fullName, shortName, colorCode } of Object.values(teamNames)) {
		if (!IPL.includes(shortName)) continue
		await Team.updateOne({ shortName }, { $setOnInsert: { fullName, colorCode } }, { upsert: true })
	}
}

// shortcut: splits on commas only, use a CSV parser if a fixture list ever has quoted fields
const parseGames = (csv, year, findTeam) => {
	const [header, ...lines] = csv.trim().split(/\r?\n/)
	const columns = header.split(',').map((column) => column.trim())
	return lines.filter((line) => line.trim()).map((line) => {
		const cells = line.split(',')
		const row = Object.fromEntries(columns.map((column, i) => [column, (cells[i] || '').trim()]))
		const [team1, team2] = row.Match.split(' vs ').map(findTeam)
		const startTime = new Date(`${row.Date} ${row.Month} ${year} ${row['Time (IST)']} GMT+0530`)
		if (!Number(row.No) || !team1 || !team2 || isNaN(startTime)) throw new Error(`Cannot read this line: ${line}`)
		return { gameNumber: Number(row.No), team1, team2, startTime }
	})
}

const importGames = async (file, year) => {
	const games = parseGames(fs.readFileSync(file, 'utf8'), year, teamFinder(await Team.find()))
	let added = 0
	for (const { gameNumber, ...game } of games) {
		const result = await Game.updateOne(
			{ gameNumber },
			{ $setOnInsert: { ...game, cricApiMatchId: '', matchEnded: false } },
			{ upsert: true }
		)
		added += result.upsertedCount
	}
	return { added, skipped: games.length - added }
}

// Fills an empty development database. Does nothing if there are teams already.
const seedDemo = async () => {
	if (await Team.exists({})) return
	await importTeams()
	const teams = await Team.find().sort('shortName')

	const HOUR = 60 * 60 * 1000
	const hoursFromNow = [-144, -120, -96, -72, -48, -24, -5 / 60, 4, 28, 32, 52, 76, 100]
	const games = await Game.create(hoursFromNow.map((hours, i) => {
		const team1 = teams[i % teams.length]._id
		const team2 = teams[(i + 3) % teams.length]._id
		const result = hours <= -24 ? {
			toss: i % 2 ? team1 : team2,
			battingFirst: i % 3 ? team1 : team2,
			winner: i % 3 ? team1 : team2,
			matchEnded: true,
		} : {}
		return { gameNumber: i + 1, team1, team2, startTime: new Date(Date.now() + hours * HOUR), ...result }
	}))

	const names = ['Asha', 'Ben', 'Chitra', 'Dev', 'Esha', 'Farhan']
	await Users.create(names.map((name) => ({
		userUID: `demo-${name}`, username: name, email: `${name.toLowerCase()}@example.com`,
	})))
	const started = games.filter((game) => game.startTime < new Date())
	await Prediction.create(names.flatMap((name, u) =>
		started.filter((game, g) => (u + g) % 5 !== 4).map((game, g) => ({
			userUID: `demo-${name}`,
			gameId: game._id,
			predictedTeamId: (u * 2 + g) % 3 ? game.team1 : game.team2,
			confidence: (u + g) % 6 === 5 ? 'FH' : String(55 + ((u * 13 + g * 7) % 45)),
			predictionTime: new Date(game.startTime - HOUR * (1 + u * 4) - g * 7 * 60 * 1000),
		}))
	))

	const bot = await Users.create({
		userUID: 'bot-toss-winner', username: 'Always the toss winner', email: 'admin', isAdmin: true, sendEmail: false,
	})
	await Strategy.create({ userId: bot._id, userUID: bot.userUID, confidence: '60', typeOfStrategy: 'TOSS_WINNER' })
	for (const game of started) await updateStrategy(game._id)
	await updateLeaderboard()
	console.log('Added demo teams, games and players')
}

module.exports = { importTeams, importGames, parseGames, seedDemo }

if (require.main === module) {
	require('dotenv').config({ quiet: true })
	const mongoose = require('mongoose')
	const [command, file, year] = process.argv.slice(2)
	const run = async () => {
		if (!['teams', 'games'].includes(command) || (command === 'games' && !(file && Number(year)))) {
			throw new Error('Usage: node scripts/import.js teams | games <csv> <year>')
		}
		if (!process.env.MONGODB_URL) throw new Error('MONGODB_URL is not set')
		await mongoose.connect(process.env.MONGODB_URL)
		if (command === 'teams') await importTeams()
		else console.log(await importGames(file, year))
		console.log('Done')
	}
	run()
		.catch((err) => { console.error(err.message); process.exitCode = 1 })
		.finally(() => mongoose.disconnect())
}
