const Game = require("../../models/mongoDB/game");
const Users = require("../../models/mongoDB/users");
const Prediction = require("../../models/mongoDB/prediction");
const constants = require("../../utils/constants");
const { computeStandings, byRank } = require("../../utils/scoring");
const Team = require("../../models/mongoDB/team");
const config = require('../../config');
const hasImpactLeft = require('../../utils/hasImpactLeft');

/**
 * Add a prediction in database.
 * @param  {Object} req request object
 * @param  {Object} res response object
 */
exports.addPrediction = async (req, res) => {
  try {
    var user = await Users.findOne({
      userUID: req.body.userUID,
      isActive: true,
    });

    let userUID = req.body.userUID;

    let game = await Game.findById(req.body.gameId);

    if (!user) {
      return res
        .status(constants.STATUS_CODE.UNPROCESSABLE_ENTITY_STATUS)
        .send("User not active");
    }

    if (!game) {
      return res
        .status(constants.STATUS_CODE.UNPROCESSABLE_ENTITY_STATUS)
        .send("Game not found");
    }

    var gameStartTime = new Date(game.startTime);
    var predictionTime = new Date();
    if (gameStartTime < predictionTime) {
      return res
        .status(constants.STATUS_CODE.CONFLICT_ERROR_STATUS)
        .send("Game already started");
    }

    if (req.body.confidence === "L") {
      await Prediction.updateMany(
        {
          userUID: userUID,
          gameId: req.body.gameId,
        },
        {
          isConsidered: false,
        }
      );
      return res
        .status(constants.STATUS_CODE.CREATED_SUCCESSFULLY_STATUS)
        .send("No prediction for game");
    }

    if (
      req.body.predictedTeamId != game.team1 &&
      req.body.predictedTeamId != game.team2
    ) {
      return res
        .status(constants.STATUS_CODE.UNPROCESSABLE_ENTITY_STATUS)
        .send("Predicted team must be one of the teams playing the game");
    }

    var confidence = req.body.confidence;
    var confidenceRegex = new RegExp("^(5[1-9]|[6-9][0-9]|100|FH)$");
    if (!confidenceRegex.test(confidence)) {
      return res
        .status(constants.STATUS_CODE.CONFLICT_ERROR_STATUS)
        .send("Invalid confidence");
    }

    await Prediction.updateMany(
      {
        userUID: userUID,
        gameId: req.body.gameId,
      },
      {
        isConsidered: false,
      }
    );

    const predictionData = new Prediction({
      confidence: confidence,
      predictedTeamId: req.body.predictedTeamId,
      userUID: userUID,
      gameId: req.body.gameId,
    });

    await predictionData.save();

    return res.status(constants.STATUS_CODE.CREATED_SUCCESSFULLY_STATUS).send({
      predictionId: predictionData._id,
      predictionTime: predictionData.predictionTime,
    });
  } catch (error) {
    console.log(`Error while adding a prediction ${error}`);
    return res
      .status(constants.STATUS_CODE.INTERNAL_SERVER_ERROR_STATUS)
      .send(error.message);
  }
};

/**
 * Add a prediction in database by admin.
 * @param  {Object} req request object
 * @param  {Object} res response object
 */
