const express = require('express');
const cors = require('cors');
const dotenv = require('dotenv');
const path = require('node:path');
const mongoose = require('mongoose');
const helmet = require('helmet');
const { apiLimiter } = require('./middleware/rateLimiters');


// to give info about the exact path of env by dotenv.
dotenv.config({ path: path.join(__dirname, '.env') });

const app = express();
const BACKEND_ROOT = __dirname;

// ye use hoga ek step piche karne ke liye taki backend aur frontend dono ko ek sath serve kar sake.
const WORKSPACE_ROOT = path.resolve(__dirname, '..');
const REACT_APP_BUILD = path.join(WORKSPACE_ROOT, 'gayatri-traders', 'build');


// env se cors ki value uthata hai aur agar value nhi mili too empty string pass kar deta jisse server crash na ho aur file ko split karke array me convert karne ke liye map function ka use kiya hai.
const allowedOrigins = (process.env.CORS_ORIGIN || '')
//Comma ke hisaab se string ko tod kar array banata hai
  .split(',')
  // galti se lage extra sapce ko hata deta hai.
  .map((origin) => origin.trim())
  //Array mein se kisi bhi khaali string ko remove kar deta hai (jaise aakhiri comma ke baad bacha khaali hissa).
  .filter(Boolean);


// ye security gate jisse hacker pata na kar sake ki server konse framework pe run kar rha his.
app.disable('x-powered-by');
if (process.env.TRUST_PROXY === 'true') app.set('trust proxy', 1);
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      ...helmet.contentSecurityPolicy.getDefaultDirectives(),
      'script-src': ["'self'", 'https://accounts.google.com', 'https://checkout.razorpay.com'],
      'style-src': ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com', 'https://accounts.google.com'],
      'font-src': ["'self'", 'https://fonts.gstatic.com'],
      'img-src': ["'self'", 'data:', 'https://res.cloudinary.com', 'https://*.googleusercontent.com'],
      'connect-src': ["'self'", 'https://accounts.google.com', 'https://oauth2.googleapis.com', 'https://*.razorpay.com'],
      'frame-src': ["'self'", 'https://accounts.google.com', 'https://*.razorpay.com'],
      'upgrade-insecure-requests': process.env.NODE_ENV === 'production' ? [] : null
    }
  }
}));
app.use(cors({ origin: allowedOrigins.length ? allowedOrigins : false }));
app.use('/api', apiLimiter);
app.use(express.json({
  limit: '32kb',
  verify(req, res, buffer) {
    if (req.originalUrl.split('?')[0] === '/api/payment/webhook') {
      req.rawBody = Buffer.from(buffer);
    }
  }
}));
app.use(express.urlencoded({ extended: true, limit: '32kb' }));



// ye check karta hai ki database connect hai ya nhi aur sath hi sath auto restart ke liye health check route ko provide karta hai.
app.get('/health', (req, res) => {
  const databaseConnected = mongoose.connection.readyState === 1;
  return res.status(databaseConnected ? 200 : 503).json({
    status: databaseConnected ? 'ok' : 'unavailable',
    database: databaseConnected ? 'connected' : 'disconnected'
  });
});

// ye config route ke liye use hota hai jisse google id or razorpay key ko forntend me bhej skae.


app.get('/api/config', (req, res) => {
  res.set('Cache-Control', 'no-store').json({
    googleClientId: process.env.GOOGLE_CLIENT_ID || '',
    razorpayKeyId: process.env.RAZORPAY_KEY_ID || ''
  });
});

// ye backend ke alag alag route ko serve karne ke liye use hota hai.

app.use('/api/auth', require('./routes/authRoutes'));
app.use('/api/products', require('./routes/productRoutes'));
app.use('/api/orders', require('./routes/orderRoutes'));
app.use('/api/payment', require('./routes/paymentRoutes'));
app.use('/api/analytics', require('./routes/analyticsRoutes'));



// ye frontend ko serve karne ke liye use hota hai aur agar user root path pe aata hai too sari file ko serve karta hai.

