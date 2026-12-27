import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { PrismaService } from '../common/prisma/prisma.service';
import { getJwtSecret } from './jwt-secret';

export interface JwtPayload {
  sub: number;
  email: string;
  phone: string;
  role: string;
  iat?: number;
  pwdAt?: number;
}

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(private prisma: PrismaService) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: getJwtSecret(),
    });
  }

  async validate(payload: JwtPayload) {
    const user = await this.prisma.user.findUnique({
      where: { id: payload.sub },
      include: {
        vendorProfile: true,
        ward: {
          include: {
            municipality: true,
          },
        },
      },
    });

    if (!user) {
      throw new UnauthorizedException('User account no longer exists or token is invalid');
    }

    if (user.passwordChangedAt) {
      const tokenIssuedMs =
        typeof payload.pwdAt === 'number'
          ? payload.pwdAt
          : (payload.iat ?? 0) * 1000;
      if (tokenIssuedMs < user.passwordChangedAt.getTime()) {
        throw new UnauthorizedException('Session expired after password change. Please log in again.');
      }
    }

    return {
      id: user.id,
      email: user.email,
      phone: user.phone,
      name: user.name,
      role: user.role,
      isVerified: user.isVerified,
      wardId: user.wardId,
      municipalityId: user.ward?.municipalityId || null,
      municipalityName: user.ward?.municipality?.name || null,
      wardNumber: user.ward?.wardNumber || null,
      vendorProfileId: user.vendorProfile?.id || null,
    };
  }
}
