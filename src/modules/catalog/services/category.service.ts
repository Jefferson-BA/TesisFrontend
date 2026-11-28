import { api } from '@/api/axios';
import type {
  Category,
  CreateCategoryDTO,
  UpdateCategoryDTO,
} from '../interfaces/category.interface';

export const categoryService = {
  getAll: async (): Promise<Category[]> => {
    const response = await api.get('/categories');
    return response.data;
  },

  create: async (data: CreateCategoryDTO): Promise<Category> => {
    const response = await api.post('/categories', data);
    return response.data;
  },

  update: async (id: string, data: UpdateCategoryDTO): Promise<Category> => {
    const response = await api.patch(`/categories/${id}`, data);
    return response.data;
  },

  delete: async (id: string): Promise<void> => {
    await api.delete(`/categories/${id}`);
  },
};
export const getCategories = categoryService.getAll;
export const createCategory = categoryService.create;
export const deleteCategory = categoryService.delete;