app.use('/account', express.static(REACT_APP_BUILD));
app.get(['/account', '/account/register', '/account/verify', '/account/welcome'], (req, res, next) => {
  res.sendFile(path.join(REACT_APP_BUILD, 'index.html'), (error) => {
    if (error) next(error);
  });
});
app.use(express.static(path.join(WORKSPACE_ROOT, 'Frontend')));
app.get('/', (req, res) => res.sendFile(path.join(WORKSPACE_ROOT, 'Frontend', 'index.html')));
app.get(['/products', '/wishlist', '/process', '/about', '/contact', '/track-order'], (req, res) => {
  res.sendFile(path.join(WORKSPACE_ROOT, 'Frontend', 'index.html'));
});
app.use('/images', express.static(path.join(WORKSPACE_ROOT, 'images')));
app.get('/admin', (req, res) => res.redirect(302, '/admin/'));
app.get(['/admin/', '/admin/admin.html'], (req, res) => res.sendFile(path.join(BACKEND_ROOT, 'admin.html')));
app.get('/admin/admin.css', (req, res) => res.sendFile(path.join(BACKEND_ROOT, 'admin.css')));
app.get('/admin/admin.js', (req, res) => res.sendFile(path.join(BACKEND_ROOT, 'admin.js')));


// ye error handling ke liye use hota hai aur agar koi route nhi milta too 404 error return karta hai aur agar server me koi error aata hai tooo 500 deta ha.
// agar hacker hack ki kosis karega too simple dkehega server couls not complete request aur agar user galat orute pe aayega too simple dekhega error.

app.use('/api', (req, res) => res.status(404).json({ message: 'API route not found.' }));
app.use((req, res) => res.status(404).send('Page not found.'));
app.use((error, req, res, next) => {
  if (res.headersSent) return next(error);
  const status = Number.isInteger(error.status) ? error.status : 500;
  if (status >= 500) console.error('Request failed:', error.message);
  return res.status(status).json({
    message: status >= 500 ? 'The server could not complete the request.' : error.message
  });
});

// database aur server ko start karne ke liye ye function call hoti hai.


async function startServer() {
  if (!process.env.MONGO_URI) throw new Error('MONGO_URI must be configured.');
  if (!process.env.JWT_SECRET || Buffer.byteLength(process.env.JWT_SECRET) < 32) {
    throw new Error('JWT_SECRET must contain at least 32 bytes of random data.');
  }
  await require('./config/db')();


  const User = require('./model/user.model');
  const adminEmail = (process.env.ADMIN_EMAIL || '').trim().toLowerCase();
  const adminPassword = process.env.ADMIN_PASSWORD || '';
  if (Boolean(adminEmail) !== Boolean(adminPassword)) {
    throw new Error('Set both ADMIN_EMAIL and ADMIN_PASSWORD to configure the admin account.');
  }
  if (adminEmail) {
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(adminEmail) || adminPassword.length < 8 || adminPassword.length > 128) {
      throw new Error('ADMIN_EMAIL must be valid and ADMIN_PASSWORD must be between 8 and 128 characters.');
    }
    const bcrypt = require('bcryptjs');
    const hashedPassword = await bcrypt.hash(adminPassword, 12);
    await User.findOneAndUpdate(
      { email: adminEmail },
      {
        name: 'Gayatri Admin',
        email: adminEmail,
        password: hashedPassword,
        role: 'admin',
        verified: true,
        authProvider: 'password'
      },
      { upsert: true, new: true }
    );
    console.log('Admin account configured:', adminEmail);
  }


  // ye port aur host ko set karne ke liye use hota hai aur agar port valid nhi hoga too error throw karega.

  const port = Number(process.env.PORT || 3000);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error('PORT must be a valid TCP port.');
  }
  const host = process.env.HOST || '0.0.0.0';
  return new Promise((resolve, reject) => {
    const server = app.listen(port, host);
    server.requestTimeout = 30000;
    server.headersTimeout = 10000;
    server.keepAliveTimeout = 5000;
    server.once('listening', () => {
      console.log(`Gayatri Traders server listening on ${host}:${port}`);
      resolve(server);
    });
    server.once('error', reject);
  });
}



// ye check akrta hai ki ye file direct run ho rhi hai ya kisi aur file se import ho rhi hai.
if (require.main === module) {
  startServer().then((server) => {
    let shuttingDown = false;
    const shutdown = (signal) => {
      if (shuttingDown) return;
      shuttingDown = true;
      console.log(`Received ${signal}; closing the server.`);
      server.close((error) => {
        if (error) {
          console.error('Could not close the HTTP server cleanly:', error);
          process.exitCode = 1;
        }
        mongoose.disconnect().catch((disconnectError) => {
          console.error('Could not disconnect from MongoDB cleanly:', disconnectError);
          process.exitCode = 1;
        });
      });
    };
    process.on('SIGTERM', () => shutdown('SIGTERM'));
    process.on('SIGINT', () => shutdown('SIGINT'));
  }).catch((error) => {
    console.error('Could not start the server:', error.message);
    process.exitCode = 1;
  });
}

module.exports = { app, startServer };
