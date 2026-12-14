// src/chat/chat.controller.ts
import { Body, Controller, Post } from '@nestjs/common';

import { LimitePorMinuto } from '../common/limite.decorator.js';
import { LIMITE_POR_MINUTO } from '../common/reglas-negocio.js';
import { ChatService } from './chat.service.js';
import { ChatDto } from './dto/chat.dto.js';

// Endpoint público (el chat lo usan también visitantes sin sesión).
// Con límite por minuto: cada mensaje consulta al modelo, que es lento
// y caro, y sin tope cualquiera podría saturarlo.
@Controller('chat')
export class ChatController {
  constructor(private readonly chat: ChatService) {}

  @Post()
  @LimitePorMinuto(LIMITE_POR_MINUTO.chat)
  responder(@Body() dto: ChatDto) {
    return this.chat.responder(dto.mensajes);
  }
}
