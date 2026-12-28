import { describe, it, expect, vi } from 'vitest';
import { Test } from '@nestjs/testing';
import { ResourceConflictError } from '@api/common/errors/resource-conflict.error.js';
import { PasswordHasher, TokenService } from '@nestjs/authentication';
import { Prisma } from '@api/generated/prisma/client.js';
import { AuthorizationService } from '@api/authorization/authorization.service.js';
import { UsersService } from '@api/users/users.service.js';

describe('AuthorizationService error handling', () => {
  const input = { displayName: 'Игрок', email: 'player@example.test', password: 'QuestForgePassword123' };

  async function serviceRejectingWith(error: unknown) {
    const createRegisteredUser = vi.fn().mockRejectedValue(error);
    const module = await Test.createTestingModule({
      providers: [
        AuthorizationService,
        { provide: TokenService, useValue: { issue: vi.fn(), refresh: vi.fn(), revoke: vi.fn() } },
        { provide: UsersService, useValue: { createRegisteredUser } },
        { provide: PasswordHasher, useValue: { hash: vi.fn().mockResolvedValue('server-generated-hash') } },
      ],
    }).compile();
    return { module, service: module.get(AuthorizationService), createRegisteredUser };
  }

  it('reports a duplicate email as a resource conflict', async () => {
    const error = new Prisma.PrismaClientKnownRequestError('Duplicate email', {
      code: 'P2002',
      clientVersion: Prisma.prismaVersion.client,
      meta: { modelName: 'User', driverAdapterError: { cause: { constraint: { index: 'users_email_key' } } } },
    });
    const { module, service } = await serviceRejectingWith(error);
    try {
      await expect(service.signUp(input)).rejects.toBeInstanceOf(ResourceConflictError);
    } finally {
      await module.close();
    }
  });

  it.each([
    {
      name: 'primary key conflict',
      error: new Prisma.PrismaClientKnownRequestError('Duplicate id', {
        code: 'P2002',
        clientVersion: Prisma.prismaVersion.client,
        meta: { modelName: 'User', driverAdapterError: { cause: { constraint: { index: 'users_pkey' } } } },
      }),
    },
    {
      name: 'database connection error',
      error: new Prisma.PrismaClientKnownRequestError('Connection failed', {
        code: 'P1001',
        clientVersion: Prisma.prismaVersion.client,
      }),
    },
    {
      name: 'unique conflict without metadata',
      error: new Prisma.PrismaClientKnownRequestError('Unknown constraint', { code: 'P2002', clientVersion: Prisma.prismaVersion.client }),
    },
    {
      name: 'unique conflict with malformed metadata',
      error: new Prisma.PrismaClientKnownRequestError('Unknown constraint', {
        code: 'P2002',
        clientVersion: Prisma.prismaVersion.client,
        meta: { driverAdapterError: { cause: null } },
      }),
    },
    { name: 'unexpected error', error: new Error('Unexpected storage failure') },
  ])('propagates $name without reporting a duplicate email', async ({ error }) => {
    const { module, service } = await serviceRejectingWith(error);
    try {
      await expect(service.signUp(input)).rejects.toBe(error);
    } finally {
      await module.close();
    }
  });
});
