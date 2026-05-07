const express = require('express');
const router = express.Router();
const ResponseTemplate = require('../models/responseTemplate');
const { v4: uuidv4 } = require('uuid');

// GET /api/templates
router.get('/', async (req, res, next) => {
  try {
    const { shared } = req.query;
    let query = {};
    
    if (shared !== undefined) {
      query.isShared = shared === 'true';
    }
    
    const templates = await ResponseTemplate.find(query).sort({ updatedAt: -1 });
    res.json(templates);
  } catch (err) {
    next(err);
  }
});

// POST /api/templates
router.post('/', async (req, res, next) => {
  try {
    const { name, category, content, variables, isShared } = req.body;
    
    const newTemplate = new ResponseTemplate({
      id: `template-${uuidv4()}`,
      name,
      category,
      content,
      variables: variables || [],
      createdBy: req.body.createdBy || 'supervisor-default',
      isShared: isShared || false
    });
    
    await newTemplate.save();
    res.status(201).json(newTemplate);
  } catch (err) {
    next(err);
  }
});

// GET /api/templates/:id
router.get('/:id', async (req, res, next) => {
  try {
    const template = await ResponseTemplate.findOne({ id: req.params.id });
    if (!template) return res.status(404).json({ message: 'Template not found' });
    res.json(template);
  } catch (err) {
    next(err);
  }
});

// PATCH /api/templates/:id
router.patch('/:id', async (req, res, next) => {
  try {
    const updateData = req.body;
    const template = await ResponseTemplate.findOneAndUpdate(
      { id: req.params.id },
      { $set: updateData },
      { new: true }
    );
    
    if (!template) return res.status(404).json({ message: 'Template not found' });
    res.json(template);
  } catch (err) {
    next(err);
  }
});

// DELETE /api/templates/:id
router.delete('/:id', async (req, res, next) => {
  try {
    const template = await ResponseTemplate.findOneAndDelete({ id: req.params.id });
    if (!template) return res.status(404).json({ message: 'Template not found' });
    res.json({ message: 'Template deleted successfully' });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
