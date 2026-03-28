import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { Logger, ValidationPipe } from '@nestjs/common';
import { envs } from './config';
import { MicroserviceOptions, Transport } from '@nestjs/microservices';

async function bootstrap() {

  const logger = new Logger('Main')

  console.log(envs.natsServers)

  // const app = await NestFactory.create(AppModule);  //- Asi se inicia Api Rest
  const app = await NestFactory.createMicroservice<MicroserviceOptions>( //- Asi se inicia Microservicio
    AppModule,
    {
      //* Sin Nats
      // transport: Transport.TCP,
      // options: {
      //   port: envs.port
      // }
      //* Con Nats
      transport: Transport.NATS,
      options: {
        servers: envs.natsServers
      }
    }
  );

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true, 
      forbidNonWhitelisted: true
    })
  )

  // await app.listen(envs.port); //- para iniciar api rest
  await app.listen(); //- microservicio

  logger.log(`Product Microservices running on port ${envs.port}`)

}
bootstrap();
