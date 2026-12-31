import type { NextFunction, Request, Response } from 'express';
import * as analyticsService from '../services/analytics.service.js';

export async function getOverview(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const data = await analyticsService.getOverview(req.user!._id, req.query as never);
    res.json(data);
  } catch (error) {
    next(error);
  }
}

export async function getMonthly(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const months = Number(req.query.months ?? 6);
    const data = await analyticsService.getMonthlyTrends(req.user!._id, months);
    res.json({ monthly: data });
  } catch (error) {
    next(error);
  }
}

export async function getCategories(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const data = await analyticsService.getCategoryBreakdown(req.user!._id, req.query as never);
    res.json({ categories: data });
  } catch (error) {
    next(error);
  }
}
