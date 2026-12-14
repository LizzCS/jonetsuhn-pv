import { Test, TestingModule } from '@nestjs/testing';
import { ThrottlerModule } from '@nestjs/throttler';
import { ChatController } from './chat.controller.js';
import { ChatService } from './chat.service.js';
import { PrismaService } from '../prisma/prisma.service.js';

describe('ChatController', () => {
  let controller: ChatController;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      // El endpoint tiene límite por minuto: su guard necesita este módulo
      imports: [ThrottlerModule.forRoot([{ ttl: 60_000, limit: 60 }])],
      controllers: [ChatController],
      providers: [ChatService, { provide: PrismaService, useValue: {} }],
    }).compile();

    controller = module.get<ChatController>(ChatController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });
});
