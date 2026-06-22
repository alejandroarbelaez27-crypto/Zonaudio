import { z } from 'zod';

export const serviceStatusSchema = z.enum(['pendiente', 'completado', 'garantia']);

export const createServiceSchema = z.object({
  description: z.string().min(3),
  value: z.coerce.number().min(0),
  status: serviceStatusSchema.default('pendiente'),
  notes: z.string().optional().default('')
});

export const createClientSchema = z.object({
  name: z.string().min(3),
  phone: z.string().min(7),
  plate: z.string().min(5).transform(value => value.toUpperCase()),
  vehicleModel: z.string().min(2),
  firstService: createServiceSchema.optional()
});
