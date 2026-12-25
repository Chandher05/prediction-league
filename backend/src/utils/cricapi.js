'use strict';

const axios = require('axios')
const config = require('../config')
const teamNames = require('./teamNames')

// Axios errors carry the request URL, which holds the API key, so only the status is passed on.
const cricapi = async (endpoint, params = {}) => {
	if (!config.cricapiKey) throw new Error('CRICAPI_KEY is not set')
	let response
	try {
		response = await axios.get(`https://api.cricapi.com/v1/${endpoint}`, {
			params: { apikey: config.cricapiKey, ...params },
			timeout: 20000,
		})
	} catch (err) {
		throw new Error(`CricAPI request failed (${err.response ? err.response.status : err.code || 'no response'})`)
	}
	const body = response.data || {}
	if (String(body.status).toLowerCase() === 'failure') {
		throw new Error(`CricAPI: ${body.reason || 'request failed'}`)
	}
	return body
}

// CricAPI is not consistent about case, and some names map to a different one in our database.
const canonicalName = (name) => {
	const key = String(name || '').trim().toLowerCase()
	const known = Object.keys(teamNames).find((teamName) => teamName.toLowerCase() === key)
	return (known ? teamNames[known].fullName : key).toLowerCase()
}

/** @returns {Function} CricAPI team name -> team id, or undefined */
const teamFinder = (teams) => {
	const idByName = new Map(teams.map((team) => [canonicalName(team.fullName), team._id]))
	return (name) => idByName.get(canonicalName(name))
}

module.exports = { cricapi, canonicalName, teamFinder }
