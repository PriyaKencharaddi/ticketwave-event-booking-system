import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import prisma from '../config/db';

const JWT_SECRET = process.env.JWT_SECRET || 'ticketwave_super_secret_jwt_key_2026';

export class AuthService {
  static async register(name: string, email: string, password: string, role = 'USER') {
    if (!name || !email || !password) {
      throw { status: 400, message: 'Name, email, and password are required' };
    }

    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) {
      throw { status: 409, message: 'Email is already registered' };
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    const normalizedRole = role.toUpperCase() === 'ADMIN' ? 'ADMIN' : 'USER';

    const user = await prisma.user.create({
      data: { name, email, password: hashedPassword, role: normalizedRole },
    });

    const token = jwt.sign({ id: user.id, email: user.email, role: user.role }, JWT_SECRET, {
      expiresIn: '24h',
    });

    return {
      token,
      user: { id: user.id, name: user.name, email: user.email, role: user.role },
    };
  }

  static async login(email: string, password: string) {
    if (!email || !password) {
      throw { status: 400, message: 'Email and password are required' };
    }

    const user = await prisma.user.findUnique({ where: { email } });
    if (!user) {
      throw { status: 401, message: 'Invalid email or password' };
    }

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      throw { status: 401, message: 'Invalid email or password' };
    }

    const token = jwt.sign({ id: user.id, email: user.email, role: user.role }, JWT_SECRET, {
      expiresIn: '24h',
    });

    return {
      token,
      user: { id: user.id, name: user.name, email: user.email, role: user.role },
    };
  }
}
