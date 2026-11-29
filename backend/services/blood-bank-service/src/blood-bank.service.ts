import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import {
  AuthUser,
  DataSourceLabel,
  DomainEvents,
  EventBusService,
  Role,
  VerificationStatus,
  haversineDistanceKm,
  parsePagination,
} from '@sahaye/common';
import {
  CreateBloodBankDto,
  CreateBloodRequestDto,
  UpdateInventoryDto,
  VerifyBloodBankDto,
} from './dto/blood-bank.dto';
import { BloodBank, BloodInventory, BloodRequest } from './schemas/blood-bank.schema';

const STALE_INVENTORY_MS = 24 * 60 * 60 * 1000;

@Injectable()
export class BloodBankService {
  constructor(
    @InjectModel(BloodBank.name) private readonly bloodBankModel: Model<BloodBank>,
    @InjectModel(BloodInventory.name) private readonly inventoryModel: Model<BloodInventory>,
    @InjectModel(BloodRequest.name) private readonly requestModel: Model<BloodRequest>,
    private readonly eventBus: EventBusService,
  ) {}

  private computeStatus(units: number, threshold: number): string {
    if (units <= 0) return 'OUT_OF_STOCK';
    if (units <= threshold) return 'LOW';
    return 'AVAILABLE';
  }

  private enrichInventory(inv: BloodInventory) {
    const obj = inv.toObject();
    const ageMs = Date.now() - new Date(obj.lastStockUpdatedAt).getTime();
    const isStale = ageMs > STALE_INVENTORY_MS;
    return {
      ...obj,
      isStale,
      availabilityNotice: isStale
        ? 'Stock update is older than 24h — confirm by phone before travel'
        : 'Recently reported',
    };
  }

  async create(user: AuthUser, dto: CreateBloodBankDto) {
    const bank = await this.bloodBankModel.create({
      ownerUserId: new Types.ObjectId(user.sub),
      hospitalId:
        dto.hospitalId && Types.ObjectId.isValid(dto.hospitalId)
          ? new Types.ObjectId(dto.hospitalId)
          : undefined,
      name: dto.name.trim(),
      address: dto.address.trim(),
      city: dto.city || 'Greater Noida',
      district: dto.district || 'Gautam Buddha Nagar',
      location: { type: 'Point', coordinates: [dto.lng, dto.lat] },
      phone: dto.phone,
      operatingHours: dto.operatingHours || '24/7',
      verificationStatus:
        user.role === Role.ADMIN ? VerificationStatus.VERIFIED : VerificationStatus.PENDING,
      dataSource:
        user.role === Role.ADMIN ? DataSourceLabel.VERIFIED : DataSourceLabel.HOSPITAL_REPORTED,
    });
    return bank;
  }

  async findAll(query: { page?: string; limit?: string; verifiedOnly?: string; verificationStatus?: string }) {
    const { page, limit, skip } = parsePagination(query.page, query.limit);
    const filter: Record<string, unknown> = { deletedAt: null };
    if (query.verifiedOnly === 'true') filter.verificationStatus = VerificationStatus.VERIFIED;
    if (Object.values(VerificationStatus).includes(query.verificationStatus as VerificationStatus)) {
      filter.verificationStatus = query.verificationStatus;
    }

    const [banks, total] = await Promise.all([
      this.bloodBankModel.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit),
      this.bloodBankModel.countDocuments(filter),
    ]);

    const bankIds = banks.map((b) => b._id);
    const inventories = await this.inventoryModel.find({ bloodBankId: { $in: bankIds } });

    const items = banks.map((b) => {
      const bankInv = inventories
        .filter((i) => String(i.bloodBankId) === String(b._id))
        .map((i) => this.enrichInventory(i));
      return {
        ...b.toObject(),
        isDemo: b.dataSource === DataSourceLabel.DEMO,
        inventory: bankInv,
      };
    });

