'use strict';

const express = require('express');
const userController = require('../controller/users');
const { requireAdmin } = require('../../auth');

const router = express.Router();

router.post('/login', userController.loginUser);
router.post('/add', requireAdmin, userController.addAdmin);
router.get('/all', requireAdmin, userController.allUsers);
router.get('/me', userController.me);
router.put('/update', requireAdmin, userController.updateAdmin);
router.put('/unsubscribe', userController.unsubscribeUser);
router.put('/resubscribe', userController.resubscribeUser);
router.post('/disable/impact', requireAdmin, userController.disableImpact);

module.exports = router;
