const Conversation = require('../models/conversation');

module.exports = (ws, req) => {
  console.log('WebSocket client connected');

  ws.send(JSON.stringify({
    type: 'connection',
    message: 'Connected to Agent Supervisor WebSocket server',
    timestamp: new Date()
  }));

  const pingInterval = setInterval(() => {
    if (ws.readyState === ws.OPEN) {
      ws.send(JSON.stringify({ type: 'ping', timestamp: new Date() }));
    }
  }, 30000);

  // Poll MongoDB for active conversations
  const pollInterval = setInterval(async () => {
    if (ws.readyState !== ws.OPEN) {
      clearInterval(pollInterval);
      return;
    }

    try {
      const activeConvos = await Conversation.find({ status: { $ne: 'resolved' } })
        .sort({ updatedAt: -1 })
        .limit(100); // Limit to top 100 active conversations

      ws.send(JSON.stringify({
        type: 'conversations_update',
        data: activeConvos.map(c => ({
          id: c.id,
          customer: c.customer,
          agent: c.agent,
          status: c.status,
          alertLevel: c.alertLevel,
          startTime: c.startTime,
          metrics: c.metrics,
          messages: c.messages,
          tags: c.tags,
          humanIntervention: c.humanIntervention
        })),
        timestamp: new Date()
      }));
    } catch (error) {
      console.error('WebSocket polling error:', error);
    }
  }, 5000); // Poll every 5 seconds

  ws.on('message', (message) => {
    try {
      const parsedMessage = JSON.parse(message);

      switch (parsedMessage.type) {
        case 'subscribe':
          handleSubscription(ws, parsedMessage);
          break;
        case 'pong':
          break;
        default:
          console.log('Received message:', parsedMessage);
      }
    } catch (error) {
      console.error('Error handling WebSocket message:', error);
    }
  });

  ws.on('close', () => {
    console.log('WebSocket client disconnected');
    clearInterval(pingInterval);
    clearInterval(pollInterval);
  });
};

function handleSubscription(ws, message) {
  const { channel } = message;

  ws.send(JSON.stringify({
    type: 'subscription_confirmation',
    channel,
    message: `Subscribed to ${channel}`,
    timestamp: new Date()
  }));
}
