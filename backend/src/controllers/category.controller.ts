import type { NextFunction, Request, Response } from 'express';
import * as categoryService from '../services/category.service.js';

export async function listCategories(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const categories = await categoryService.listCategories(req.user!._id);
    res.json(categories);
  } catch (error) {
    next(error);
  }
}

export async function createCategory(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const category = await categoryService.createCategory(req.user!._id, req.body);
    res.status(201).json({ category });
  } catch (error) {
    next(error);
  }
}

export async function deleteCategory(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    await categoryService.deleteCategory(req.user!._id, String(req.params.id));
    res.json({ message: 'Category deleted' });
  } catch (error) {
    next(error);
  }
}
