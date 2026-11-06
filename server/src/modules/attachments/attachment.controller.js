import * as service from './attachment.service.js';

export async function upload(req, res) {
  const id = Number(req.params.id);

  if (!Number.isSafeInteger(id) || id <= 0)
    return res.status(400).json({ message: 'Invalid publication ID' });

  const attachment = await service.upload(id, req.user.id, req.file);

  res.status(201).json(attachment);
}