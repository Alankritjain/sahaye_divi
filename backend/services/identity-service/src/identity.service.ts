import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { InjectModel } from '@nestjs/mongoose';
import * as bcrypt from 'bcryptjs';
import * as crypto from 'crypto';
import { Model, Types } from 'mongoose';
import { v4 as uuidv4 } from 'uuid';
import {
  AccountStatus,
  DomainEvents,
  EventBusService,
  PUBLIC_REGISTER_ROLES,
  Role,
  parsePagination,
} from '@sahaye/common';
import {
  ForgotPasswordDto,
  LoginDto,
  RefreshTokenDto,
  RegisterDto,
  ResetPasswordDto,
  VerifyEmailDto,
} from './dto/auth.dto';
import { PasswordReset, RefreshToken, User } from './schemas/user.schema';
import { ChangePasswordDto, normalizePhone, UpdateAccountDto } from './dto/account.dto';

@Injectable()
export class IdentityService {
  constructor(
    @InjectModel(User.name) private readonly userModel: Model<User>,
    @InjectModel(RefreshToken.name) private readonly refreshModel: Model<RefreshToken>,
    @InjectModel(PasswordReset.name) private readonly resetModel: Model<PasswordReset>,
    private readonly jwtService: JwtService,
    private readonly eventBus: EventBusService,
  ) {}

  private hashToken(raw: string): string {
    return crypto.createHash('sha256').update(raw).digest('hex');
  }

  private getAccessSecret(): string {
    return process.env.JWT_ACCESS_SECRET || 'change-me-access-secret-min-32-chars-dev-only';
  }

  private getRefreshSecret(): string {
    return process.env.JWT_REFRESH_SECRET || 'change-me-refresh-secret-min-32-chars-dev-only';
  }

  private sanitizeUser(user: User) {
    return {
      id: String(user._id),
      name: user.name,
      email: user.email,
      phone: user.phone,
      role: user.role,
      status: user.status,
      emailVerified: user.emailVerified,
      createdAt: (user as unknown as { createdAt?: Date }).createdAt,
    };
  }

  private async issueTokens(user: User) {
    const jti = uuidv4();
    const payload = {
      sub: String(user._id),
      email: user.email,
      role: user.role,
      name: user.name,
      jti,
      version: user.tokenVersion ?? 0,
    };

    const accessToken = await this.jwtService.signAsync(payload, {
      secret: this.getAccessSecret(),
      expiresIn: (process.env.JWT_ACCESS_EXPIRES_IN || '15m') as any,
    });

    const refreshJti = uuidv4();
    const refreshToken = await this.jwtService.signAsync(
      { sub: String(user._id), jti: refreshJti, type: 'refresh' },
      {
        secret: this.getRefreshSecret(),
        expiresIn: (process.env.JWT_REFRESH_EXPIRES_IN || '7d') as any,
      },
    );

    const expiresAt = new Date(this.jwtService.decode<{ exp: number }>(refreshToken).exp * 1000);
    await this.refreshModel.create({
      userId: user._id,
      accessJti: jti,
      tokenHash: this.hashToken(refreshToken),
      expiresAt,
    });

    return { accessToken, refreshToken };
  }

  async register(dto: RegisterDto) {
    if (dto.role === Role.ADMIN || !PUBLIC_REGISTER_ROLES.includes(dto.role)) {
      throw new ForbiddenException('Administrator accounts cannot be created via public registration');
    }

    const existing = await this.userModel.findOne({ $or: [{ email: dto.email.toLowerCase().trim() }, { phone: normalizePhone(dto.phone) }] });
    if (existing) {
      throw new ConflictException('An account with this email or mobile number already exists');
    }

    const passwordHash = await bcrypt.hash(dto.password, 12);
    const verificationToken = crypto.randomBytes(24).toString('hex');

    const user = await this.userModel.create({
      name: dto.name.trim(),
      email: dto.email.toLowerCase().trim(),
      phone: normalizePhone(dto.phone),
      passwordHash,
      role: dto.role,
      status: [Role.PATIENT, Role.GUARDIAN].includes(dto.role) ? AccountStatus.ACTIVE : AccountStatus.PENDING_VERIFICATION,
      termsAcceptedAt: new Date(),
      termsVersion: '2026-11-30',
      emailVerified: false,
      emailVerificationTokenHash: this.hashToken(verificationToken),
    }).catch((error) => this.handleDuplicate(error));

    const tokens = await this.issueTokens(user);

    await this.eventBus.publish(DomainEvents.USER_REGISTERED, {
      userId: String(user._id),
      email: user.email,
      name: user.name,
      role: user.role,
      verificationToken: process.env.NODE_ENV === 'production' ? undefined : verificationToken,
    });

    return {
      user: this.sanitizeUser(user),
      ...tokens,
      ...(process.env.NODE_ENV !== 'production' ? { verificationToken } : {}),
    };
  }

