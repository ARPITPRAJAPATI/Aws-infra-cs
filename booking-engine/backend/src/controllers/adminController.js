import { listAdminBookings } from '../services/bookingService.js';

export async function getAdminBookings(req, res) {
  const status = typeof req.query.status === 'string' ? req.query.status.toUpperCase() : undefined;
  const limit = req.query.limit ? Number(req.query.limit) : 50;
  const data = await listAdminBookings({ status, limit });
  res.status(200).json(data);
}
