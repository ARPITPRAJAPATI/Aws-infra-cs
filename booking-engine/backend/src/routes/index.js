import { Router } from 'express';
import { asyncHandler } from '../middleware/errorHandler.js';
import { requireAdminKey } from '../middleware/adminAuth.js';
import { getPublicConfig } from '../controllers/healthController.js';
import { getServices, getPricing } from '../controllers/serviceController.js';
import { postBooking, getBooking } from '../controllers/bookingController.js';
import { postCreateOrder, postMockConfirm } from '../controllers/paymentController.js';
import { getAdminBookings } from '../controllers/adminController.js';

export const apiRouter = Router();

apiRouter.get('/config', getPublicConfig);
apiRouter.get('/services', asyncHandler(getServices));
apiRouter.get('/pricing', asyncHandler(getPricing));
apiRouter.post('/bookings', asyncHandler(postBooking));
apiRouter.get('/bookings/:id', asyncHandler(getBooking));
apiRouter.post('/payments/create-order', asyncHandler(postCreateOrder));
apiRouter.post('/payments/mock-confirm', asyncHandler(postMockConfirm));
apiRouter.get('/admin/bookings', requireAdminKey, asyncHandler(getAdminBookings));
