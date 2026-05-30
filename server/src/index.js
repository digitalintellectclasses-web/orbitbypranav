import express from 'express';
import cors from 'cors';
import { createServer } from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import 'dotenv/config';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const server = createServer(app);

app.use(cors());
app.use(express.json());

// Serve built client
const clientDist = path.join(__dirname, '../../client/dist');
app.use(express.static(clientDist));

// API routes
import shiftsRouter from './routes/shifts.js';
import locationsRouter from './routes/locations.js';
import staffRouter from './routes/staff.js';

app.use('/api/shifts', shiftsRouter);
app.use('/api/locations', locationsRouter);
app.use('/api/staff', staffRouter);

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', uptime: process.uptime() });
});

// Socket.io
import { setupSocket } from './socket.js';
setupSocket(server);

// SPA fallback — serve index.html for all non-API, non-static routes
app.get('*', (req, res) => {
  res.sendFile(path.join(clientDist, 'index.html'));
});

const PORT = process.env.PORT || 4000;
server.listen(PORT, '0.0.0.0', () => {
  console.log(`[Orbit Server] Running on port ${PORT}`);
  console.log(`[Orbit Server] Local:   http://localhost:${PORT}`);
  console.log(`[Orbit Server] Staff:   http://localhost:${PORT}/staff`);
  console.log(`[Orbit Server] Admin:   http://localhost:${PORT}/admin`);
});
