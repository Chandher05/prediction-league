'use strict';

const domain = process.env.RAILWAY_PUBLIC_DOMAIN

module.exports = {
	port: process.env.PORT || 8000,
	mongoUrl: process.env.MONGODB_URL,
	cricapiKey: process.env.CRICAPI_KEY,
	firebaseProjectId: process.env.FIREBASE_PROJECT_ID || 'prediction-league-4893a',
	PREDICTION_PASSWORD: process.env.PREDICTION_PASSWORD,
	APPLICATION_URL: process.env.APPLICATION_URL || (domain ? `https://${domain}` : 'http://localhost:3000'),
	adminEmails: (process.env.ADMIN_EMAILS || '').split(',').map((email) => email.trim().toLowerCase()).filter(Boolean),
}