exports.addAdminPrediction = async (req, res) => {
  try {
    var user = await Users.findOne({
      _id: req.body.userId,
      isActive: true,
    });

    let game = await Game.findById(req.body.gameId);

    if (!user) {
      return res
        .status(constants.STATUS_CODE.UNPROCESSABLE_ENTITY_STATUS)
        .send("User not active");
    }

    if (!game) {
      return res
        .status(constants.STATUS_CODE.UNPROCESSABLE_ENTITY_STATUS)
        .send("Game not found");
    }

    let userUID = user.userUID;

    let existingPrediction = await Prediction.findOne({
      userUID: userUID,
      gameId: req.body.gameId
    });

    if (existingPrediction) {
      return res
        .status(constants.STATUS_CODE.UNPROCESSABLE_ENTITY_STATUS)
        .send("Prediction already exists for user. Cannot add a new one");
    }
    
    if (req.body.password != config.PREDICTION_PASSWORD) {
      return res
        .status(constants.STATUS_CODE.UNPROCESSABLE_ENTITY_STATUS)
        .send("Incorrect password");
    }

    if (req.body.confidence === "L") {
      await Prediction.updateMany(
        {
          userUID: userUID,
          gameId: req.body.gameId,
        },
        {
          isConsidered: false,
        }
      );
      return res
        .status(constants.STATUS_CODE.CREATED_SUCCESSFULLY_STATUS)
        .send("No prediction for game");
    }

    if (
      req.body.predictedTeamId != game.team1 &&
      req.body.predictedTeamId != game.team2
    ) {
      return res
        .status(constants.STATUS_CODE.UNPROCESSABLE_ENTITY_STATUS)
        .send("Predicted team must be one of the teams playing the game");
    }

    var confidence = req.body.confidence;
    var confidenceRegex = new RegExp("^(5[1-9]|[6-9][0-9]|100|FH)$");
    if (!confidenceRegex.test(confidence)) {
      return res
        .status(constants.STATUS_CODE.CONFLICT_ERROR_STATUS)
        .send("Invalid confidence");
    }

    await Prediction.updateMany(
      {
        userUID: userUID,
        gameId: req.body.gameId,
      },
      {
        isConsidered: false,
      }
    );

    const predictionData = new Prediction({
      confidence: confidence,
      predictedTeamId: req.body.predictedTeamId,
      userUID: userUID,
      gameId: req.body.gameId,
      addedByAdmin: true
    });

    await predictionData.save();

    return res.status(constants.STATUS_CODE.SUCCESS_STATUS).send({
      predictionId: predictionData._id,
    });
  } catch (error) {
    console.log(`Error while adding a prediction ${error}`);
    return res
      .status(constants.STATUS_CODE.INTERNAL_SERVER_ERROR_STATUS)
      .send(error.message);
  }
};

/**
 * Get list of predictions done by all users for a game.
 * @param  {Object} req request object
 * @param  {Object} res response object
 */
exports.getPredictionByGame = async (req, res) => {
  try {
    let allPredictions;
    allPredictions = await Prediction.find({
      gameId: req.params.gameId,
      isStrategy: false,
    });

    let gameData = await Game.findById(req.params.gameId);

    let team1Obj = await Team.findById(gameData.team1);

    let team2Obj = await Team.findById(gameData.team2);

    let allPlayers = {};
    for (var prediction of allPredictions) {
      if (prediction.userUID in allPlayers) {
        allPlayers[prediction.userUID].push({
          predictionId: prediction._id,
          confidence: prediction.confidence,
          predictedTeam:
            prediction.predictedTeamId.toString() == gameData.team1.toString()
              ? team1Obj
              : team2Obj,
          predictionTime: prediction.predictionTime,
          isConsidered: prediction.isConsidered,
          isImpact: prediction.isImpact,
          addedByAdmin: prediction.addedByAdmin
        });
      } else {
        allPlayers[prediction.userUID] = [
          {
            predictionId: prediction._id,
            confidence: prediction.confidence,
            predictedTeam:
              prediction.predictedTeamId.toString() == gameData.team1.toString()
                ? team1Obj
                : team2Obj,
            predictionTime: prediction.predictionTime,
            isConsidered: prediction.isConsidered,
            isImpact: prediction.isImpact,
            addedByAdmin: prediction.addedByAdmin
          },
        ];
      }
    }

    let userData;
    let returnData = [];
    for (var userUID in allPlayers) {
      userData = await Users.findOne({
        userUID: userUID,
      });
      returnData.push({
        mongoId: userData?._id,
        username: userData?.username || "Former player",
        prediction: allPlayers[userUID],
      });
    }

    return res
      .status(constants.STATUS_CODE.CREATED_SUCCESSFULLY_STATUS)
      .send(returnData);
  } catch (error) {
    console.log(`Error while getPredictionByGame ${error}`);
    return res
      .status(constants.STATUS_CODE.INTERNAL_SERVER_ERROR_STATUS)
      .send(error.message);
  }
};

