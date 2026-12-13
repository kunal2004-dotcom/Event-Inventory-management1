import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import type { UserRepository } from '../repositories/userRepository';
import type { AuthTokenPayload, PublicUser, User } from '../types';
import { ConflictError, UnauthorizedError, ValidationError } from '../utils/errors';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MIN_PASSWORD_LENGTH = 6;
const SALT_ROUNDS = 10;

export interface AuthResult {
  user: PublicUser;
  token: string;
}

/**
 * Handles user registration, credential verification, and JWT issuance/verification.
 */
export class AuthService {
  constructor(
    private readonly userRepo: UserRepository,
    private readonly jwtSecret: string
  ) {}

  private toPublicUser(user: User): PublicUser {
    const { passwordHash: _ignored, ...publicUser } = user;
    return publicUser;
  }

  private signToken(user: User): string {
    const payload: AuthTokenPayload = {
      userId: user.id,
      email: user.email,
      role: user.role,
    };
    return jwt.sign(payload, this.jwtSecret, { expiresIn: '24h' });
  }

  private normalizeEmail(email: unknown): string {
    if (typeof email !== 'string') {
      throw new ValidationError('Email is required');
    }
    const normalized = email.trim().toLowerCase();
    if (!EMAIL_REGEX.test(normalized)) {
      throw new ValidationError('Please provide a valid email address');
    }
    return normalized;
  }

  public async register(input: {
    name: unknown;
    email: unknown;
    password: unknown;
  }): Promise<AuthResult> {
    if (typeof input.name !== 'string' || input.name.trim().length === 0) {
      throw new ValidationError('Name is required');
    }
    const name = input.name.trim();
    const email = this.normalizeEmail(input.email);

    if (typeof input.password !== 'string' || input.password.length < MIN_PASSWORD_LENGTH) {
      throw new ValidationError(`Password must be at least ${MIN_PASSWORD_LENGTH} characters long`);
    }

    const existing = this.userRepo.findByEmail(email);
    if (existing) {
      throw new ConflictError('An account with this email already exists');
    }

    const passwordHash = await bcrypt.hash(input.password, SALT_ROUNDS);
    const user = this.userRepo.create({
      name,
      email,
      passwordHash,
      role: 'user',
    });

    return {
      user: this.toPublicUser(user),
      token: this.signToken(user),
    };
  }

  public async login(input: { email: unknown; password: unknown }): Promise<AuthResult> {
    if (typeof input.email !== 'string' || typeof input.password !== 'string') {
      throw new ValidationError('Email and password are required');
    }

    const trimmedEmail = input.email.trim().toLowerCase();
    if (!trimmedEmail || !input.password) {
      throw new ValidationError('Email and password are required');
    }

    const user = this.userRepo.findByEmail(trimmedEmail);
    if (!user) {
      throw new UnauthorizedError('Invalid email or password');
    }

    const validPassword = await bcrypt.compare(input.password, user.passwordHash);
    if (!validPassword) {
      throw new UnauthorizedError('Invalid email or password');
    }

    return {
      user: this.toPublicUser(user),
      token: this.signToken(user),
    };
  }

  public verifyToken(token: string): AuthTokenPayload {
    try {
      const decoded = jwt.verify(token, this.jwtSecret) as AuthTokenPayload;
      if (!decoded || typeof decoded.userId !== 'number') {
        throw new UnauthorizedError('Invalid authentication token');
      }
      return decoded;
    } catch {
      throw new UnauthorizedError('Invalid or expired authentication token');
    }
  }
}
