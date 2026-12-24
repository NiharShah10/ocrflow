const express = require('express');
const cors = require('cors');

const env = require('./config/env');
const healthRoutes = require('./routes/healthRoutes');
const authRoutes = require('./routes/authRoutes');
const ocrRoutes = require('./routes/ocrRoutes');
const documentRoutes = require('./routes/documentRoutes');
const { securityHeaders } = require('./middleware/securityMiddleware');
const {
  notFoundHandler,
  errorHandler
} = require('./middleware/errorMiddleware');

const app = express();

app.disable('x-powered-by');
app.use(securityHeaders);

const corsOptions = {
  origin(origin, callback) {
    // Allow non-browser requests (no Origin header) such as curl or health checks
    if (!origin || env.frontendUrls.includes(origin)) {
      return callback(null, true);
    }

    const corsError = new Error('Origin not allowed by CORS policy.');
    corsError.statusCode = 403;
    return callback(corsError);
  },
  methods: ['GET', 'POST', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization']
};

app.use(cors(corsOptions));
app.use(express.json({ limit: '1mb' }));

app.use('/api/health', healthRoutes);
app.use('/api/auth', authRoutes);
app.use('/api/ocr', ocrRoutes);
app.use('/api/documents', documentRoutes);

app.use(notFoundHandler);
app.use(errorHandler);

if (require.main === module) {
  app.listen(env.port, () => {
    console.log(
      `OCR backend server listening on http://localhost:${env.port} (${env.nodeEnv})`
    );
  });
}

module.exports = app;
