const Conversation = require('../models/Conversation');
const Message = require('../models/Message');
const Contact = require('../models/Contact');
const WhatsAppService = require('../services/whatsapp/whatsappService');
const { getIO } = require('../utils/socket');

exports.getConversations = async (req, res, next) => {
  try {
    const conversations = await Conversation.find({ userId: req.userId })
      .sort({ lastMessageAt: -1 })
      .populate('contactId', 'name phone company city tags');
    res.json({ success: true, conversations });
  } catch (err) {
    next(err);
  }
};

exports.getConversationMessages = async (req, res, next) => {
  try {
    const conversation = await Conversation.findOne({ _id: req.params.id, userId: req.userId });
    if (!conversation) return res.status(404).json({ success: false, message: 'Conversation not found.' });

    // Mark as read
    conversation.unreadCount = 0;
    await conversation.save();

    const messages = await Message.find({
      userId: req.userId,
      contactId: conversation.contactId
    }).sort({ createdAt: 1 });

    res.json({ success: true, conversation, messages });
  } catch (err) {
    next(err);
  }
};

exports.sendReply = async (req, res, next) => {
  try {
    const { text } = req.body;
    const conversation = await Conversation.findOne({ _id: req.params.id, userId: req.userId });
    if (!conversation) return res.status(404).json({ success: false, message: 'Conversation not found.' });

    const contact = await Contact.findById(conversation.contactId);

    // Send via WhatsApp
    const sendResult = await WhatsAppService.sendTextMessage({
      userId: req.userId,
      to: conversation.contactPhone,
      text
    });

    const msg = await Message.create({
      userId: req.userId,
      campaignId: conversation.campaignId,
      contactId: conversation.contactId,
      direction: 'outbound',
      messageType: 'manual_reply',
      recipientPhone: conversation.contactPhone,
      content: text,
      status: 'sent',
      sentAt: new Date(),
      whatsappMessageId: sendResult.whatsappMessageId
    });

    conversation.lastMessageText = text;
    conversation.lastMessageAt = new Date();
    await conversation.save();

    const io = getIO();
    if (io) {
      io.to(String(req.userId)).emit('conversation:reply', {
        conversationId: conversation._id,
        message: msg
      });
    }

    res.json({ success: true, message: msg });
  } catch (err) {
    next(err);
  }
};

exports.updateReplyCategory = async (req, res, next) => {
  try {
    const { category } = req.body;
    const conversation = await Conversation.findOneAndUpdate(
      { _id: req.params.id, userId: req.userId },
      { replyCategory: category },
      { new: true }
    );
    if (conversation && conversation.contactId) {
      await Contact.findByIdAndUpdate(conversation.contactId, { replyCategory: category });
    }
    res.json({ success: true, conversation });
  } catch (err) {
    next(err);
  }
};
