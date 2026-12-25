'use strict';

require('dotenv').config({ quiet: true })
const mongoose = require('mongoose')
const config = require('./src/config')
const app = require('./src/app')
const Users = require('./src/models/mongoDB/users')
const { startWinnerCron } = require('./src/utils/updateMatchWinner')

async function main() {
	if (!config.mongoUrl) {
		throw new Error('MONGODB_URL is not set. For local development run "npm run dev" from the repository root.')
	}
	await mongoose.connect(config.mongoUrl)
	console.log('MongoDB connected')
	// The unique index stops parallel first requests creating a player twice.
	await Users.init().catch((err) => console.error(`Could not index users: ${err.message}`))

	if (config.adminEmails.length === 0) console.warn('ADMIN_EMAILS is not set: nobody can use the admin pages')
	if (config.cricapiKey) startWinnerCron()
	else console.log('CRICAPI_KEY is not set: match winners will not update automatically')

	app.listen(config.port, () => console.log(`Listening on ${config.port}`))
}

main().catch((err) => {
	console.error(`Could not start: ${err.message}`)
	process.exit(1)
})
