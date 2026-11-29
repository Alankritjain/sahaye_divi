import {
  BadRequestException,
  Injectable,
  NotFoundException,
  OnModuleInit,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import {
  AuthUser,
  DomainEventEnvelope,
  DomainEvents,
  EventBusService,
  Role,
  createInternalClient,
  getServiceUrls,
  parsePagination,
} from '@sahaye/common';
import {
  sendEmailIfConfigured,
  sendSmsIfConfigured,
  sendWhatsAppIfConfigured,
} from './providers';
import {
  AuditLog,
  Complaint,
  Notification,
  PlatformConfig,
  ProcessedEvent,
} from './schemas/notification.schema';

@Injectable()
export class NotificationService implements OnModuleInit {
  constructor(
    @InjectModel(Notification.name) private readonly notifModel: Model<Notification>,
    @InjectModel(AuditLog.name) private readonly auditModel: Model<AuditLog>,
    @InjectModel(Complaint.name) private readonly complaintModel: Model<Complaint>,
    @InjectModel(PlatformConfig.name) private readonly configModel: Model<PlatformConfig>,
    @InjectModel(ProcessedEvent.name) private readonly processedModel: Model<ProcessedEvent>,
    private readonly eventBus: EventBusService,
  ) {}

  async onModuleInit() {
    await this.eventBus.subscribe(
      'sahaye.notifications.queue',
      ['#'],
      async (event) => {
        await this.handleDomainEvent(event);
      },
    );
  }

  private async pushRealtime(payload: {
    userIds?: string[];
    roles?: string[];
    event: string;
    data: Record<string, unknown>;
  }) {
    try {
      const gatewayClient = createInternalClient(getServiceUrls().gateway, 2500);
      await gatewayClient.post('/api/internal/realtime/emit', payload);
    } catch {
      // Gateway may not be running in isolated unit tests
    }
  }

  private async createInAppNotification(input: {
    recipientUserId?: string;
    recipientRole?: string;
    title: string;
    message: string;
    category: string;
    severity: string;
    entityType?: string;
    entityId?: string;
    email?: string;
    phone?: string;
  }) {
    const [emailRes, smsRes, waRes] = await Promise.all([
      sendEmailIfConfigured(input.email, `SAHAYE: ${input.title}`, input.message),
      sendSmsIfConfigured(input.phone, `SAHAYE: ${input.title} — ${input.message}`),
      sendWhatsAppIfConfigured(input.phone, `SAHAYE: ${input.title} — ${input.message}`),
    ]);

    const doc = await this.notifModel.create({
      recipientUserId:
        input.recipientUserId && Types.ObjectId.isValid(input.recipientUserId)
          ? new Types.ObjectId(input.recipientUserId)
          : undefined,
      recipientRole: input.recipientRole,
      title: input.title,
      message: input.message,
      category: input.category,
      severity: input.severity,
      entityType: input.entityType,
      entityId: input.entityId,
      deliveryStatus: {
        inApp: 'DELIVERED',
        email: emailRes.status,
        sms: smsRes.status,
        whatsapp: waRes.status,
      },
    });

    await this.pushRealtime({
      userIds: input.recipientUserId ? [input.recipientUserId] : undefined,
      roles: input.recipientRole ? [input.recipientRole] : undefined,
      event: 'notification:new',
      data: doc.toObject() as unknown as Record<string, unknown>,
    });

    return doc;
  }

  async handleDomainEvent(event: DomainEventEnvelope): Promise<{ processed: boolean; duplicate?: boolean }> {
    // Idempotency guard against duplicate RabbitMQ or HTTP-bridge deliveries
    try {
      await this.processedModel.create({
        eventId: event.eventId,
        eventName: event.eventName,
      });
    } catch (err: unknown) {
      if ((err as { code?: number })?.code === 11000) {
        return { processed: true, duplicate: true };
      }
      throw err;
    }

    const p = event.payload || {};

    switch (event.eventName) {
      case DomainEvents.USER_REGISTERED:
        await this.createInAppNotification({
          recipientUserId: p.userId as string,
          title: 'Welcome to SAHAYE',
          message: `Account registered as ${p.role}. Complete your profile to get started.`,
          category: 'SYSTEM',
          severity: 'INFO',
          email: p.email as string,
        });
        await this.auditModel.create({
          actorId: String(p.userId || 'system'),
          actorRole: String(p.role || 'USER'),
          action: 'USER_REGISTERED',
          targetType: 'User',
          targetId: String(p.userId || 'unknown'),
          details: { email: p.email, role: p.role },
        });
        break;

      case DomainEvents.EMERGENCY_CREATED:
        await this.createInAppNotification({
          recipientUserId: p.patientUserId as string,
          title: 'Emergency SOS Activated',
          message: `Your ${p.category} SOS request is active and coordinating care.`,
          category: 'EMERGENCY',
          severity: 'CRITICAL',
          entityType: 'Emergency',
          entityId: p.emergencyId as string,
        });
        await this.createInAppNotification({
          recipientRole: Role.ADMIN,
          title: 'New Emergency SOS',
          message: `Patient ${p.patientName} activated ${p.category} SOS.`,
          category: 'EMERGENCY',
          severity: 'CRITICAL',
          entityType: 'Emergency',
          entityId: p.emergencyId as string,
        });
        await this.pushRealtime({
          userIds: [p.patientUserId as string, p.hospitalOwnerUserId as string].filter(Boolean),
          roles: [Role.ADMIN],
          event: 'emergency:updated',
          data: { emergencyId: p.emergencyId, eventName: event.eventName },
        });
        break;

      case DomainEvents.EMERGENCY_HOSPITAL_NOTIFIED:
        if (p.hospitalOwnerUserId) {
          await this.createInAppNotification({
            recipientUserId: p.hospitalOwnerUserId as string,
            title: 'Incoming Emergency SOS Request',
            message: `Emergency (${p.category}) matched to ${p.hospitalName}. Please review and respond.`,
            category: 'EMERGENCY',
            severity: 'CRITICAL',
            entityType: 'Emergency',
            entityId: p.emergencyId as string,
          });
        }
        break;

      case DomainEvents.EMERGENCY_HOSPITAL_ACCEPTED:
        await this.createInAppNotification({
          recipientUserId: p.patientUserId as string,
          title: 'Hospital Confirmed Readiness',
          message: `${p.hospitalName} has accepted your emergency and is preparing the care team.`,
          category: 'HOSPITAL',
          severity: 'CRITICAL',
          entityType: 'Emergency',
          entityId: p.emergencyId as string,
        });
        await this.pushRealtime({
          userIds: [p.patientUserId as string],
          roles: [Role.ADMIN],
          event: 'emergency:updated',
          data: { emergencyId: p.emergencyId, status: 'HOSPITAL_ACCEPTED' },
        });
        break;

      case DomainEvents.EMERGENCY_HOSPITAL_REJECTED:
        await this.createInAppNotification({
          recipientUserId: p.patientUserId as string,
          title: 'Hospital Unable to Accept — Choose Alternative',
          message: `${p.hospitalName} declined (${p.reason || 'capacity'}). Select another matched hospital immediately.`,
          category: 'HOSPITAL',
          severity: 'WARNING',
          entityType: 'Emergency',
          entityId: p.emergencyId as string,
        });
        break;

      case DomainEvents.AMBULANCE_REQUESTED:
        if (p.providerUserId) {
          await this.createInAppNotification({
            recipientUserId: p.providerUserId as string,
            title: 'Incoming Ambulance Dispatch Request',
            message: `Vehicle ${p.vehicleNumber} requested for emergency (est. ${p.etaMinutes} min). Accept or decline.`,
            category: 'AMBULANCE',
            severity: 'CRITICAL',
            entityType: 'Emergency',
            entityId: p.emergencyId as string,
          });
        }
        break;

      case DomainEvents.AMBULANCE_ASSIGNED:
        await this.pushRealtime({
          roles: [Role.ADMIN, Role.PATIENT, Role.HOSPITAL],
          event: 'emergency:updated',
          data: { emergencyId: p.emergencyId, status: 'AMBULANCE_ASSIGNED', driverName: p.driverName },
        });
        break;

      case DomainEvents.AMBULANCE_STATUS_UPDATED:
        if (p.patientUserId) {
          await this.createInAppNotification({
            recipientUserId: p.patientUserId as string,
            title: 'Emergency Status Updated',
            message: `Status changed to ${p.status}.`,
            category: 'AMBULANCE',
            severity: 'INFO',
            entityType: 'Emergency',
            entityId: p.emergencyId as string,
          });
        }
        await this.pushRealtime({
          userIds: [p.patientUserId as string, p.hospitalOwnerUserId as string].filter(Boolean),
          roles: [Role.ADMIN],
          event: 'emergency:updated',
          data: { emergencyId: p.emergencyId, status: p.status },
        });
        break;

      case DomainEvents.EMERGENCY_COMPLETED:
        if (p.patientUserId) {
          await this.createInAppNotification({
            recipientUserId: p.patientUserId as string,
            title: 'Emergency Response Completed',
            message: 'Your emergency case has been marked completed and saved to your history.',
            category: 'EMERGENCY',
            severity: 'INFO',
            entityType: 'Emergency',
            entityId: p.emergencyId as string,
          });
        }
        break;

      case DomainEvents.BLOODBANK_LOW_STOCK:
        await this.createInAppNotification({
          recipientUserId: p.ownerUserId as string,
          recipientRole: Role.ADMIN,
          title: 'Low Blood Stock Alert',
          message: `${p.bloodBankName} is low on ${p.bloodGroup} (${p.componentType}): ${p.unitsAvailable} units remaining.`,
          category: 'BLOOD_BANK',
          severity: 'WARNING',
          entityType: 'BloodBank',
          entityId: p.bloodBankId as string,
        });
        break;

      case DomainEvents.AUDIT_LOG:
        await this.auditModel.create({
          actorId: String(p.actorId || 'system'),
          actorRole: p.actorRole ? String(p.actorRole) : undefined,
          action: String(p.action || 'SYSTEM_ACTION'),
          targetType: String(p.targetType || 'Unknown'),
          targetId: String(p.targetId || 'unknown'),
          details: (p.details as Record<string, unknown>) || {},
        });
        break;

      default:
        break;
    }

    return { processed: true };
  }

  async listForUser(user: AuthUser, query: { page?: string; limit?: string; unreadOnly?: string }) {
    const { page, limit, skip } = parsePagination(query.page, query.limit);
    const filter: Record<string, unknown> = {
      $or: [
        { recipientUserId: new Types.ObjectId(user.sub) },
        { recipientRole: user.role },
      ],
    };
    if (query.unreadOnly === 'true') filter.read = false;

    const [items, total, unreadCount] = await Promise.all([
      this.notifModel.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit),
      this.notifModel.countDocuments(filter),
      this.notifModel.countDocuments({ ...filter, read: false }),
    ]);

    return {
      items,
      unreadCount,
      pagination: { page, limit, total, pages: Math.ceil(total / limit) },
    };
  }

  async markRead(id: string, user: AuthUser) {
    if (!Types.ObjectId.isValid(id)) throw new BadRequestException('Invalid notification ID');
    const doc = await this.notifModel.findById(id);
    if (!doc) throw new NotFoundException('Notification not found');
    if (
      doc.recipientUserId &&
      String(doc.recipientUserId) !== user.sub &&
      doc.recipientRole !== user.role &&
      user.role !== Role.ADMIN
    ) {
      throw new BadRequestException('Cannot modify notification for another user');
    }
    doc.read = true;
    doc.readAt = new Date();
    await doc.save();
    return doc;
  }

  async markAllRead(user: AuthUser) {
    await this.notifModel.updateMany(
      {
        $or: [
          { recipientUserId: new Types.ObjectId(user.sub) },
          { recipientRole: user.role },
        ],
        read: false,
      },
      { $set: { read: true, readAt: new Date() } },
    );
    return { markedAllRead: true };
  }

  async listAuditLogs(query: { page?: string; limit?: string; action?: string }) {
    const { page, limit, skip } = parsePagination(query.page, query.limit);
    const filter: Record<string, unknown> = {};
    if (query.action) filter.action = query.action;
    const [items, total] = await Promise.all([
      this.auditModel.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit),
      this.auditModel.countDocuments(filter),
    ]);
    return {
      items,
      pagination: { page, limit, total, pages: Math.ceil(total / limit) },
    };
  }

  async createComplaint(
    user: AuthUser,
    dto: { subject: string; category?: string; description: string; targetEntityId?: string },
  ) {
    return this.complaintModel.create({
      reporterUserId: new Types.ObjectId(user.sub),
      reporterName: user.name || user.email,
      subject: dto.subject,
      category: dto.category || 'GENERAL',
      description: dto.description,
      targetEntityId: dto.targetEntityId,
    });
  }

  async listMyComplaints(user: AuthUser) {
    return this.complaintModel
      .find({ reporterUserId: new Types.ObjectId(user.sub) })
      .sort({ createdAt: -1 });
  }

  async listAllComplaints() {
    return this.complaintModel.find().sort({ createdAt: -1 });
  }

  async updateComplaint(id: string, dto: { status: string; adminResponse?: string }) {
    if (!Types.ObjectId.isValid(id)) throw new BadRequestException('Invalid complaint ID');
    const doc = await this.complaintModel.findByIdAndUpdate(
      id,
      { $set: { status: dto.status, adminResponse: dto.adminResponse } },
      { new: true },
    );
    if (!doc) throw new NotFoundException('Complaint not found');
    return doc;
  }

  async getPlatformConfig() {
    const docs = await this.configModel.find();
    if (docs.length === 0) {
      return {
        sosRadiusKm: 40,
        staleInventoryHours: 24,
        requireAdminVerificationForLiveBadge: true,
        primaryRegion: 'Gautam Buddha Nagar & Greater Noida',
      };
    }
    const result: Record<string, unknown> = {};
    for (const d of docs) result[d.key] = d.value;
    return result;
  }

  async upsertPlatformConfig(key: string, value: Record<string, unknown>, adminId: string) {
    return this.configModel.findOneAndUpdate(
      { key },
      { $set: { value, updatedBy: adminId } },
      { upsert: true, new: true },
    );
  }
}
