import * as service from './organization.service.js';

export const getWings = async (req, res) =>
  res.json(await service.getWings());

export const getCategories = async (req, res) =>
  res.json(await service.getCategories());

export const getTypes = async (req, res) =>
  res.json(await service.getTypes());