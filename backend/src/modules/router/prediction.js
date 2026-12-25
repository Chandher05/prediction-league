'use strict';

const express = require('express');
const gameController = require('../controller/prediction');
const { requireAdmin } = require('../../auth');

const router = express.Router();

router.post('/new', gameController.addPrediction);
router.post('/admin/new', requireAdmin, gameController.addAdminPrediction);
router.get('/game/:gameId', requireAdmin, gameController.getPredictionByGame);
router.get('/sorted/game/:gameId', gameController.getPredictionByGameToShowUser);
router.get('/leaderboard', gameController.getLeaderboard);
router.get('/user', gameController.getPredictionsOfUser);
router.get('/graph', gameController.getGraph);
router.post('/impact', gameController.addImpactPrediction);

module.exports = router;
