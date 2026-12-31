import mongoose from 'mongoose';
import { SharedExpense } from '../models/SharedExpense.model.js';
import { Transaction, type ITransaction, type TransactionType } from '../models/Transaction.model.js';
import { User } from '../models/User.model.js';
import { BadRequestError, NotFoundError } from '../utils/errors.js';

function escapeRegex(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function toTransactionDTO(tx: ITransaction) {
  return {
    id: tx._id.toString(),
    type: tx.type,
    amount: tx.amount,
    category: tx.category,
    description: tx.description,
    date: tx.date,
    paymentMethod: tx.paymentMethod,
    notes: tx.notes ?? '',
    sharingMode: tx.sharingMode,
    sharedExpenseId: tx.sharedExpenseId ? tx.sharedExpenseId.toString() : null,
    createdAt: tx.createdAt,
    updatedAt: tx.updatedAt,
  };
}

async function validateParticipants(
  ownerId: mongoose.Types.ObjectId,
  participants: Array<{ userId: string; canEdit: boolean }>
) {
  const uniqueMap = new Map<string, boolean>();
  for (const p of participants) {
    if (p.userId !== ownerId.toString()) {
      uniqueMap.set(p.userId, Boolean(p.canEdit));
    }
  }

  const ids = Array.from(uniqueMap.keys());
  if (ids.length === 0) {
    return [];
  }

  const existingUsers = await User.find({ _id: { $in: ids } }).select('_id');
  if (existingUsers.length !== ids.length) {
    throw new BadRequestError('One or more selected participants do not exist');
  }

  return ids.map((id) => ({
    userId: new mongoose.Types.ObjectId(id),
    canEdit: uniqueMap.get(id) ?? false,
  }));
}

export async function listTransactions(
  userId: mongoose.Types.ObjectId,
  query: {
    page: number;
    limit: number;
    search?: string;
    type?: TransactionType;
    category?: string;
    startDate?: Date;
    endDate?: Date;
    sortBy: 'date' | 'amount';
    sortOrder: 'asc' | 'desc';
  }
) {
  const filter: Record<string, unknown> = { userId };

  if (query.type) {
    filter.type = query.type;
  }
  if (query.category) {
    filter.category = query.category;
  }
  if (query.startDate || query.endDate) {
    const dateFilter: Record<string, Date> = {};
    if (query.startDate) dateFilter.$gte = query.startDate;
    if (query.endDate) dateFilter.$lte = query.endDate;
    filter.date = dateFilter;
  }
  if (query.search) {
    const regex = new RegExp(escapeRegex(query.search), 'i');
    filter.$or = [{ description: regex }, { category: regex }, { notes: regex }];
  }

  const sortDir = query.sortOrder === 'asc' ? 1 : -1;
  const sort: Record<string, 1 | -1> = { [query.sortBy]: sortDir, _id: -1 };

  const skip = (query.page - 1) * query.limit;

  const [items, total] = await Promise.all([
    Transaction.find(filter).sort(sort).skip(skip).limit(query.limit),
    Transaction.countDocuments(filter),
  ]);

  return {
    transactions: items.map(toTransactionDTO),
    pagination: {
      page: query.page,
      limit: query.limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / query.limit)),
    },
  };
}

export async function getTransactionById(userId: mongoose.Types.ObjectId, id: string) {
  const tx = await Transaction.findOne({ _id: id, userId });
  if (!tx) {
    throw new NotFoundError('Transaction not found');
  }
  return toTransactionDTO(tx);
}

