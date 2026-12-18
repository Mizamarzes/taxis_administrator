import { ApiProperty, OmitType } from '@nestjs/swagger';
import { ArrayMaxSize, ArrayMinSize, ArrayUnique, IsArray, IsDateString } from 'class-validator';
import { CreateTarifaDto } from './create-tarifa.dto';

export const MAX_BULK_TARIFAS = 62;

export class CreateTarifasBulkDto extends OmitType(CreateTarifaDto, ['tarifaDate'] as const) {
    @ApiProperty({
        example: ['2026-12-15', '2026-12-16', '2026-12-17'],
        description: `Fechas de las tarifas a crear (máximo ${MAX_BULK_TARIFAS})`,
        type: [String],
    })
    @IsArray()
    @ArrayMinSize(1)
    @ArrayMaxSize(MAX_BULK_TARIFAS)
    @ArrayUnique()
    @IsDateString({}, { each: true })
    tarifaDates!: string[];
}
