import { OmitType } from '@nestjs/swagger';
import { TarifasFilterDto } from './tarifas-filter.dto';

export class TarifasExportDto extends OmitType(TarifasFilterDto, ['page', 'limit'] as const) {}
