import mongoose from 'mongoose';
import { SharedExpense } from '../models/SharedExpense.model.js';
import { User } from '../models/User.model.js';
import { BadRequestError, ForbiddenError, NotFoundError } from '../utils/errors.js';

interface PopulatedUser {
  _id: mongoose.Types.ObjectId;
  name: string;
  email: string;
}

function formatSharedExpense(
  doc: {
    _id: mongoose.Types.ObjectId;
    createdBy: PopulatedUser | mongoose.Types.ObjectId;
    title: string;
    amount: number;
    category: string;
    date: Date;
    description?: string;
    participants: Array<{ userId: PopulatedUser | mongoose.Types.ObjectId; canEdit: boolean }>;
    createdAt: Date;
    updatedAt: Date;
  },
  currentUserId: mongoose.Types.ObjectId
) {
  const creatorObj =
    typeof doc.createdBy === 'object' && 'name' in doc.createdBy
      ? doc.createdBy
      : { _id: doc.createdBy, name: 'Member', email: '' };

  const isCreator = creatorObj._id.equals(currentUserId);
  const myParticipant = doc.participants.find((p) => {
    const pId = typeof p.userId === 'object' && '_id' in p.userId ? p.userId._id : p.userId;
    return pId.equals(currentUserId);
  });

  return {
    id: doc._id.toString(),
    title: doc.title,
    amount: doc.amount,
    category: doc.category,
    date: doc.date,
    description: doc.description ?? '',
    createdBy: {
      id: creatorObj._id.toString(),
      name: creatorObj.name,
      email: creatorObj.email,
    },
    participants: doc.participants.map((p) => {
      const u =
        typeof p.userId === 'object' && 'name' in p.userId
          ? p.userId
          : { _id: p.userId, name: 'Member', email: '' };
      return {
        userId: u._id.toString(),
        name: u.name,
        email: u.email,
        canEdit: p.canEdit,
      };
    }),
    permissions: {
      canEdit: isCreator || Boolean(myParticipant?.canEdit),
      canDelete: isCreator,
      canManageParticipants: isCreator,
    },
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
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
    throw new BadRequestError('Select at least one other participant to share with');
  }

  const existing = await User.find({ _id: { $in: ids } }).select('_id');
  if (existing.length !== ids.length) {
    throw new BadRequestError('One or more selected participants do not exist');
  }

  return ids.map((id) => ({
    userId: new mongoose.Types.ObjectId(id),
    canEdit: uniqueMap.get(id) ?? false,
  }));
}

export async function listSharedExpenses(userId: mongoose.Types.ObjectId) {
  const docs = await SharedExpense.find({
    $or: [{ createdBy: userId }, { 'participants.userId': userId }],
  })
    .populate('createdBy', 'name email')
    .populate('participants.userId', 'name email')
    .sort({ date: -1, createdAt: -1 });

  return docs.map((d) => formatSharedExpense(d as never, userId));
}

export async function getSharedExpenseById(userId: mongoose.Types.ObjectId, id: string) {
  const doc = await SharedExpense.findOne({
    _id: id,
    $or: [{ createdBy: userId }, { 'participants.userId': userId }],
  })
    .populate('createdBy', 'name email')
    .populate('participants.userId', 'name email');

  if (!doc) {
    throw new NotFoundError('Shared expense not found');
  }

  return formatSharedExpense(doc as never, userId);
}

export async function createSharedExpense(
  userId: mongoose.Types.ObjectId,
  input: {
    title: string;
    amount: number;
    category: string;
    date: Date;
    description?: string;
    participants: Array<{ userId: string; canEdit: boolean }>;
  }
) {
  const validatedParticipants = await validateParticipants(userId, input.participants);

  const created = await SharedExpense.create({
    createdBy: userId,
    title: input.title,
    amount: input.amount,
    category: input.category,
    date: input.date,
    description: input.description ?? '',
    participants: validatedParticipants,
  });

  return getSharedExpenseById(userId, created._id.toString());
}

export async function updateSharedExpense(
  userId: mongoose.Types.ObjectId,
  id: string,
  input: {
    title?: string;
    amount?: number;
    category?: string;
    date?: Date;
    description?: string;
    participants?: Array<{ userId: string; canEdit: boolean }>;
  }
) {
  const doc = await SharedExpense.findOne({
    _id: id,
    $or: [{ createdBy: userId }, { 'participants.userId': userId }],
  });

  if (!doc) {
    throw new NotFoundError('Shared expense not found');
  }

  const isCreator = doc.createdBy.equals(userId);
  const participant = doc.participants.find((p) => p.userId.equals(userId));
  const canEdit = isCreator || Boolean(participant?.canEdit);

  if (!canEdit) {
    throw new ForbiddenError('You do not have permission to edit this shared expense');
  }

  if (input.participants !== undefined) {
    if (!isCreator) {
      throw new ForbiddenError('Only the creator can modify participants or sharing permissions');
    }
    doc.participants = await validateParticipants(doc.createdBy, input.participants);
  }

  if (input.title !== undefined) doc.title = input.title;
  if (input.amount !== undefined) doc.amount = input.amount;
  if (input.category !== undefined) doc.category = input.category;
  if (input.date !== undefined) doc.date = input.date;
  if (input.description !== undefined) doc.description = input.description;

  await doc.save();
  return getSharedExpenseById(userId, doc._id.toString());
}

export async function deleteSharedExpense(userId: mongoose.Types.ObjectId, id: string): Promise<void> {
  const doc = await SharedExpense.findOne({
    _id: id,
    $or: [{ createdBy: userId }, { 'participants.userId': userId }],
  });

  if (!doc) {
    throw new NotFoundError('Shared expense not found');
  }

  if (!doc.createdBy.equals(userId)) {
    throw new ForbiddenError('Only the creator can delete this shared expense');
  }

  await SharedExpense.deleteOne({ _id: doc._id });
}
