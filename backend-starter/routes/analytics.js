const express = require('express');
const router = express.Router();
const Conversation = require('../models/conversation');
const Agent = require('../models/agent');

// Helper to get date ranges
const getDateRange = (timeRange) => {
  const now = new Date();
  const start = new Date();
  
  switch(timeRange) {
    case 'today':
      start.setHours(0, 0, 0, 0);
      break;
    case 'week':
      start.setDate(now.getDate() - 7);
      break;
    case 'month':
      start.setMonth(now.getMonth() - 1);
      break;
    case 'year':
      start.setFullYear(now.getFullYear() - 1);
      break;
    default:
      start.setDate(now.getDate() - 7); // Default to week
  }
  return { start, end: now };
};

// GET /api/analytics/overview
router.get('/overview', async (req, res, next) => {
  try {
    const { timeRange } = req.query;
    const { start } = getDateRange(timeRange);

    const matchStage = { startTime: { $gte: start } };

    // Basic counts
    const activeConversations = await Conversation.countDocuments({ status: 'active' });
    
    // Aggregation for metrics
    const metricsAgg = await Conversation.aggregate([
      { $match: matchStage },
      { $group: {
          _id: null,
          avgResponseTime: { $avg: "$metrics.responseTime" },
          avgSentiment: { $avg: "$metrics.sentiment" },
          total: { $sum: 1 },
          escalated: { 
            $sum: { $cond: [{ $eq: ["$status", "escalated"] }, 1, 0] } 
          }
      }}
    ]);

    let avgResponseTime = 0;
    let avgSentiment = 0;
    let escalationRate = 0;

    if (metricsAgg.length > 0) {
      avgResponseTime = metricsAgg[0].avgResponseTime || 0;
      avgSentiment = metricsAgg[0].avgSentiment || 0;
      escalationRate = metricsAgg[0].total > 0 ? (metricsAgg[0].escalated / metricsAgg[0].total) : 0;
    }

    // Trends grouping by day
    const trendsAgg = await Conversation.aggregate([
      { $match: matchStage },
      { $group: {
          _id: { $dateToString: { format: "%Y-%m-%d", date: "$startTime" } },
          count: { $sum: 1 },
          responseTime: { $avg: "$metrics.responseTime" },
          sentiment: { $avg: "$metrics.sentiment" },
          escalated: { $sum: { $cond: [{ $eq: ["$status", "escalated"] }, 1, 0] } }
      }},
      { $sort: { _id: 1 } }
    ]);

    const trends = {
      conversations: [],
      responseTime: [],
      sentiment: [],
      escalations: []
    };

    trendsAgg.forEach(day => {
      trends.conversations.push({ date: day._id, count: day.count });
      trends.responseTime.push({ date: day._id, value: day.responseTime || 0 });
      trends.sentiment.push({ date: day._id, value: day.sentiment || 0 });
      trends.escalations.push({ date: day._id, value: day.count > 0 ? (day.escalated / day.count) : 0 });
    });

    res.json({
      activeConversations,
      avgResponseTime,
      avgSentiment,
      escalationRate,
      trends
    });
  } catch (error) {
    next(error);
  }
});

