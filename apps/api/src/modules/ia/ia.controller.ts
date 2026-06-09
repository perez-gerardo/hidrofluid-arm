import { Body, Controller, Post, UseGuards } from '@nestjs/common';
import { Rol } from '@prisma/client';
import { JwtAuthGuard } from '@/common/guards/jwt-auth.guard';
import { RolesGuard } from '@/common/guards/roles.guard';
import { Roles } from '@/common/decorators/roles.decorator';
import { GeneratePostDto } from './dto/generate-post.dto';
import { IaService } from './ia.service';

@Controller('ia')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Rol.ADMIN, Rol.GERENTE)
export class IaController {
  constructor(private readonly iaService: IaService) {}

  @Post('generate-post')
  generarPost(@Body() dto: GeneratePostDto) {
    return this.iaService.generarPost(dto);
  }
}
