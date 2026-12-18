import { Can } from '../authorization/can.decorator';
import {
    Body,
    Controller,
    Delete,
    Get,
    HttpCode,
    HttpStatus,
    Param,
    Patch,
    Post,
    Query,
    StreamableFile,
} from '@nestjs/common';
import { ApiOperation, ApiProduces, ApiResponse, ApiTags } from '@nestjs/swagger';
import { TarifasService } from './tarifas.service';
import { CreateTarifaDto } from './dto/create-tarifa.dto';
import { CreateTarifasBulkDto } from './dto/create-tarifas-bulk.dto';
import { UpdateTarifaDto } from './dto/update-tarifa.dto';
import { TarifaResponseDto } from './dto/tarifa-response.dto';
import { TarifasFilterDto } from './dto/tarifas-filter.dto';
import { TarifasExportDto } from './dto/tarifas-export.dto';
import { ApiResponseInterface } from '../common/interfaces/api-response.interface';
import { PaginationResponseDto } from '../common/dto/pagination.dto';
import { ActiveUser } from '../common/decorators/activeUser.decorator';
import type { JwtPayload } from '../auth/interfaces/jwt-payload.interface';

@ApiTags('tarifas')
@Controller('tarifas')
export class TarifasController {
    constructor(private readonly tarifasService: TarifasService) {}

    @Post('create')
    @Can('tarifas.create')
    @HttpCode(HttpStatus.CREATED)
    @ApiOperation({ summary: 'Create a new tarifa' })
    @ApiResponse({ status: 201, type: TarifaResponseDto })
    async create(
        @Body() createTarifaDto: CreateTarifaDto,
        @ActiveUser() user: JwtPayload,
    ): Promise<ApiResponseInterface<TarifaResponseDto>> {
        const tarifa = await this.tarifasService.create(createTarifaDto, user.sub);
        return {
            message: 'Tarifa created successfully',
            data: tarifa,
        };
    }

    @Post('create-bulk')
    @Can('tarifas.create')
    @HttpCode(HttpStatus.CREATED)
    @ApiOperation({ summary: 'Create the same tarifa for several dates in one transaction' })
    @ApiResponse({ status: 201, type: [TarifaResponseDto] })
    async createBulk(
        @Body() dto: CreateTarifasBulkDto,
        @ActiveUser() user: JwtPayload,
    ): Promise<ApiResponseInterface<TarifaResponseDto[]>> {
        const tarifas = await this.tarifasService.createBulk(dto, user.sub);
        return {
            message: `${tarifas.length} tarifas created successfully`,
            data: tarifas,
        };
    }

    @Get('get-all')
    @Can('tarifas.read')
    @HttpCode(HttpStatus.OK)
    @ApiOperation({ summary: 'Get all tarifas with pagination and filters' })
    @ApiResponse({ status: 200, type: [TarifaResponseDto] })
    async findAll(
        @Query() filterDto: TarifasFilterDto,
    ): Promise<ApiResponseInterface<PaginationResponseDto<TarifaResponseDto>>> {
        const tarifas = await this.tarifasService.findAll(filterDto);
        return {
            message: 'Tarifas retrieved successfully',
            data: tarifas,
        };
    }

    @Get('export')
    @Can('tarifas.read')
    @HttpCode(HttpStatus.OK)
    @ApiOperation({ summary: 'Export tarifas to Excel using the same filters as the list' })
    @ApiProduces('application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')
    @ApiResponse({ status: 200, description: 'Excel file' })
    async export(@Query() filter: TarifasExportDto): Promise<StreamableFile> {
        const { buffer, filename } = await this.tarifasService.exportToExcel(filter);
        return new StreamableFile(buffer, {
            type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
            disposition: `attachment; filename="${filename}"`,
            length: buffer.length,
        });
    }

    @Get('get/:id')
    @Can('tarifas.read')
    @HttpCode(HttpStatus.OK)
    @ApiOperation({ summary: 'Get a tarifa by ID' })
    @ApiResponse({ status: 200, type: TarifaResponseDto })
    async findOne(@Param('id') id: string): Promise<ApiResponseInterface<TarifaResponseDto>> {
        const tarifa = await this.tarifasService.findOne(+id);
        return {
            message: 'Tarifa retrieved successfully',
            data: tarifa,
        };
    }

    @Patch('update/:id')
    @Can('tarifas.update')
    @HttpCode(HttpStatus.OK)
    @ApiOperation({ summary: 'Update a tarifa by ID' })
    @ApiResponse({ status: 200, type: TarifaResponseDto })
    async update(
        @Param('id') id: string,
        @Body() updateTarifaDto: UpdateTarifaDto,
        @ActiveUser() user: JwtPayload,
    ): Promise<ApiResponseInterface<TarifaResponseDto>> {
        const tarifa = await this.tarifasService.update(+id, updateTarifaDto, user.sub);
        return {
            message: 'Tarifa updated successfully',
            data: tarifa,
        };
    }

    @Delete('remove/:id')
    @Can('tarifas.delete')
    @HttpCode(HttpStatus.OK)
    @ApiOperation({ summary: 'Remove a tarifa by ID' })
    async remove(
        @Param('id') id: string,
        @ActiveUser() user: JwtPayload,
    ): Promise<ApiResponseInterface> {
        const result = await this.tarifasService.remove(+id, user.sub);
        return {
            message: 'Tarifa removed successfully',
            data: result,
        };
    }
}
