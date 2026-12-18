import { BadRequestException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository, SelectQueryBuilder } from 'typeorm';
import { Workbook } from 'exceljs';
import { CreateTarifaDto } from './dto/create-tarifa.dto';
import { CreateTarifasBulkDto } from './dto/create-tarifas-bulk.dto';
import { UpdateTarifaDto } from './dto/update-tarifa.dto';
import { TarifaResponseDto } from './dto/tarifa-response.dto';
import { TarifasFilterDto } from './dto/tarifas-filter.dto';
import { TarifasExportDto } from './dto/tarifas-export.dto';
import { PaymentMethod } from './enums/payment-method.enum';
import { Tarifa } from './entities/tarifa.entity';
import { MediaTarifa } from './entities/media-tarifa.entity';
import { mapTarifaToResponseDto, mapTarifasToResponseDtos } from './mappers/tarifa.mappers';
import { PaginationResponseDto } from '../common/dto/pagination.dto';
import { paginate } from '../common/helpers/pagination.helper';
import { Driver } from '../drivers/entities/driver.entity';
import { Vehicle } from '../vehicles/entities/vehicle.entity';

const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
    [PaymentMethod.CASH]: 'Efectivo',
    [PaymentMethod.CREDIT_CARD]: 'Tarjeta de crédito',
    [PaymentMethod.DEBIT_CARD]: 'Tarjeta débito',
    [PaymentMethod.NEQUI]: 'Nequi',
    [PaymentMethod.DAVIPLATA]: 'Daviplata',
};

const parseDateOnly = (value: string | null): Date | null => {
    if (!value) return null;
    const [year, month, day] = value.slice(0, 10).split('-').map(Number);
    if (!year || !month || !day) return null;
    return new Date(Date.UTC(year, month - 1, day));
};

const EXPORT_TIME_ZONE = 'America/Bogota';

const toWallClock = (value: Date): Date => {
    const parts = new Intl.DateTimeFormat('en-US', {
        timeZone: EXPORT_TIME_ZONE,
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hourCycle: 'h23',
    }).formatToParts(value);
    const get = (type: Intl.DateTimeFormatPartTypes) =>
        Number(parts.find((part) => part.type === type)?.value ?? 0);
    return new Date(
        Date.UTC(
            get('year'),
            get('month') - 1,
            get('day'),
            get('hour'),
            get('minute'),
            get('second'),
        ),
    );
};

export interface TarifasExportFile {
    buffer: Buffer;
    filename: string;
}

@Injectable()
export class TarifasService {
    private readonly logger = new Logger(TarifasService.name);

    constructor(
        @InjectRepository(Tarifa)
        private readonly tarifasRepository: Repository<Tarifa>,
        @InjectRepository(MediaTarifa)
        private readonly mediaRepository: Repository<MediaTarifa>,
        @InjectRepository(Driver)
        private readonly driversRepository: Repository<Driver>,
        @InjectRepository(Vehicle)
        private readonly vehiclesRepository: Repository<Vehicle>,
    ) {}

    private async resolveDriverId(vehicleId?: number): Promise<number | null> {
        if (!vehicleId) return null;
        const vehicle = await this.vehiclesRepository.findOne({ where: { id: vehicleId } });
        return vehicle?.driverId ?? null;
    }

    private async buildEnrichmentMap(
        tarifas: Tarifa[],
    ): Promise<Map<number, { driverName: string | null; vehiclePlate: string | null }>> {
        const driverIds = [
            ...new Set(tarifas.map((t) => t.driverId).filter((id): id is number => id != null)),
        ];
        const vehicleIds = [
            ...new Set(tarifas.map((t) => t.vehicleId).filter((id): id is number => id != null)),
        ];

        const drivers: Driver[] =
            driverIds.length > 0
                ? await this.driversRepository.find({ where: { id: In(driverIds) } })
                : [];
        const vehicles: Vehicle[] =
            vehicleIds.length > 0
                ? await this.vehiclesRepository.find({ where: { id: In(vehicleIds) } })
                : [];

        const driverMap = new Map<number, Driver>(
            drivers.map((d) => [d.id, d] as [number, Driver]),
        );
        const vehicleMap = new Map<number, Vehicle>(
            vehicles.map((v) => [v.id, v] as [number, Vehicle]),
        );

        const enrichmentMap = new Map<
            number,
            { driverName: string | null; vehiclePlate: string | null }
        >();
        for (const t of tarifas) {
            enrichmentMap.set(t.id, {
                driverName: t.driverId ? (driverMap.get(t.driverId)?.name ?? null) : null,
                vehiclePlate: t.vehicleId ? (vehicleMap.get(t.vehicleId)?.plate ?? null) : null,
            });
        }
        return enrichmentMap;
    }

    private async enrichOne(tarifa: Tarifa): Promise<TarifaResponseDto> {
        const enrichmentMap = await this.buildEnrichmentMap([tarifa]);
        return mapTarifaToResponseDto(tarifa, enrichmentMap.get(tarifa.id));
    }

