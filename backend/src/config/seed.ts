import bcrypt from 'bcryptjs';
import prisma from './db';

export async function ensureSeedData() {
  const userCount = await prisma.user.count();
  if (userCount === 0) {
    const userPwd = await bcrypt.hash('Password@1', 10);
    const adminPwd = await bcrypt.hash('Admin@123', 10);

    await prisma.user.createMany({
      data: [
        { name: 'Aarav Sharma', email: 'aarav@ticketwave.in', password: userPwd, role: 'USER' },
        { name: 'Admin', email: 'admin@ticketwave.in', password: adminPwd, role: 'ADMIN' },
      ],
    });
  }

  const eventCount = await prisma.event.count();
  if (eventCount === 0) {
    const now = Date.now();
    await prisma.event.createMany({
      data: [
        {
          eventCode: 'EVT-2026-NEON',
          name: 'Neon Nights Tour: Synthwave Live',
          description: 'Immersive spatial audio & analog synth live concert under the Mumbai skyline.',
          venue: 'MMRDA Grounds, Mumbai',
          category: 'Concert',
          dateTime: new Date(now + 86400000 * 6),
          ticketPrice: 1499,
          seatsAvailable: 142,
          totalSeats: 240,
        },
        {
          eventCode: 'EVT-2026-TECH',
          name: 'India Tech & AI Summit 2026',
          description: 'Keynote sessions on foundation models, robotics, and sustainable cloud systems.',
          venue: 'BIEC, Bengaluru',
          category: 'Conference',
          dateTime: new Date(now + 86400000 * 10),
          ticketPrice: 2499,
          seatsAvailable: 86,
          totalSeats: 240,
        },
        {
          eventCode: 'EVT-2026-T20',
          name: 'T20 Cricket Derby: Mumbai vs Bengaluru',
          description: 'Floodlit franchise rivalry clash under the stadium lights.',
          venue: 'Wankhede Stadium, Mumbai',
          category: 'Sports',
          dateTime: new Date(now + 86400000 * 3),
          ticketPrice: 1200,
          seatsAvailable: 0,
          totalSeats: 240,
        },
        {
          eventCode: 'EVT-2026-NCPA',
          name: "Shakespeare's Hamlet: Modern Revival",
          description: 'Contemporary stage adaptation featuring live chamber strings and minimalist set design.',
          venue: 'NCPA Jamshed Bhabha Theatre, Mumbai',
          category: 'Theatre',
          dateTime: new Date(now + 86400000 * 8),
          ticketPrice: 999,
          seatsAvailable: 48,
          totalSeats: 240,
        },
      ],
    });
  }
}
