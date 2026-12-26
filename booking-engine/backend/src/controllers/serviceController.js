import { listServices, listPricing } from '../services/bookingService.js';

export async function getServices(_req, res) {
  const services = await listServices();
  res.status(200).json({ services });
}

export async function getPricing(_req, res) {
  const pricing = await listPricing();
  res.status(200).json({ currency: 'INR', pricing });
}