    return {
      items,
      pagination: { page, limit, total, pages: Math.ceil(total / limit) },
    };
  }

  async search(query: {
    bloodGroup?: string;
    componentType?: string;
    lat?: string;
    lng?: string;
    radiusKm?: string;
    verifiedOnly?: string;
  }) {
    const invFilter: Record<string, unknown> = { unitsAvailable: { $gt: 0 } };
    if (query.bloodGroup) invFilter.bloodGroup = query.bloodGroup;
    if (query.componentType) invFilter.componentType = query.componentType;

    const inventories = await this.inventoryModel.find(invFilter);
    const bankIds = [...new Set(inventories.map((i) => i.bloodBankId))];

    const bankFilter: Record<string, unknown> = { _id: { $in: bankIds }, deletedAt: null };
    if (query.verifiedOnly === 'true') bankFilter.verificationStatus = VerificationStatus.VERIFIED;

    const banks = await this.bloodBankModel.find(bankFilter);
    const lat = query.lat ? Number(query.lat) : undefined;
    const lng = query.lng ? Number(query.lng) : undefined;
    const radiusKm = query.radiusKm ? Number(query.radiusKm) : 50;

    const results = banks
      .map((b) => {
        const [bLng, bLat] = b.location?.coordinates || [0, 0];
        const distanceKm =
          lat !== undefined && lng !== undefined
            ? haversineDistanceKm({ lat, lng }, { lat: bLat, lng: bLng })
            : undefined;
        const matchingInventory = inventories
          .filter((i) => String(i.bloodBankId) === String(b._id))
          .map((i) => this.enrichInventory(i));

        return {
          ...b.toObject(),
          isDemo: b.dataSource === DataSourceLabel.DEMO,
          distanceKm,
          inventory: matchingInventory,
        };
      })
      .filter((r) => r.distanceKm === undefined || r.distanceKm <= radiusKm)
      .sort((a, b) => (a.distanceKm ?? 999) - (b.distanceKm ?? 999));

    return { items: results, total: results.length };
  }

  async updateInventory(bankId: string, user: AuthUser, dto: UpdateInventoryDto) {
    if (!Types.ObjectId.isValid(bankId)) throw new BadRequestException('Invalid blood bank ID');
    const bank = await this.bloodBankModel.findOne({ _id: bankId, deletedAt: null });
    if (!bank) throw new NotFoundException('Blood bank not found');

    if (user.role !== Role.ADMIN && String(bank.ownerUserId) !== user.sub) {
      throw new ForbiddenException('Not authorized to update this blood bank inventory');
    }

    const updated: unknown[] = [];
    for (const item of dto.items) {
      const componentType = item.componentType || 'WHOLE_BLOOD';
      const threshold = item.lowStockThreshold ?? 3;
      const status = this.computeStatus(item.unitsAvailable, threshold);

      const record = await this.inventoryModel.findOneAndUpdate(
        { bloodBankId: bank._id, bloodGroup: item.bloodGroup, componentType },
        {
          $set: {
            unitsAvailable: item.unitsAvailable,
            lowStockThreshold: threshold,
            lastStockUpdatedAt: new Date(),
            status,
          },
        },
        { upsert: true, new: true },
      );

      updated.push(this.enrichInventory(record));

      await this.eventBus.publish(DomainEvents.BLOODBANK_STOCK_UPDATED, {
        bloodBankId: String(bank._id),
        bloodBankName: bank.name,
        ownerUserId: String(bank.ownerUserId),
        bloodGroup: item.bloodGroup,
        componentType,
        unitsAvailable: item.unitsAvailable,
        status,
      });

      if (item.unitsAvailable <= threshold) {
        await this.eventBus.publish(DomainEvents.BLOODBANK_LOW_STOCK, {
          bloodBankId: String(bank._id),
          bloodBankName: bank.name,
          ownerUserId: String(bank.ownerUserId),
          bloodGroup: item.bloodGroup,
          componentType,
          unitsAvailable: item.unitsAvailable,
        });
      }
    }

    return { bloodBankId: bankId, updated };
  }

  async verify(bankId: string, admin: AuthUser, dto: VerifyBloodBankDto) {
    if (!Types.ObjectId.isValid(bankId)) throw new BadRequestException('Invalid blood bank ID');
    const bank = await this.bloodBankModel.findOne({ _id: bankId, deletedAt: null });
    if (!bank) throw new NotFoundException('Blood bank not found');
    bank.verificationStatus = dto.verificationStatus;
    if (dto.verificationStatus === VerificationStatus.VERIFIED && bank.dataSource !== DataSourceLabel.DEMO) {
      bank.dataSource = DataSourceLabel.VERIFIED;
    }
    await bank.save();

    await this.eventBus.publish(DomainEvents.AUDIT_LOG, {
      actorId: admin.sub,
      action: 'BLOOD_BANK_VERIFIED',
      targetType: 'BloodBank',
      targetId: String(bank._id),
      details: { verificationStatus: dto.verificationStatus },
    });
    return bank;
  }

  async createRequest(bankId: string, user: AuthUser, dto: CreateBloodRequestDto) {
    if (!Types.ObjectId.isValid(bankId)) throw new BadRequestException('Invalid blood bank ID');
    const bank = await this.bloodBankModel.findOne({ _id: bankId, deletedAt: null });
    if (!bank) throw new NotFoundException('Blood bank not found');

    const reqDoc = await this.requestModel.create({
      requesterUserId: new Types.ObjectId(user.sub),
      requesterName: user.name || 'SAHAYE User',
      bloodBankId: bank._id,
      bloodBankName: bank.name,
      bloodGroup: dto.bloodGroup,
      componentType: dto.componentType || 'WHOLE_BLOOD',
      unitsRequested: dto.unitsRequested,
      urgency: dto.urgency || 'URGENT',
      notes: dto.notes,
      status: 'PENDING',
    });

    await this.eventBus.publish(DomainEvents.AUDIT_LOG, {
      actorId: user.sub,
      action: 'BLOOD_REQUEST_CREATED',
      targetType: 'BloodRequest',
      targetId: String(reqDoc._id),
      details: { bloodGroup: dto.bloodGroup, unitsRequested: dto.unitsRequested },
    });

    return reqDoc;
  }

  async listMyRequests(user: AuthUser) {
    return this.requestModel
      .find({ requesterUserId: new Types.ObjectId(user.sub) })
      .sort({ createdAt: -1 });
  }

  async updateRequestStatus(requestId: string, user: AuthUser, status: string) {
    if (!Types.ObjectId.isValid(requestId)) throw new BadRequestException('Invalid request ID');
    const reqDoc = await this.requestModel.findById(requestId);
    if (!reqDoc) throw new NotFoundException('Blood request not found');
    const bank = await this.bloodBankModel.findById(reqDoc.bloodBankId);
    if (
      user.role !== Role.ADMIN &&
      String(bank?.ownerUserId) !== user.sub &&
      !(String(reqDoc.requesterUserId) === user.sub && status === 'CANCELLED')
    ) {
      throw new ForbiddenException('Not authorized to update this blood request');
    }
    reqDoc.status = status;
    await reqDoc.save();
    return reqDoc;
  }
}
