import { z } from 'zod';
import { createBooking, getBookingById } from '../services/bookingService.js';

const uuidSchema = z.string().uuid('Booking ID must be a valid UUID.');

const createBookingSchema = z.object({
  serviceSlug: z.string().min(2).max(80),
  fullName: z.string().trim().min(2).max(120),
  email: z.string().trim().email().max(160),
  company: z.string().trim().min(2).max(120),
  phone: z
    .string()
    .trim()
    .regex(/^[+\d\s()-]{7,20}$/, 'Enter a valid phone number.')
    .optional()
    .or(z.literal('')),
  targetEnvironment: z.enum(['aws', 'hybrid', 'on_prem', 'undecided']).default('aws'),
  preferredStartDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD date format.'),
  projectSummary: z.string().trim().min(15, 'Share at least 15 characters about your project.').max(2000),
});

export async function postBooking(req, res) {
  const parsed = createBookingSchema.parse(req.body);
  const booking = await createBooking(parsed);
  res.status(201).json({ booking });
}

export async function getBooking(req, res) {
  const bookingId = uuidSchema.parse(req.params.id);
  const booking = await getBookingById(bookingId);
  res.status(200).json({ booking });
}
