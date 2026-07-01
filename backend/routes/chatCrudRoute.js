const express = require('express');
const router = express.Router();
const chatService = require('../services/chatService');

router.post('/', async (req, res) => {
  try {
    const chat = await chatService.createChat(req.body.userId || 'default-user', req.body.title);
    res.json(chat);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/', async (req, res) => {
  try {
    const chats = await chatService.getChats(req.query.userId || 'default-user');
    res.json(chats);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/search', async (req, res) => {
  try {
    const chats = await chatService.searchChats(req.query.userId || 'default-user', req.query.q);
    res.json(chats);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/:id', async (req, res) => {
  try {
    const chat = await chatService.getChatById(req.params.id);
    if (!chat) return res.status(404).json({ error: 'Not found' });
    res.json(chat);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.delete('/:id', async (req, res) => {
  try {
    await chatService.deleteChat(req.params.id);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.put('/:id/rename', async (req, res) => {
  try {
    const chat = await chatService.renameChat(req.params.id, req.body.name);
    res.json(chat);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.put('/:id/archive', async (req, res) => {
  try {
    const chat = await chatService.archiveChat(req.params.id, req.body.archived);
    res.json(chat);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.put('/:id/pin', async (req, res) => {
  try {
    const chat = await chatService.pinChat(req.params.id, req.body.pinned);
    res.json(chat);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/:id/export', async (req, res) => {
  try {
    const exportData = await chatService.exportChat(req.params.id);
    res.json(exportData);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
