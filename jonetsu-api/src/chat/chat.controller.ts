// src/chat/chat.controller.ts
import { Body, Controller, Post } from '@nestjs/common';

import { ChatService } from './chat.service.js';
import { ChatDto } from './dto/chat.dto.js';

// Endpoint público (el chat lo usan también visitantes sin sesión).
// Si tienes un guard global de auth, márcalo como público aquí.
@Controller('chat')
export class ChatController {
  constructor(private readonly chat: ChatService) {}

  @Post()
  responder(@Body() dto: ChatDto) {
    return this.chat.responder(dto.mensajes);
  }
}
