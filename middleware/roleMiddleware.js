const authorizeRoles = (...allowedRoles) => {
  return (req, res, next) => {
    if (!req.user || !allowedRoles.includes(req.user.role)) {
      const error = new Error(
        `Access denied. Role '${req.user ? req.user.role : 'unknown'}' is not authorized to perform this action.`
      );
      error.statusCode = 403;
      return next(error);
    }
    next();
  };
};

module.exports = authorizeRoles;