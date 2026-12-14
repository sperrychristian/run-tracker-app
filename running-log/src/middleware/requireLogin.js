// function to require login if not authenticated - read that isAuthenticated is built into passport
// checks to confirm a user is authenticated
function enforceLogin(req, res, next) {
    if(req.isAuthenticated()) {
        return next();
    } 
    res.redirect('/login')
}

module.exports = enforceLogin;