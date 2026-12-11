import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import type { IUserRepository } from '../db/interfaces';
import { UnauthorizedError } from '../errors/AppError';
import type { PublicUser, User, UserRole } from '../types/domain';

export interface AuthConfig {
  jwtSecret: string;
  jwtExpiresIn: string;
}

export interface TokenPayload {
  sub: string;
  email: string;
  role: UserRole;
}

export interface AuthResult {
  user: PublicUser;
  token: string;
}

export interface RegisterInput {
  name: string;
  email: string;
  password: string;
}

export interface LoginInput {
  email: string;
  password: string;
}

const BCRYPT_ROUNDS = 10;

export function toPublicUser(user: User): PublicUser {
  const { passwordHash: _omitted, ...publicUser } = user;
  return publicUser;
}

/**
 * Handles user registration, password hashing, credential verification, and JWT issuance.
 */
export class AuthService {
  constructor(
    private readonly users: IUserRepository,
    private readonly config: AuthConfig
  ) {}

  public async register(input: RegisterInput): Promise<AuthResult> {
    const passwordHash = await bcrypt.hash(input.password, BCRYPT_ROUNDS);
    const created = await this.users.create({
      name: input.name,
      email: input.email,
      passwordHash,
      // Public self-registration always assigns standard user privilege.
      role: 'user',
    });

    const token = this.signToken(created);
    return { user: toPublicUser(created), token };
  }

  public async login(input: LoginInput): Promise<AuthResult> {
    const user = await this.users.findByEmail(input.email);
    if (!user) {
      throw new UnauthorizedError('Invalid email or password');
    }

    const passwordMatches = await bcrypt.compare(input.password, user.passwordHash);
    if (!passwordMatches) {
      throw new UnauthorizedError('Invalid email or password');
    }

    const token = this.signToken(user);
    return { user: toPublicUser(user), token };
  }

  public verifyToken(token: string): TokenPayload {
    try {
      const decoded = jwt.verify(token, this.config.jwtSecret);
      if (!decoded || typeof decoded !== 'object' || typeof decoded.sub !== 'string') {
        throw new UnauthorizedError('Invalid or malformed authentication token');
      }

      const role = decoded.role;
      const email = decoded.email;
      if ((role !== 'user' && role !== 'admin') || typeof email !== 'string') {
        throw new UnauthorizedError('Invalid authentication token claims');
      }

      return { sub: decoded.sub, email, role };
    } catch (error) {
      if (error instanceof UnauthorizedError) throw error;
      throw new UnauthorizedError('Invalid or expired authentication token');
    }
  }

  private signToken(user: User): string {
    const payload: TokenPayload = {
      sub: user.id,
      email: user.email,
      role: user.role,
    };

    return jwt.sign(payload, this.config.jwtSecret, {
      expiresIn: this.config.jwtExpiresIn as jwt.SignOptions['expiresIn'],
    });
  }
}
