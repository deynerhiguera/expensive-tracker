import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { Debt } from './schemas/debt.schema';
import { CreateDebtDto } from './dto/create-debt.dto';
import { UpdateDebtDto } from './dto/update-debt.dto';
import { UsersService } from '../users/users.service';

interface InstallmentSeed {
  period: string;
  amount: number;
  paid: boolean;
}

const pad = (n: number) => String(n).padStart(2, '0');

// Add `i` months to a "YYYY-MM" string, returning "YYYY-MM".
const addMonths = (ym: string, i: number): string => {
  const [y, m] = ym.split('-').map(Number);
  const d = new Date(y, m - 1 + i, 1);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
};

// Build a uniform schedule: `totalMonths` equal installments starting at
// `startMonth`, with the ones in `paidPeriods` marked paid.
const uniformInstallments = (
  monthlyAmount: number,
  totalMonths: number,
  startMonth: string,
  paidPeriods: string[] = [],
): InstallmentSeed[] => {
  const paid = new Set(paidPeriods);
  return Array.from({ length: totalMonths }, (_, i) => {
    const period = addMonths(startMonth, i);
    return { period, amount: monthlyAmount, paid: paid.has(period) };
  });
};

@Injectable()
export class DebtsService implements OnModuleInit {
  private readonly logger = new Logger(DebtsService.name);

  constructor(
    @InjectModel(Debt.name) private debtModel: Model<Debt>,
    private readonly usersService: UsersService,
  ) {}

  async onModuleInit() {
    await this.seedStarterDebts();
  }

  create(userId: string, dto: CreateDebtDto) {
    const installments = uniformInstallments(
      dto.monthlyAmount,
      dto.totalMonths,
      dto.startMonth,
    );
    return this.debtModel.create({
      name: dto.name,
      paymentDay: dto.paymentDay,
      installments,
      userId,
    });
  }

  findAll(userId: string) {
    return this.debtModel.find({ userId }).sort({ createdAt: 1 });
  }

  update(id: string, userId: string, dto: UpdateDebtDto) {
    return this.debtModel.findOneAndUpdate({ _id: id, userId }, dto, {
      new: true,
    });
  }

  remove(id: string, userId: string) {
    return this.debtModel.findOneAndDelete({ _id: id, userId });
  }

  // Seed the starter debts for the admin user. Also migrates away any
  // pre-installments debts left over from the earlier data model.
  private async seedStarterDebts() {
    const email = process.env.ADMIN_EMAIL;
    if (!email) return;

    const admin = await this.usersService.findByEmail(email);
    if (!admin) return;

    const userId = admin._id.toString();

    // Drop debts saved in the old (uniform) shape so they can be re-seeded
    // with the new installment schedule.
    await this.debtModel.deleteMany({ userId, installments: { $exists: false } });

    const existing = await this.debtModel.countDocuments({ userId });
    if (existing > 0) return;

    await this.debtModel.create([
      {
        userId,
        name: 'Cooperative personal loan',
        paymentDay: 4,
        installments: uniformInstallments(155000, 24, '2026-03', [
          '2026-03',
          '2026-04',
          '2026-05',
          '2026-06',
          '2026-07',
        ]),
      },
      {
        userId,
        name: 'Motorcycle loan',
        paymentDay: 26,
        installments: uniformInstallments(178000, 12, '2025-12', [
          '2025-12',
          '2026-01',
          '2026-02',
        ]),
      },
      {
        userId,
        name: "Slendy's loan",
        paymentDay: 4,
        // Total 3,000,000 — three uneven payments already made, then a
        // 3-month payoff of the remaining 1,422,667, ending November 2026.
        installments: [
          { period: '2026-06', amount: 214000, paid: true },
          { period: '2026-07', amount: 652000, paid: true },
          { period: '2026-08', amount: 711333, paid: true },
          { period: '2026-09', amount: 474222, paid: false },
          { period: '2026-10', amount: 474222, paid: false },
          { period: '2026-11', amount: 474223, paid: false },
        ],
      },
      {
        userId,
        name: "Mom's cooperative",
        paymentDay: 14,
        installments: uniformInstallments(172000, 24, '2025-05', [
          '2025-05',
          '2025-06',
          '2025-07',
          '2025-08',
          '2025-09',
          '2025-10',
          '2025-11',
          '2025-12',
          '2026-01',
          '2026-02',
          '2026-03',
          '2026-04',
          '2026-05',
          '2026-06',
          '2026-07',
          '2026-08',
        ]),
      },
    ]);
    this.logger.log('Seeded starter debts for admin user');
  }
}