export async function createTransaction(
  userId: mongoose.Types.ObjectId,
  input: {
    type: TransactionType;
    amount: number;
    category: string;
    description: string;
    date: Date;
    paymentMethod: string;
    notes?: string;
    sharingMode: 'private' | 'shared';
    participants?: Array<{ userId: string; canEdit: boolean }>;
  }
) {
  let sharedExpenseId: mongoose.Types.ObjectId | null = null;
  let sharingMode = input.sharingMode;

  if (input.type === 'expense' && sharingMode === 'shared') {
    const validatedParticipants = await validateParticipants(userId, input.participants ?? []);
    if (validatedParticipants.length === 0) {
      throw new BadRequestError('Select at least one participant when sharing an expense');
    }

    const shared = await SharedExpense.create({
      createdBy: userId,
      title: input.description,
      amount: input.amount,
      category: input.category,
      date: input.date,
      description: input.notes ?? '',
      participants: validatedParticipants,
    });
    sharedExpenseId = shared._id;
  } else {
    sharingMode = 'private';
  }

  const tx = await Transaction.create({
    userId,
    type: input.type,
    amount: input.amount,
    category: input.category,
    description: input.description,
    date: input.date,
    paymentMethod: input.paymentMethod,
    notes: input.notes ?? '',
    sharingMode,
    sharedExpenseId,
  });

  return toTransactionDTO(tx);
}

export async function updateTransaction(
  userId: mongoose.Types.ObjectId,
  id: string,
  input: {
    type?: TransactionType;
    amount?: number;
    category?: string;
    description?: string;
    date?: Date;
    paymentMethod?: string;
    notes?: string;
    sharingMode?: 'private' | 'shared';
    participants?: Array<{ userId: string; canEdit: boolean }>;
  }
) {
  const tx = await Transaction.findOne({ _id: id, userId });
  if (!tx) {
    throw new NotFoundError('Transaction not found');
  }

  const nextType = input.type ?? tx.type;
  const nextSharingMode = nextType === 'income' ? 'private' : (input.sharingMode ?? tx.sharingMode);

  if (input.type !== undefined) tx.type = input.type;
  if (input.amount !== undefined) tx.amount = input.amount;
  if (input.category !== undefined) tx.category = input.category;
  if (input.description !== undefined) tx.description = input.description;
  if (input.date !== undefined) tx.date = input.date;
  if (input.paymentMethod !== undefined) tx.paymentMethod = input.paymentMethod;
  if (input.notes !== undefined) tx.notes = input.notes;
  tx.sharingMode = nextSharingMode;

  if (nextSharingMode === 'private' && tx.sharedExpenseId) {
    await SharedExpense.deleteOne({ _id: tx.sharedExpenseId, createdBy: userId });
    tx.sharedExpenseId = null;
  } else if (nextSharingMode === 'shared') {
    if (tx.sharedExpenseId) {
      const updateShared: Record<string, unknown> = {
        title: tx.description,
        amount: tx.amount,
        category: tx.category,
        date: tx.date,
        description: tx.notes ?? '',
      };
      if (input.participants !== undefined) {
        const validated = await validateParticipants(userId, input.participants);
        if (validated.length === 0) {
          throw new BadRequestError('Select at least one participant when sharing an expense');
        }
        updateShared.participants = validated;
      }
      await SharedExpense.updateOne({ _id: tx.sharedExpenseId, createdBy: userId }, { $set: updateShared });
    } else {
      const validated = await validateParticipants(userId, input.participants ?? []);
      if (validated.length === 0) {
        throw new BadRequestError('Select at least one participant when sharing an expense');
      }
      const shared = await SharedExpense.create({
        createdBy: userId,
        title: tx.description,
        amount: tx.amount,
        category: tx.category,
        date: tx.date,
        description: tx.notes ?? '',
        participants: validated,
      });
      tx.sharedExpenseId = shared._id;
    }
  }

  await tx.save();
  return toTransactionDTO(tx);
}

export async function deleteTransaction(userId: mongoose.Types.ObjectId, id: string): Promise<void> {
  const tx = await Transaction.findOneAndDelete({ _id: id, userId });
  if (!tx) {
    throw new NotFoundError('Transaction not found');
  }
  if (tx.sharedExpenseId) {
    await SharedExpense.deleteOne({ _id: tx.sharedExpenseId, createdBy: userId });
  }
}
