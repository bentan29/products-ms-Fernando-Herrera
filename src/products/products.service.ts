import { HttpStatus, Injectable, Logger, NotFoundException, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { CreateProductDto } from './dto/create-product.dto';
import { UpdateProductDto } from './dto/update-product.dto';
import { PrismaClient } from '@prisma/client';
import { PaginationDto } from 'src/common';
import { RpcException } from '@nestjs/microservices';


@Injectable()
export class ProductsService extends PrismaClient implements OnModuleInit, OnModuleDestroy {

  private readonly loger = new Logger('ProductService')

  async onModuleDestroy() {
    await this.$disconnect();
    this.loger.log('conectado perrros')
  }

  async onModuleInit() {
    await this.$connect();
    this.loger.log('Desconectado perrros')
  }


  //? ----------
  async create(createProductDto: CreateProductDto) {
    
    try {
      const newProduct = await this.product.create({
        data: createProductDto
      });
      return newProduct;

    } catch (error) {

      // Violación de constraint UNIQUE (ej: nombre duplicado)
      if (error.code === 'P2002') {
        throw new RpcException({
          message: `Product with name "${createProductDto.name}" already exists`,
          status: HttpStatus.BAD_REQUEST
        });
      }

      // Relación no encontrada (ej: foreign key inválida) //- esto sirve cuando tenemos product relacionado con otra tabla por ejemplo
      if (error.code === 'P2003') {
        throw new RpcException({
          message: `Related record not found`,
          status: HttpStatus.BAD_REQUEST
        });
      }

      // Si ya es una RpcException, la relanzamos tal cual
      if (error instanceof RpcException) {
        throw error;
      }

      // Error inesperado — lo logueamos y devolvemos genérico
      this.loger.error(error);
      throw new RpcException({
        message: 'Internal server error',
        status: HttpStatus.INTERNAL_SERVER_ERROR
      });
    }
  }

  //? ----------
  async findAll(paginationDto: PaginationDto) {

    const { page, limit } = paginationDto;

    const total = await this.product.count({where: {available: true}});
    const totalPages = Math.ceil(total / limit); // dividimos cantidad de elementos por cuantos tenemos por pagina

    return {
      data: await this.product.findMany({
        skip: (page! - 1) * limit, //- elementos que salteamos
        take: limit,   //- Cantidad de elementos que tomamos
        where: {
          available: true
        }
      }),
      meta: {
        total,
        page, //- current page
        totalPages
      }
    }
  }


  //? ----------
  async findOne(id: number) {

    const product = await this.product.findFirst({
      where: { id, available: true }
    })

    if(!product)
      throw new RpcException({//- para retornar error en microservicios
        message: `Product with id ${id} not found`,
        status: HttpStatus.BAD_REQUEST //-pasa el numero del error
        //status: HttpStatus.NOT_FOUND  // ✅ en vez de BAD_REQUEST
      }) 

      // throw new NotFoundException(`Product with id ${id} not found`)

    return product;
  }


  //? ----------
  async update(id: number, updateProductDto: UpdateProductDto) {

    const { id: __, ...data } = updateProductDto;

    await this.findOne(id);

    return this.product.update({
      where: {id},
      data: data
    })

  }


  //? ----------
  async remove(id: number) {

    await this.findOne(id)

    // return this.product.delete({
    //   where: {id}
    // })

    //* No borramos! Lo dejamos como deshabilitado
    const product = await this.product.update({
      where: {id},
      data: {
        available: false
      }
    })

    return product;

  }


  //? ---------- Validamos que los productos existan en la base de datos
  async validateProduct(ids: number[]) {
    //- un Set solo permite valores únicos, los duplicados se descartan automáticamente
    //- Array.from(...) — convierte el Set de vuelta a un array normal
    ids = Array.from(new Set(ids)) //- arrays de ids sin duplicar, puede venir el mismo producto en diferente talle solo tomamos el id del prodcuto

    const products = await this.product.findMany({
      where: {
        id: {
          in: ids //- todos los productos que esten en la lista de ids
        }
      }
    })

    //- si no encuenta algun producto de los que le pasamos
    if (products.length != ids.length) {
      throw new RpcException({
        message: 'Some products were not found',
        status: HttpStatus.BAD_REQUEST,
      })
    }

    return products;
    
  }


}