/**
 * Get list of active predictions done by users for a game.
 * @param  {Object} req request object
 * @param  {Object} res response object
 */
exports.getPredictionByGameToShowUser = async (req, res) => {
  try {
    const game = await Game.findById(req.params.gameId);
    if (!game) {
      return res
        .status(constants.STATUS_CODE.NOT_FOUND_STATUS)
        .send("Game not found");
    }
    if (game.startTime > new Date()) {
      return res
        .status(constants.STATUS_CODE.FORBIDDEN_ERROR_STATUS)
        .send("Predictions are hidden until the game starts");
    }

    const predictions = await Prediction.find({
      gameId: game._id,
      isConsidered: true,
      isStrategy: false,
    });
    const users = await Users.find({
      userUID: { $in: predictions.map((prediction) => prediction.userUID) },
    });
    const usernames = new Map(users.map((user) => [user.userUID, user.username]));
    const team1 = await Team.findById(game.team1);
    const team2 = await Team.findById(game.team2);

    // Most confident in team 1 first, most confident in team 2 last.
    const lean = (prediction) => {
      const confidence =
        prediction.confidence === "FH" ? 101 : Number(prediction.confidence);
      return String(prediction.predictedTeamId) === String(game.team1)
        ? confidence
        : -confidence;
    };
    predictions.sort((a, b) => lean(b) - lean(a));

    return res.status(constants.STATUS_CODE.CREATED_SUCCESSFULLY_STATUS).send(
      predictions.map((prediction) => ({
        username: usernames.get(prediction.userUID) || "Former player",
        prediction: {
          predictionId: prediction._id,
          confidence: prediction.confidence,
          predictedTeam:
            String(prediction.predictedTeamId) === String(game.team1)
              ? team1
              : team2,
          predictionTime: prediction.predictionTime,
          isConsidered: prediction.isConsidered,
          isImpact: prediction.isImpact,
        },
      }))
    );
  } catch (error) {
    console.log(`Error while getting predictions of game ${error}`);
    return res
      .status(constants.STATUS_CODE.INTERNAL_SERVER_ERROR_STATUS)
      .send(error.message);
  }
};

/**
 * Get leaderboard.
 * @param  {Object} req request object
 * @param  {Object} res response object
 */
exports.getLeaderboard = async (req, res) => {
  try {
    let allUsers = await Users.find({
      isActive: true,
    });

    allUsers.sort(byRank);

    let leaderboardData = [];
    let playerPosition = 1;
    for (var obj of allUsers) {
      if (obj.isAdmin) {
        leaderboardData.push({
          position: null,
          username: obj.username,
          score: obj.totalScore,
          hasScore: obj.scoredGames > 0,
          freeHitsRemaining: null,
          leavesRemaining: null,
          impactRemaining: null,
          isAdmin: true,
          isMe: false,
        });
      } else {
        leaderboardData.push({
          position: playerPosition,
          username: obj.username,
          score: obj.totalScore,
          hasScore: obj.scoredGames > 0,
          freeHitsRemaining: obj.freeHitsRemaining,
          leavesRemaining: obj.leavesRemaining,
          impactRemaining: obj.impactRemaining,
          isAdmin: false,
          isMe: obj.userUID === req.body.userUID,
        });
        playerPosition += 1;
      }
    }

    return res
      .status(constants.STATUS_CODE.ACCEPTED_STATUS)
      .send(leaderboardData);
  } catch (error) {
    console.log(`Error game/startGame ${error}`);
    return res
      .status(constants.STATUS_CODE.INTERNAL_SERVER_ERROR_STATUS)
      .send(error.message);
  }
};

/**
 * Get predictions of user.
 * @param  {Object} req request object
 * @param  {Object} res response object
 */
