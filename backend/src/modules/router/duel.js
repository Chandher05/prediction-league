'use strict';

const express = require('express');
const duelController = require('../controller/duel');

const router = express.Router();

router.get('/', duelController.getDuels);

module.exports = router;
