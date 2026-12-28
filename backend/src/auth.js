'use strict';

const { initializeApp } = require('firebase-admin/app')
const { getAuth } = require('firebase-admin/auth')
const config = require('./config')
const Users = require('./models/mongoDB/users')
const updateLeaderboard = require('./utils/updateLeaderboard')

// Verifying ID tokens only needs the project id, not a service account.
initializeApp({ projectId: config.firebaseProjectId })

const ensureUser = async ({ uid, email, name }) => {
	if (await Users.exists({ userUID: uid })) return
	try {
		await Users.updateOne(
			{ userUID: uid },
			{ $setOnInsert: { username: String(name || email || 'Player').slice(0, 50), email: email || 'unknown' } },
			{ upsert: true }
		)
	} catch (err) {
		if (err.code === 11000) return // a parallel request created the player
		throw err
	}
	// Someone joining late has already used leaves for the games they missed.
	await updateLeaderboard()
}

const checkAuth = async (req, res, next) => {
	const [scheme, token] = (req.headers.authorization || '').split(' ')
	if (scheme !== 'Bearer' || !token) return res.status(401).send('Please sign in')

	let decoded
	try {
		decoded = await getAuth().verifyIdToken(token)
	} catch (err) {
		// firebase-admin gives a failed download of Google's keys the same code as a bad token, so only the
		// message tells them apart. A 401 would sign the player out for our network problem.
		if (/^Error (while making request|fetching public keys)/.test(err.message)) {
			console.error(err)
			return res.status(503).send("Can't check your sign-in right now. Please try again in a minute")
		}
		return res.status(401).send('Your session has expired. Please sign in again')
	}

	try {
		await ensureUser(decoded)
	} catch (err) {
		return next(err)
	}
	req.isAdmin = Boolean(decoded.email_verified)
		&& config.adminEmails.includes(String(decoded.email).toLowerCase())
	req.body.userUID = decoded.uid
	next()
}

const requireAdmin = (req, res, next) =>
	req.isAdmin ? next() : res.status(403).send('Admins only')

module.exports = { checkAuth, requireAdmin }
