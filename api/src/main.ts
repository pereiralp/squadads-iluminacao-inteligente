import 'reflect-metadata';
import { ValidationPipe } from '@nestjs/common';
import { HttpAdapterHost, NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { DataSource } from 'typeorm';
import { AppModule } from './app.module.js';
import { popularBanco } from './banco/seed.js';
import { ErrosFilter } from './comum/erros.filter.js';

const app = await NestFactory.create(AppModule);
app.setGlobalPrefix('api');
app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }));
app.useGlobalFilters(new ErrosFilter(app.get(HttpAdapterHost).httpAdapter));
app.enableShutdownHooks();

const documentacao = new DocumentBuilder().setTitle('Firefly API').setVersion('0.1').addBearerAuth().build();
SwaggerModule.setup('api/docs', app, () => SwaggerModule.createDocument(app, documentacao));

await popularBanco(app.get(DataSource));
await app.listen(Number(process.env.PORT ?? 3000));