exports.getPredictionsOfUser = async (req, res) => {
  try {
    let userData = await Users.findOne({
      userUID: req.body.userUID,
    });

    let allPredictions = await Prediction.find({
      userUID: req.body.userUID,
      isConsidered: true,
    });

    let predictionByGame = {};
    for (var prediction of allPredictions) {
      predictionByGame[prediction.gameId] = {
        confidence: prediction.confidence,
        predictedTeam: prediction.predictedTeamId,
        isImpact: prediction.isImpact,
        predictionTime: prediction.predictionTime,
      };
    }

    let allGames = await Game.find().sort("startTime");
    let allTeams = await Team.find();
    let teamById = {};
    for (var teamObj of allTeams) {
      teamById[teamObj._id] = teamObj;
    }

    let returnData = [];
    let confidence,
      predictedTeam,
      gameStartTime,
      isImpact,
      currentTime = new Date();
    for (var game of allGames) {
      gameStartTime = new Date(game.startTime);
      isImpact = false;
      if (game._id in predictionByGame) {
        confidence = predictionByGame[game._id].confidence;
        predictedTeam = teamById[predictionByGame[game._id].predictedTeam];
        isImpact = predictionByGame[game._id].isImpact;
      } else if (gameStartTime < currentTime) {
        confidence = "L";
        predictedTeam = {};
      } else {
        confidence = "-";
        predictedTeam = {};
      }

      returnData.push({
        gameNumber: game.gameNumber,
        id: game._id,
        gameId: game._id,
        startTime: game.startTime,
        gameStarted: game.startTime < currentTime,
        team1: teamById[game.team1],
        team2: teamById[game.team2],
        confidence: confidence,
        predictedTeam: predictedTeam,
        isImpact: isImpact,
        predictionTime: predictionByGame[game._id]?.predictionTime ?? null,
        winner: game.winner == null ? {} : teamById[game.winner],
      });
    }

    return res.status(constants.STATUS_CODE.ACCEPTED_STATUS).send({
      username: userData.username,
      // positionOnLeaderoard: userData.positionOnLeaderoard,
      // freeHitsRemaining: userData.freeHitsRemaining,
      // leavesRemaining: userData.leavesRemaining,
      score: userData.totalScore,
      predictions: returnData,
    });
  } catch (error) {
    console.log(`Error getPredictionsOfUser ${error}`);
    return res
      .status(constants.STATUS_CODE.INTERNAL_SERVER_ERROR_STATUS)
      .send(error.message);
  }
};

/**
 * Get graph.
 * @param  {Object} req request object
 * @param  {Object} res response object
 */
exports.getGraph = async (req, res) => {
  try {
    const games = await Game.find({ winner: { $ne: null } }).sort(
      "startTime gameNumber"
    );
    const users = await Users.find({ isAdmin: false, isActive: true });
    const predictions = await Prediction.find({
      gameId: { $in: games.map((game) => game._id) },
      isConsidered: true,
    });
    const standings = computeStandings(
      users.map((user) => user.userUID),
      games,
      predictions
    );

    const userScores = {};
    for (const user of users) {
      userScores[user.userUID] = { username: user.username, scores: [] };
    }
    // "scores" holds the player's position after each game.
    games.forEach((game, index) => {
      Object.keys(standings)
        .sort((a, b) => standings[a].history[index] - standings[b].history[index])
        .forEach((userUID, position) =>
          userScores[userUID].scores.push(position + 1)
        );
    });

    return res.status(constants.STATUS_CODE.ACCEPTED_STATUS).send({
      gameNumbers: games.map((game) => game.gameNumber),
      userScores,
    });
  } catch (error) {
    console.log(`Error in getGraph ${error}`);
    return res
      .status(constants.STATUS_CODE.INTERNAL_SERVER_ERROR_STATUS)
      .send(error.message);
  }
};

/**
 * Add a impact prediction in database.
 * @param  {Object} req request object
 * @param  {Object} res response object
 */
