import { IsOptional, IsString, MaxLength } from 'class-validator';
import { Transform } from 'class-transformer';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { PaginationDTO } from '../../common/dto/pagination.dto';

export class VehiclesFilterDto extends PaginationDTO {
    @ApiPropertyOptional({ example: 'ABC', description: 'Búsqueda por placa del vehículo' })
    @IsOptional()
    @IsString()
    @MaxLength(20)
    @Transform(({ value }: { value: unknown }) =>
        typeof value === 'string' ? value.trim() : value,
    )
    search?: string;
}
