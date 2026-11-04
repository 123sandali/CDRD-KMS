import { Router } from 'express';

const router = Router();

// Check if backend is running
router.get('/health', (req, res) => {
  res.json({
    success: true,
    message: 'CDRD KMS API is running',
  });
});

export default router;