exports.addImpactPrediction = async (req, res) => {
  try {
    var user = await Users.findOne({
      userUID: req.body.userUID,
      isActive: true,
    });

    let userUID = req.body.userUID;

    let game = await Game.findById(req.body.gameId);

    if (!user) {
      return res
        .status(constants.STATUS_CODE.UNPROCESSABLE_ENTITY_STATUS)
        .send("User not active");
    }

    if (!game) {
      return res
        .status(constants.STATUS_CODE.UNPROCESSABLE_ENTITY_STATUS)
        .send("Game not found");
    }

    var gameStartTime = new Date(game.startTime);
    var predictionTime = new Date();

    let timeSinceStart = (predictionTime - gameStartTime) / (1000 * 60);

    if (timeSinceStart < 0) {
      return res
        .status(constants.STATUS_CODE.CONFLICT_ERROR_STATUS)
        .send("Cannot add impact prediction before game has started");
    }

    if (
      timeSinceStart > constants.PREDICTION_INFO.TIME_SINCE_START_FOR_IMPACT
    ) {
      return res
        .status(constants.STATUS_CODE.CONFLICT_ERROR_STATUS)
        .send(
          "Cannot add impact prediction " +
            constants.PREDICTION_INFO.TIME_SINCE_START_FOR_IMPACT +
            " mins after game has started"
        );
    }

    if (req.body.confidence === "L") {
      return res
        .status(constants.STATUS_CODE.CONFLICT_ERROR_STATUS)
        .send("Cannot leave impact prediction");
    }

    if (
      req.body.predictedTeamId != game.team1 &&
      req.body.predictedTeamId != game.team2
    ) {
      return res
        .status(constants.STATUS_CODE.UNPROCESSABLE_ENTITY_STATUS)
        .send("Predicted team must be one of the teams playing the game");
    }

    var confidence = req.body.confidence;
    var confidenceRegex = new RegExp("^(5[1-9]|[6-9][0-9]|100|FH)$");
    if (!confidenceRegex.test(confidence)) {
      return res
        .status(constants.STATUS_CODE.CONFLICT_ERROR_STATUS)
        .send("Invalid confidence");
    }

    if (!(await hasImpactLeft(user))) {
      return res
        .status(constants.STATUS_CODE.CONFLICT_ERROR_STATUS)
        .send("No impact remaining for user");
    }

    let allPredictions = await Prediction.find({
      userUID: userUID,
      isConsidered: true,
      gameId: game._id,
    });

    if (allPredictions.length == 0) {
      return res
        .status(constants.STATUS_CODE.CONFLICT_ERROR_STATUS)
        .send("Cannot add impact when prediction is not available");
    }

    if (allPredictions[0].isImpact) {
      return res
        .status(constants.STATUS_CODE.CONFLICT_ERROR_STATUS)
        .send("Impact used for this game");
    }

    if (allPredictions[0].confidence != confidence) {
      return res
        .status(constants.STATUS_CODE.CONFLICT_ERROR_STATUS)
        .send("Cannot change confidence during impact prediction");
    }

    if (allPredictions[0].predictedTeamId == req.body.predictedTeamId) {
      return res
        .status(constants.STATUS_CODE.CONFLICT_ERROR_STATUS)
        .send("Team must be changed for impact prediction");
    }

    await Prediction.updateMany(
      {
        userUID: userUID,
        gameId: req.body.gameId,
      },
      {
        isConsidered: false,
      }
    );

    const predictionData = new Prediction({
      confidence: confidence,
      predictedTeamId: req.body.predictedTeamId,
      userUID: userUID,
      gameId: req.body.gameId,
      isImpact: true,
    });

    await predictionData.save();

    return res.status(constants.STATUS_CODE.CREATED_SUCCESSFULLY_STATUS).send({
      predictionId: predictionData._id,
      predictionTime: predictionData.predictionTime,
    });
  } catch (error) {
    console.log(`Error while adding a prediction ${error}`);
    return res
      .status(constants.STATUS_CODE.INTERNAL_SERVER_ERROR_STATUS)
      .send(error.message);
  }
};