  async provisionAdmin(dto: { name: string; email: string; password: string; phone?: string }) {
    const email = dto.email.toLowerCase().trim();
    const existing = await this.userModel.findOne({ email });
    if (existing) {
      return { user: this.sanitizeUser(existing), created: false };
    }
    const passwordHash = await bcrypt.hash(dto.password, 12);
    const user = await this.userModel.create({
      name: dto.name.trim(),
      email,
      phone: dto.phone,
      passwordHash,
      role: Role.ADMIN,
      status: AccountStatus.ACTIVE,
      emailVerified: true,
    });
    return { user: this.sanitizeUser(user), created: true };
  }

  async login(dto: LoginDto) {
    const identifier = dto.email.trim();
    const user = await this.userModel
      .findOne({ ...(identifier.includes('@') ? { email: identifier.toLowerCase() } : { phone: normalizePhone(identifier) }), deletedAt: null })
      .select('+passwordHash');

    if (!user) {
      throw new UnauthorizedException('Invalid email or password');
    }

    const valid = await bcrypt.compare(dto.password, user.passwordHash);
    if (!valid) {
      throw new UnauthorizedException('Invalid email or password');
    }

    if (user.status === AccountStatus.SUSPENDED) {
      throw new ForbiddenException('Account is suspended. Contact SAHAYE administration.');
    }

    const tokens = await this.issueTokens(user);
    return {
      user: this.sanitizeUser(user),
      ...tokens,
    };
  }

  async refresh(dto: RefreshTokenDto) {
    let decoded: { sub: string; type?: string };
    try {
      decoded = await this.jwtService.verifyAsync(dto.refreshToken, {
        secret: this.getRefreshSecret(),
      });
    } catch {
      throw new UnauthorizedException('Invalid or expired refresh token');
    }

    if (decoded.type !== 'refresh') throw new UnauthorizedException('Invalid token type');

    const tokenHash = this.hashToken(dto.refreshToken);
    // Claim rotation atomically: only one concurrent request may consume a token.
    const record = await this.refreshModel.findOneAndUpdate(
      { tokenHash, userId: decoded.sub, revokedAt: null, expiresAt: { $gt: new Date() } },
      { $set: { revokedAt: new Date() } },
      { new: true },
    );
    if (!record) {
      throw new UnauthorizedException('Refresh token is revoked or expired');
    }

    const user = await this.userModel.findById(decoded.sub);
    if (!user || user.deletedAt || user.status === AccountStatus.SUSPENDED) {
      throw new UnauthorizedException('User account is not active');
    }

    const nextTokens = await this.issueTokens(user);
    record.revokedAt = new Date();
    record.replacedByTokenHash = this.hashToken(nextTokens.refreshToken);
    await record.save();

    return {
      user: this.sanitizeUser(user),
      ...nextTokens,
    };
  }

  async logout(refreshToken?: string) {
    if (!refreshToken) return { loggedOut: true };
    const tokenHash = this.hashToken(refreshToken);
    await this.refreshModel.updateOne(
      { tokenHash, revokedAt: null },
      { $set: { revokedAt: new Date() } },
    );
    return { loggedOut: true };
  }

  async getMe(userId: string) {
    const user = await this.userModel.findById(userId);
    if (!user || user.deletedAt) {
      throw new NotFoundException('User not found');
    }
    return this.sanitizeUser(user);
  }

  private handleDuplicate(error: any): never {
    if (error?.code === 11000) throw new ConflictException('An account with this email or mobile number already exists');
    throw error;
  }

  async validateSession(accessToken: string) {
    let payload: { sub: string; jti: string; version: number };
    try {
      payload = await this.jwtService.verifyAsync(accessToken, { secret: this.getAccessSecret() });
    } catch {
      throw new UnauthorizedException('Invalid or expired access token');
    }
    if (!payload.jti || !Types.ObjectId.isValid(payload.sub)) throw new UnauthorizedException('Invalid session');
    const [user, session] = await Promise.all([
      this.userModel.findById(payload.sub),
      this.refreshModel.findOne({ accessJti: payload.jti, userId: payload.sub, revokedAt: null, expiresAt: { $gt: new Date() } }),
    ]);
    if (!user || user.deletedAt || user.status === AccountStatus.SUSPENDED || !session || payload.version !== (user.tokenVersion ?? 0)) {
      throw new UnauthorizedException('Session expired or revoked');
    }
    return { sub: String(user._id), email: user.email, name: user.name, role: user.role, status: user.status, jti: payload.jti };
  }

  async updateAccount(userId: string, dto: UpdateAccountDto) {
    const user = await this.userModel.findByIdAndUpdate(userId,
      { $set: { name: dto.name, phone: normalizePhone(dto.phone) } },
      { new: true, runValidators: true },
    ).catch((error) => this.handleDuplicate(error));
    if (!user) throw new NotFoundException('User not found');
    await this.eventBus.publish(DomainEvents.AUDIT_LOG, {
      actorId: userId, action: 'ACCOUNT_UPDATED', targetType: 'User', targetId: userId,
    });
    return this.sanitizeUser(user);
  }

