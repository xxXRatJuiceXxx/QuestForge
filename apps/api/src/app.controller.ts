import { Controller, Get } from '@nestjs/common';
import { Public } from '@nestjs/authentication';

@Controller()
export class AppController {
  constructor() {}

  @Public()
  @Get('health')
  getHealth(): { status: 'ok' } {
    return { status: 'ok' };
  }
}
