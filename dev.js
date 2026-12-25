// Local development: throwaway MongoDB (kept in .mongo-data), API on :8000, React on :3000 (or PORT).
const fs = require('fs')
const path = require('path')
const { spawn } = require('child_process')
const backendRequire = require('module').createRequire(path.join(__dirname, 'backend/index.js'))

async function main() {
	const { MongoMemoryServer } = backendRequire('mongodb-memory-server-core')
	const mongoose = backendRequire('mongoose')
	const { seedDemo } = require('./backend/scripts/import')

	const dbPath = path.join(__dirname, '.mongo-data')
	fs.mkdirSync(dbPath, { recursive: true })
	console.log('Starting local MongoDB (the first run downloads it)...')
	const mongo = await MongoMemoryServer.create({ instance: { dbPath, storageEngine: 'wiredTiger' } })
	const MONGODB_URL = mongo.getUri('prediction-league')

	await mongoose.connect(MONGODB_URL)
	await seedDemo()
	await mongoose.disconnect()

	const run = (args, cwd, env) =>
		spawn(args[0], args.slice(1), {
			cwd: path.join(__dirname, cwd),
			env: { ...process.env, ...env },
			stdio: 'inherit',
		})
	const children = [
		// EMAIL_ID is blanked so demo data never sends real mail.
		run([process.execPath, '--watch', 'index.js'], 'backend', { MONGODB_URL, PORT: '8000', EMAIL_ID: '' }),
		run([process.execPath, 'node_modules/react-scripts/scripts/start.js'], 'frontend', { PORT: process.env.PORT || '3000' }),
	]

	let stopping = false
	const stop = async () => {
		if (stopping) return
		stopping = true
		children.forEach((child) => child.kill())
		await mongo.stop({ doCleanup: false })
		process.exit()
	}
	process.on('SIGINT', stop)
	process.on('SIGTERM', stop)
	children.forEach((child) => child.on('exit', stop))
}

main().catch((err) => {
	console.error(err)
	process.exit(1)
})
