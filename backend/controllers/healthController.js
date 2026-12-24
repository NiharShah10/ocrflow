function getHealth(_req, res) {
  return res.status(200).json({
    status: 'ok',
    message: 'OCR backend API is running',
    timestamp: new Date().toISOString()
  });
}

module.exports = { getHealth };
