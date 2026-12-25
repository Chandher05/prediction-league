'use strict';

const express = require('express');
const gameController = require('../controller/game');
const { requireAdmin } = require('../../auth');

const router = express.Router();

router.get('/all', gameController.getAllGames);
router.get('/id/:gameId', gameController.getGameById);
router.get('/scheduled', gameController.scheduledGames);
router.get('/completed', gameController.completedGames);
router.post('/add', requireAdmin, gameController.addGame);
router.put('/update', requireAdmin, gameController.updateGame);
router.delete('/delete/:gameId', requireAdmin, gameController.deleteGame);
router.put('/update-winner/:gameId', requireAdmin, gameController.updateWinner);
router.get('/impact/active', gameController.isImpactActive);

module.exports = router;
