const router = require('express').Router();
const controller = require('../controllers/registrationController');
router.get('/', controller.home);
router.get(['/register','/registration'], controller.register);
router.post('/submit', controller.submit);
router.get('/success/:id', controller.success);
router.get(['/registrations','/dashboard'], controller.registrations);
router.get(['/features','/about'], (req,res) => res.render('guide', { features: req.path === '/features' }));
module.exports = router;
