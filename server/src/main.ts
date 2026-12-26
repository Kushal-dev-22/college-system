import 'reflect-metadata';
import 'dotenv/config';
import helmet from 'helmet';
import { ValidationPipe, BadRequestException } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { NestExpressApplication } from '@nestjs/platform-express';
import { AppModule } from './app.module.js';
import { HttpExceptionFilter } from './common/http-exception.filter.js';

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);
  app.use(helmet());
  app.enableCors({ origin: process.env.CLIENT_ORIGIN || 'http://localhost:5173' });
  app.useBodyParser('json', { limit: '32kb' });
  app.useGlobalPipes(new ValidationPipe({
    transform: true,
    whitelist: true,
    forbidNonWhitelisted: true,
    exceptionFactory: (errors) => new BadRequestException({
      error: errors.flatMap((item) => Object.values(item.constraints || {})).join(' ')
    })
  }));
  app.useGlobalFilters(new HttpExceptionFilter());
  const port = Number(process.env.PORT || 4000);
  await app.listen(port);
  console.log(`College System API listening on http://localhost:${port}`);
}

void bootstrap();
