import { IsOptional, IsString, MaxLength } from 'class-validator';
import { Transform } from 'class-transformer';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { PaginationDTO } from '../../common/dto/pagination.dto';

export class DriversFilterDto extends PaginationDTO {
    @ApiPropertyOptional({ example: 'juan', description: 'Búsqueda por nombre del conductor' })
    @IsOptional()
    @IsString()
    @MaxLength(100)
    @Transform(({ value }: { value: unknown }) =>
        typeof value === 'string' ? value.trim() : value,
    )
    search?: string;
}
