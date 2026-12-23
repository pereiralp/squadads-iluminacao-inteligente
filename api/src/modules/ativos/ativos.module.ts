import { Controller, Get, Module, NotFoundException, Param, ParseIntPipe } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { InjectRepository, TypeOrmModule } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Poste } from './poste.entity.js';

@ApiTags('Postes')
@ApiBearerAuth()
@Controller('postes')
export class PostesController {
  constructor(@InjectRepository(Poste) private readonly postes: Repository<Poste>) {}

  @Get()
  listar() {
    return this.postes.find({ order: { id: 'ASC' } });
  }

  @Get(':id')
  async buscar(@Param('id', ParseIntPipe) id: number) {
    const poste = await this.postes.findOneBy({ id });
    if (!poste) throw new NotFoundException(`Poste ${id} não encontrado`);
    return poste;
  }
}

@Module({ imports: [TypeOrmModule.forFeature([Poste])], controllers: [PostesController] })
export class AtivosModule {}