// GET /api/analytics/agents
router.get('/agents', async (req, res, next) => {
  try {
    const { timeRange, agentId } = req.query;
    const { start } = getDateRange(timeRange);

    let matchStage = { startTime: { $gte: start } };
    if (agentId) {
      matchStage['agent.id'] = agentId;
    }

    // Aggregate stats per agent
    const agentStats = await Conversation.aggregate([
      { $match: matchStage },
      { $group: {
          _id: "$agent.id",
          name: { $first: "$agent.name" },
          conversations: { $sum: 1 },
          avgResponseTime: { $avg: "$metrics.responseTime" },
          satisfaction: { $avg: "$metrics.sentiment" },
          escalated: { $sum: { $cond: [{ $eq: ["$status", "escalated"] }, 1, 0] } }
      }}
    ]);

    const formattedAgents = agentStats.map(stat => ({
      id: stat._id,
      name: stat.name,
      conversations: stat.conversations,
      avgResponseTime: stat.avgResponseTime || 0,
      satisfaction: stat.satisfaction || 0,
      escalationRate: stat.conversations > 0 ? (stat.escalated / stat.conversations) : 0,
      topIssues: [] // Placeholder, would need complex NLP on tags or messages
    }));

    // Trends grouping by day and agent
    const trendsAgg = await Conversation.aggregate([
      { $match: matchStage },
      { $group: {
          _id: { 
            date: { $dateToString: { format: "%Y-%m-%d", date: "$startTime" } },
            agentId: "$agent.id"
          },
          count: { $sum: 1 },
          responseTime: { $avg: "$metrics.responseTime" }
      }},
      { $sort: { "_id.date": 1 } }
    ]);

    const trendsMap = {};
    const rtMap = {};

    trendsAgg.forEach(t => {
      const date = t._id.date;
      const aId = t._id.agentId;
      
      if (!trendsMap[date]) trendsMap[date] = { date };
      trendsMap[date][aId] = t.count;

      if (!rtMap[date]) rtMap[date] = { date };
      rtMap[date][aId] = t.responseTime || 0;
    });

    res.json({
      agents: formattedAgents,
      trends: {
        conversations: Object.values(trendsMap),
        responseTime: Object.values(rtMap)
      }
    });

  } catch (error) {
    next(error);
  }
});

// GET /api/analytics/issues
router.get('/issues', async (req, res, next) => {
  try {
    const { timeRange } = req.query;
    const { start } = getDateRange(timeRange);

    // Aggregate tags to simulate issues
    const issuesAgg = await Conversation.aggregate([
      { $match: { startTime: { $gte: start } } },
      { $unwind: "$tags" },
      { $group: { _id: "$tags", count: { $sum: 1 } } },
      { $sort: { count: -1 } },
      { $limit: 10 }
    ]);

    const totalTags = issuesAgg.reduce((sum, i) => sum + i.count, 0);

    const topIssues = issuesAgg.map(issue => ({
      name: issue._id,
      count: issue.count,
      percentage: totalTags > 0 ? (issue.count / totalTags) * 100 : 0
    }));

    res.json({
      topIssues,
      categories: {}, // Placeholder
      trends: { issues: [] } // Placeholder
    });
  } catch (error) {
    next(error);
  }
});

// GET /api/analytics/stream (SSE)
router.get('/stream', (req, res) => {
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders();

  // Send an initial connected message
  res.write(`data: ${JSON.stringify({ message: 'Connected to analytics stream' })}\n\n`);

  const sendMetrics = async () => {
    try {
      const { start } = getDateRange('week');
      const matchStage = { startTime: { $gte: start } };

      const activeConversations = await Conversation.countDocuments({ status: 'active' });
      
      const metricsAgg = await Conversation.aggregate([
        { $match: matchStage },
        { $group: {
            _id: null,
            avgResponseTime: { $avg: "$metrics.responseTime" },
            avgSentiment: { $avg: "$metrics.sentiment" },
            total: { $sum: 1 },
            escalated: { $sum: { $cond: [{ $eq: ["$status", "escalated"] }, 1, 0] } }
        }}
      ]);

      let avgResponseTime = 0, avgSentiment = 0, escalationRate = 0;
      if (metricsAgg.length > 0) {
        avgResponseTime = metricsAgg[0].avgResponseTime || 0;
        avgSentiment = metricsAgg[0].avgSentiment || 0;
        escalationRate = metricsAgg[0].total > 0 ? (metricsAgg[0].escalated / metricsAgg[0].total) : 0;
      }

      const data = {
        activeConversations,
        avgResponseTime,
        avgSentiment,
        escalationRate
      };

      res.write(`data: ${JSON.stringify(data)}\n\n`);
    } catch (error) {
      console.error('Error fetching stream metrics:', error);
    }
  };

  // Send immediately, then every 2 seconds
  sendMetrics();
  const intervalId = setInterval(sendMetrics, 2000);

  req.on('close', () => {
    clearInterval(intervalId);
  });
});

module.exports = router;
