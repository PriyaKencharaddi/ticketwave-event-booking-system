import dotenv from 'dotenv';
dotenv.config();
import app from './app';
import { ensureSeedData } from './config/seed';

const PORT = process.env.PORT || 5000;

ensureSeedData()
  .then(() => {
    app.listen(PORT, () => {
      console.log(`TicketWave API running on http://localhost:${PORT}`);
    });
  })
  .catch((err) => {
    console.error('Failed to seed database:', err);
    process.exit(1);
  });
