import { Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcryptjs';
import * as crypto from 'crypto';
import { PrismaService } from '../prisma/prisma.service';
import { LoginDto } from './dto/login.dto';
import { User, UserRole } from '@studio/types';

// Compared against when the email is unknown or not allowed to sign in, so every failed login
// takes about as long and the response does not reveal which emails exist.
const TIMING_DUMMY_HASH = bcrypt.hashSync(crypto.randomBytes(16).toString('hex'), 12);

const REUSE_GRACE_MS = 10_000;

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
  ) {}

  async login(dto: LoginDto) {
    const user = await this.prisma.user.findUnique({
      where: { email: dto.email },
      omit: { passwordHash: false },
      include: { staff: { select: { isActive: true } } },
    });
    // Only the studio team signs in: there is no client portal, so client accounts cannot log in.
    if (!user || user.role === UserRole.CLIENT) {
      await bcrypt.compare(dto.password, TIMING_DUMMY_HASH);
      throw new UnauthorizedException('Correo o contraseña incorrectos');
    }

    const valid = await bcrypt.compare(dto.password, user.passwordHash);
    if (!valid || this.isDeactivated(user)) throw new UnauthorizedException('Correo o contraseña incorrectos');

    const accessToken = this.jwt.sign({ sub: user.id, role: user.role });
    const refreshToken = await this.createRefreshToken(user.id);

    return {
      accessToken,
      refreshToken,
      user: {
        id: user.id,
        email: user.email,
        fullName: user.fullName,
        role: user.role,
        avatarUrl: user.avatarUrl,
      },
    };
  }

  async refresh(rawToken: string) {
    if (!rawToken) throw new UnauthorizedException('No refresh token');

    const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');
    const record = await this.prisma.refreshToken.findUnique({ where: { tokenHash } });

    // A revoked token coming back means someone kept a copy: close every session of that user. Two tabs
    // refreshing at once also do it, so a token revoked moments ago is only rejected.
    if (record?.revokedAt && Date.now() - record.revokedAt.getTime() > REUSE_GRACE_MS) {
      await this.revokeAllSessions(record.userId);
    }
    if (!record || record.revokedAt || record.expiresAt < new Date()) {
      throw new UnauthorizedException('Invalid refresh token');
    }

    // Rotate: revoke old, issue new
    await this.prisma.refreshToken.update({
      where: { id: record.id },
      data: { revokedAt: new Date() },
    });

    const user = await this.prisma.user.findUnique({
      where: { id: record.userId },
      include: { staff: { select: { isActive: true } } },
    });
    if (!user || this.isDeactivated(user)) throw new UnauthorizedException('Invalid refresh token');

    const accessToken = this.jwt.sign({ sub: user.id, role: user.role });
    const refreshToken = await this.createRefreshToken(user.id);

    return {
      accessToken,
      refreshToken,
      user: { id: user.id, email: user.email, fullName: user.fullName, role: user.role },
    };
  }

  async logout(userId: string, rawToken: string) {
    if (!rawToken) return;
    const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');
    await this.prisma.refreshToken.updateMany({
      where: { userId, tokenHash, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }

  private revokeAllSessions(userId: string) {
    return this.prisma.refreshToken.updateMany({
      where: { userId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }

  /** A professional marked inactive loses access at once, even with a valid token. */
  private isDeactivated(user: { role: string; staff: { isActive: boolean } | null }) {
    return user.role === UserRole.STAFF && !user.staff?.isActive;
  }

  private async createRefreshToken(userId: string): Promise<string> {
    const raw = crypto.randomBytes(64).toString('hex');
    const tokenHash = crypto.createHash('sha256').update(raw).digest('hex');
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

    await this.prisma.refreshToken.create({ data: { userId, tokenHash, expiresAt } });
    return raw;
  }

  async validateUser(userId: string): Promise<User> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      include: { staff: { select: { isActive: true } } },
    });
    if (!user || this.isDeactivated(user)) throw new UnauthorizedException();
    return {
      id: user.id,
      email: user.email,
      fullName: user.fullName,
      phone: user.phone,
      role: user.role as User['role'],
      avatarUrl: user.avatarUrl,
      birthDate: user.birthDate,
      favoriteColor: user.favoriteColor,
      createdAt: user.createdAt,
      updatedAt: user.updatedAt,
    };
  }
}
