'use strict';

const path = require('path')
const express = require('express')
const mongoose = require('mongoose')
const { checkAuth, requireAdmin } = require('./auth')

const app = express()
const buildDir = path.join(__dirname, '../../frontend/build')
const API = ['/stats', '/rsvp', '/users', '/game', '/prediction', '/teams', '/cricapi', '/duel']

app.disable('x-powered-by')

app.get('/health', (req, res) => {
	const connected = mongoose.connection.readyState === 1
	res.status(connected ? 200 : 503).send(connected ? 'ok' : 'database not connected')
})

// Other sites and bots use the public API routes, so cross-origin calls stay allowed.
app.use(API, (req, res, next) => {
	res.set({
		'Access-Control-Allow-Origin': '*',
		'Access-Control-Allow-Methods': 'GET,HEAD,OPTIONS,POST,PUT,DELETE',
		'Access-Control-Allow-Headers': 'Origin, Accept, X-Requested-With, Content-Type, Authorization',
		'Cache-Control': 'no-cache',
	})
	if (req.method === 'OPTIONS') return res.sendStatus(204)
	next()
})
app.use(API, express.json(), express.urlencoded({ extended: true }))

app.use('/stats', require('./modules/router/stats'))
app.use('/rsvp', require('./modules/router/rsvp'))
app.use('/users', checkAuth, require('./modules/router/users'))
app.use('/game', checkAuth, require('./modules/router/game'))
app.use('/prediction', checkAuth, require('./modules/router/prediction'))
app.use('/duel', checkAuth, require('./modules/router/duel'))
app.use('/teams', checkAuth, require('./modules/router/teams'))
app.use('/cricapi', checkAuth, requireAdmin, require('./modules/router/cricapi'))
app.use(API, (req, res) => res.status(404).send('Not found'))

app.use('/static', express.static(path.join(buildDir, 'static'), { immutable: true, maxAge: '1y', fallthrough: false }))
// Express skips dot folders by default. The Android app needs assetlinks.json from this one.
app.use('/.well-known', express.static(path.join(buildDir, '.well-known'), { fallthrough: false }))
app.use(express.static(buildDir))
app.get('*', (req, res) => res.sendFile(path.join(buildDir, 'index.html')))

app.use((err, req, res, next) => {
	if (res.headersSent) return next(err)
	const status = err.status || 500
	if (status >= 500) console.error(err)
	res.status(status).send(status >= 500 ? 'Something went wrong' : err.message)
})

module.exports = app