  async changePassword(userId: string, dto: ChangePasswordDto) {
    const user = await this.userModel.findById(userId).select('+passwordHash');
    if (!user || !await bcrypt.compare(dto.currentPassword, user.passwordHash)) {
      throw new BadRequestException('Current password is incorrect');
    }
    if (dto.currentPassword === dto.newPassword) throw new BadRequestException('Choose a different password');
    user.passwordHash = await bcrypt.hash(dto.newPassword, 12);
    user.tokenVersion = (user.tokenVersion ?? 0) + 1;
    await user.save();
    await this.refreshModel.updateMany({ userId: user._id, revokedAt: null }, { $set: { revokedAt: new Date() } });
    await this.eventBus.publish(DomainEvents.AUDIT_LOG, {
      actorId: userId, action: 'PASSWORD_CHANGED', targetType: 'User', targetId: userId,
    });
    return { changed: true };
  }

  async verifyEmail(dto: VerifyEmailDto) {
    const tokenHash = this.hashToken(dto.token);
    const user = await this.userModel
      .findOne({ emailVerificationTokenHash: tokenHash })
      .select('+emailVerificationTokenHash');
    if (!user) {
      throw new BadRequestException('Invalid verification token');
    }
    user.emailVerified = true;
    user.emailVerificationTokenHash = undefined;
    await user.save();
    return { verified: true, email: user.email };
  }

  async forgotPassword(dto: ForgotPasswordDto) {
    const user = await this.userModel.findOne({ email: dto.email.toLowerCase().trim() });
    if (!user) {
      // Never reveal account existence publicly
      return { message: 'If that email exists, password reset instructions have been issued.' };
    }
    const rawToken = crypto.randomBytes(24).toString('hex');
    await this.resetModel.create({
      userId: user._id,
      tokenHash: this.hashToken(rawToken),
      expiresAt: new Date(Date.now() + 30 * 60 * 1000),
    });
    return {
      message: 'If that email exists, password reset instructions have been issued.',
      ...(process.env.NODE_ENV !== 'production' ? { resetToken: rawToken } : {}),
    };
  }

  async resetPassword(dto: ResetPasswordDto) {
    const record = await this.resetModel.findOne({
      tokenHash: this.hashToken(dto.token),
      usedAt: null,
    });
    if (!record || record.expiresAt.getTime() < Date.now()) {
      throw new BadRequestException('Invalid or expired password reset token');
    }
    const user = await this.userModel.findById(record.userId).select('+passwordHash');
    if (!user) {
      throw new NotFoundException('User not found');
    }
    user.passwordHash = await bcrypt.hash(dto.newPassword, 12);
    user.tokenVersion = (user.tokenVersion ?? 0) + 1;
    await user.save();

    record.usedAt = new Date();
    await record.save();

    // Revoke all refresh tokens after password reset
    await this.refreshModel.updateMany(
      { userId: user._id, revokedAt: null },
      { $set: { revokedAt: new Date() } },
    );
    return { reset: true };
  }

  async listUsers(query: { page?: unknown; limit?: unknown; role?: string; status?: string; search?: string }) {
    const { page, limit, skip } = parsePagination(query.page, query.limit);
    const filter: Record<string, unknown> = { deletedAt: null };
    if (query.role) filter.role = query.role;
    if (query.status) filter.status = query.status;
    if (query.search) {
      const rx = new RegExp(query.search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      filter.$or = [{ name: rx }, { email: rx }, { phone: rx }];
    }

    const [items, total] = await Promise.all([
      this.userModel.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit),
      this.userModel.countDocuments(filter),
    ]);

    return {
      items: items.map((u) => this.sanitizeUser(u)),
      pagination: { page, limit, total, pages: Math.ceil(total / limit) },
    };
  }

  async updateUserStatus(userId: string, status: AccountStatus, actorId: string) {
    if (!Types.ObjectId.isValid(userId)) {
      throw new BadRequestException('Invalid user ID');
    }
    if (!Object.values(AccountStatus).includes(status)) {
      throw new BadRequestException('Invalid account status');
    }
    if (userId === actorId && status === AccountStatus.SUSPENDED) {
      throw new BadRequestException('Administrators cannot suspend their own account');
    }
    const user = await this.userModel.findByIdAndUpdate(
      userId,
      { $set: { status }, ...(status === AccountStatus.SUSPENDED ? { $inc: { tokenVersion: 1 } } : {}) },
      { new: true },
    );
    if (!user) {
      throw new NotFoundException('User not found');
    }
    if (status === AccountStatus.SUSPENDED) {
      await this.refreshModel.updateMany(
        { userId: user._id, revokedAt: null },
        { $set: { revokedAt: new Date() } },
      );
    }
    await this.eventBus.publish(DomainEvents.AUDIT_LOG, {
      actorId,
      action: 'USER_STATUS_UPDATED',
      targetType: 'User',
      targetId: String(user._id),
      details: { status },
    });
    return this.sanitizeUser(user);
  }
}
