// src/chat/chat.module.ts
import { Module } from '@nestjs/common';

import { ChatController } from './chat.controller.js';
import { ChatService } from './chat.service.js';

// Si tu PrismaService no es global, importa aquí el PrismaModule:
// imports: [PrismaModule],
@Module({
  controllers: [ChatController],
  providers: [ChatService],
})
export class ChatModule {}

// Después, agrega ChatModule a los `imports` de AppModule.
