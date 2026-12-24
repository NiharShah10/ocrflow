function getCurrentUser(req, res) {
  return res.status(200).json({
    user: {
      id: req.user.id,
      email: req.user.email
    }
  });
}

module.exports = { getCurrentUser };
