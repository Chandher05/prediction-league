'use strict';

const express = require('express');
const teamsController = require('../controller/teams');
const { requireAdmin } = require('../../auth');

const router = express.Router();

router.post('/add', requireAdmin, teamsController.addTeam);
router.get('/all', teamsController.allTeams);
router.get('/id/:teamId', teamsController.getTeamById);
router.put('/update', requireAdmin, teamsController.updateTeam);

module.exports = router;