    async create(dto: CreateTarifaDto, userId: number): Promise<TarifaResponseDto> {
        try {
            const driverId = await this.resolveDriverId(dto.vehicleId);
            const tarifa = this.tarifasRepository.create({
                amount: dto.amount,
                description: dto.description,
                paymentMethod: dto.paymentMethod,
                tarifaDate: dto.tarifaDate ?? undefined,
                driverId,
                vehicleId: dto.vehicleId,
                createdBy: userId,
            });

            const saved = await this.tarifasRepository.save(tarifa);
            saved.media = [];

            return this.enrichOne(saved);
        } catch (error) {
            const err = error as Error;
            this.logger.error(`Error creating tarifa: ${err.message}`, err.stack);
            throw new BadRequestException('Error creating tarifa');
        }
    }

    private buildFilteredQuery(filter: TarifasExportDto): SelectQueryBuilder<Tarifa> {
        const { tarifaDateFrom, tarifaDateTo, search, vehicleId, paymentMethod } = filter;

        const query = this.tarifasRepository
            .createQueryBuilder('tarifa')
            .orderBy('tarifa.tarifaDate', 'DESC', 'NULLS LAST')
            .addOrderBy('tarifa.createdAt', 'DESC')
            .addOrderBy('tarifa.id', 'DESC');

        if (vehicleId) {
            query.andWhere('tarifa.vehicleId = :vehicleId', { vehicleId });
        }

        if (paymentMethod) {
            query.andWhere('tarifa.paymentMethod = :paymentMethod', { paymentMethod });
        }

        if (tarifaDateFrom) {
            query.andWhere('tarifa.tarifaDate >= :tarifaDateFrom', { tarifaDateFrom });
        }

        if (tarifaDateTo) {
            query.andWhere('tarifa.tarifaDate <= :tarifaDateTo', { tarifaDateTo });
        }

        if (search) {
            query.andWhere('LOWER(tarifa.description) LIKE LOWER(:search)', {
                search: `%${search}%`,
            });
        }

        return query;
    }

    async createBulk(dto: CreateTarifasBulkDto, userId: number): Promise<TarifaResponseDto[]> {
        try {
            const driverId = await this.resolveDriverId(dto.vehicleId);
            const dates = [...dto.tarifaDates].sort();

            const saved = await this.tarifasRepository.manager.transaction((manager) =>
                manager.save(
                    dates.map((tarifaDate) =>
                        manager.create(Tarifa, {
                            amount: dto.amount,
                            description: dto.description,
                            paymentMethod: dto.paymentMethod,
                            tarifaDate,
                            driverId,
                            vehicleId: dto.vehicleId,
                            createdBy: userId,
                        }),
                    ),
                ),
            );

            const enrichmentMap = await this.buildEnrichmentMap(saved);
            return mapTarifasToResponseDtos(
                saved.map((tarifa) => Object.assign(tarifa, { media: [] })),
                enrichmentMap,
            );
        } catch (error) {
            const err = error as Error;
            this.logger.error(`Error creating tarifas in bulk: ${err.message}`, err.stack);
            throw new BadRequestException('Error creating tarifas');
        }
    }

    async findAll(filterDto: TarifasFilterDto): Promise<PaginationResponseDto<TarifaResponseDto>> {
        try {
            const { page, limit } = filterDto;
            const skip = (page - 1) * limit;

            const [tarifas, totalItems] = await this.buildFilteredQuery(filterDto)
                .leftJoinAndSelect('tarifa.media', 'media')
                .skip(skip)
                .take(limit)
                .getManyAndCount();

            if (tarifas.length === 0) {
                return new PaginationResponseDto<TarifaResponseDto>({
                    items: [],
                    totalItems: 0,
                    currentPage: 1,
                    totalPages: 0,
                    previousPage: null,
                    nextPage: null,
                });
            }

            const enrichmentMap = await this.buildEnrichmentMap(tarifas);

            return paginate(
                { items: mapTarifasToResponseDtos(tarifas, enrichmentMap), totalItems },
                page,
                limit,
            );
        } catch (error) {
            const err = error as Error;
            this.logger.error(`Error retrieving tarifas: ${err.message}`, err.stack);
            throw new BadRequestException('Error retrieving tarifas');
        }
    }

