# Prediction League

Predict who wins each match of a tournament, and how sure you are. The lowest score wins.

One Node service does everything: Express serves the API and the built React app. MongoDB is the only thing it needs.

## Run it locally

```
npm run setup
npm run dev
```

Open http://localhost:3000 (or run `PORT=3001 npm run dev` if 3000 is taken) and sign in with Google. No database or Firebase setup is needed: `dev` starts a local
MongoDB with demo teams, games and players. The data is kept in `.mongo-data`; delete that folder to start over.

To see the admin pages, put `ADMIN_EMAILS=you@gmail.com` in `backend/.env`.

`npm test` runs the backend tests.

## Deploy to Railway

One service with the root directory `/`, the Railpack builder, the start command `npm start` and the health check path `/health`.
The build runs `npm run build` from the root `package.json`, on Node 24.

| Variable | Needed | What it is |
|---|---|---|
| `MONGODB_URL` | yes | MongoDB connection string |
| `ADMIN_EMAILS` | yes | Comma-separated Google emails that can use the admin pages |
| `CRICAPI_KEY` | no | Key from https://cricketdata.org. Turns on series import and automatic results |
| `PREDICTION_PASSWORD` | no | Extra password an admin must enter to add a prediction for a player |
| `APPLICATION_URL` | no | Address used in shared messages. Defaults to the Railway domain |

Add the Railway domain in Firebase console > Authentication > Settings > Authorized domains, or Google sign-in is refused.

## Start a new season

1. Point `MONGODB_URL` at a new database name and redeploy.
2. Open Admin > CricAPI, pick the series, validate and add its teams, then add the games.

Without CricAPI, set `MONGODB_URL` in `backend/.env` and load a CSV of fixtures:

```
cd backend
node scripts/import.js teams
node scripts/import.js games fixtures.csv 2027
```

```
No,Date,Month,Match,Time (IST)
22,8,Apr,Chennai Super Kings vs Kolkata Knight Riders,19:30
```

## Scoring

Your score is the average over your games, and the lowest wins. With confidence `c`:

| | Right | Wrong |
|---|---|---|
| Confidence 51-100 | (100 - c)² / 100 | c² / 100 |
| Free hit, first 2 | 0 | 25 |
| Free hit after that | 0 | 100 |

- Scores are stored and returned by the API as 0 to 1, and shown out of 100 with 3 decimals.
- Skips: 5 games are free. Each one after that counts as 35.
- Impact: twice a season you can switch teams, at the same confidence, in the first 30 minutes of a match.

## Duels

A side contest on the picks people already make. `backend/src/utils/duels.js` holds the rules and `PLAN`, the season's shape.

- Six rounds of 3 games, then the top 4 play semi-finals (2 games) and a final (2 games).
- The first draw is 24 hours before the first game. Each later round is drawn when the one before it ends.
- `PLAN` is sized for the WPL's 22 games. Change it for a longer season, along with the text in `DuelRules.jsx`.
- For a new season on the same database, empty the `duelrounds` collection.
