import { Injectable, OnModuleInit, ServiceUnavailableException, UnauthorizedException } from '@nestjs/common';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { RowDataPacket } from 'mysql2';
import { DatabaseService } from '../database/database.service.js';

interface UserRow extends RowDataPacket {
  id: string;
  username: string;
  display_name: string;
  password_hash: string;
  role: 'MANAGEMENT' | 'STUDENT';
}

@Injectable()
export class AuthService implements OnModuleInit {
  constructor(private readonly database: DatabaseService) {}

  onModuleInit() {
    const secret = process.env.JWT_SECRET;
    if (!secret) throw new Error('Missing server setting: JWT_SECRET');
    if (secret.length < 32 || secret.startsWith('replace-')) {
      throw new Error('Set JWT_SECRET to a private random value of at least 32 characters.');
    }
  }

  async login(username: string, password: string) {
    const [rows] = await this.database.pool.execute<UserRow[]>(
      'SELECT id, username, display_name, password_hash, role FROM users WHERE username = ? LIMIT 1',
      [username.trim().toLowerCase()]
    );
    const user = rows[0];
    if (!user) {
      const [[accounts]] = await this.database.pool.query<RowDataPacket[]>('SELECT COUNT(*) AS total FROM users');
      if (Number(accounts.total) === 0) {
        throw new ServiceUnavailableException('No accounts exist yet. Run npm run db:seed to create the demo accounts.');
      }
      throw new UnauthorizedException('The username or password is incorrect.');
    }
    if (!(await bcrypt.compare(password, user.password_hash))) {
      throw new UnauthorizedException('The username or password is incorrect.');
    }
    const token = jwt.sign({ sub: user.id, role: user.role }, process.env.JWT_SECRET!, { expiresIn: '8h' });
    return {
      token,
      user: { id: user.id, username: user.username, name: user.display_name, role: user.role }
    };
  }
}