    async exportToExcel(filter: TarifasExportDto): Promise<TarifasExportFile> {
        try {
            const tarifas = await this.buildFilteredQuery(filter).getMany();
            const enrichmentMap = await this.buildEnrichmentMap(tarifas);

            const workbook = new Workbook();
            workbook.creator = 'Taxis Administrator';
            workbook.created = new Date();

            const sheet = workbook.addWorksheet('Tarifas', {
                views: [{ state: 'frozen', ySplit: 1 }],
            });

            sheet.columns = [
                { header: 'Fecha', key: 'tarifaDate', width: 14, style: { numFmt: 'dd/mm/yyyy' } },
                { header: 'Placa', key: 'vehiclePlate', width: 12 },
                { header: 'Conductor', key: 'driverName', width: 28 },
                { header: 'Monto', key: 'amount', width: 16, style: { numFmt: '"$"#,##0' } },
                { header: 'Método de pago', key: 'paymentMethod', width: 18 },
                { header: 'Descripción', key: 'description', width: 40 },
                {
                    header: 'Registrada',
                    key: 'createdAt',
                    width: 20,
                    style: { numFmt: 'dd/mm/yyyy hh:mm' },
                },
            ];

            const header = sheet.getRow(1);
            header.font = { bold: true, color: { argb: 'FFFFFFFF' } };
            header.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF59E0B' } };
            header.alignment = { vertical: 'middle' };

            for (const tarifa of tarifas) {
                const enrichment = enrichmentMap.get(tarifa.id);
                sheet.addRow({
                    tarifaDate: parseDateOnly(tarifa.tarifaDate),
                    vehiclePlate: enrichment?.vehiclePlate ?? '',
                    driverName: enrichment?.driverName ?? '',
                    amount: Number(tarifa.amount),
                    paymentMethod: tarifa.paymentMethod
                        ? PAYMENT_METHOD_LABELS[tarifa.paymentMethod]
                        : '',
                    description: tarifa.description ?? '',
                    createdAt: toWallClock(tarifa.createdAt),
                });
            }

            if (tarifas.length > 0) {
                sheet.autoFilter = { from: 'A1', to: `G${tarifas.length + 1}` };
                const totalRow = sheet.addRow({
                    driverName: 'Total',
                    amount: { formula: `SUM(D2:D${tarifas.length + 1})` },
                });
                totalRow.font = { bold: true };
            }

            const buffer = Buffer.from(await workbook.xlsx.writeBuffer());
            const range = [filter.tarifaDateFrom, filter.tarifaDateTo].filter(Boolean).join('_a_');
            const filename = `tarifas${range ? `_${range}` : ''}.xlsx`;

            return { buffer, filename };
        } catch (error) {
            const err = error as Error;
            this.logger.error(`Error exporting tarifas: ${err.message}`, err.stack);
            throw new BadRequestException('Error exporting tarifas');
        }
    }

    async findOne(id: number): Promise<TarifaResponseDto> {
        try {
            const tarifa = await this.tarifasRepository.findOne({
                where: { id },
                relations: ['media'],
            });

            if (!tarifa) {
                throw new NotFoundException(`Tarifa with ID ${id} not found`);
            }

            return this.enrichOne(tarifa);
        } catch (error) {
            const err = error as Error;
            this.logger.error(`Error finding tarifa: ${err.message}`, err.stack);
            if (error instanceof NotFoundException) throw error;
            throw new BadRequestException('Error finding tarifa');
        }
    }

    async update(id: number, dto: UpdateTarifaDto, userId: number): Promise<TarifaResponseDto> {
        try {
            const tarifa = await this.tarifasRepository.findOne({
                where: { id },
                relations: ['media'],
            });

            if (!tarifa) {
                throw new NotFoundException(`Tarifa with ID ${id} not found`);
            }

            if (dto.amount !== undefined) tarifa.amount = dto.amount;
            if (dto.description !== undefined) tarifa.description = dto.description;
            if (dto.paymentMethod !== undefined) tarifa.paymentMethod = dto.paymentMethod;
            if (dto.tarifaDate !== undefined) tarifa.tarifaDate = dto.tarifaDate;
            if (dto.vehicleId !== undefined) {
                tarifa.vehicleId = dto.vehicleId;
                tarifa.driverId = await this.resolveDriverId(dto.vehicleId);
            }
            tarifa.updatedBy = userId;

            const saved = await this.tarifasRepository.save(tarifa);

            return this.enrichOne(saved);
        } catch (error) {
            const err = error as Error;
            this.logger.error(`Error updating tarifa: ${err.message}`, err.stack);
            if (error instanceof NotFoundException) throw error;
            throw new BadRequestException('Error updating tarifa');
        }
    }

    async remove(id: number, userId: number): Promise<{ message: string }> {
        try {
            const tarifa = await this.findOne(id);

            if (!tarifa) {
                throw new NotFoundException(`Tarifa with ID ${id} not found`);
            }

            await this.tarifasRepository.update(id, { deletedBy: userId });
            await this.tarifasRepository.softDelete(id);

            return { message: `Tarifa with ID ${id} has been removed successfully` };
        } catch (error) {
            const err = error as Error;
            this.logger.error(`Error removing tarifa: ${err.message}`, err.stack);
            if (error instanceof NotFoundException) throw error;
            throw new BadRequestException('Error removing tarifa');
        }
    }
}
