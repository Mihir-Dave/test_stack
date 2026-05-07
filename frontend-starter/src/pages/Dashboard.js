// src/pages/Dashboard.js
import React, { useState, useEffect } from 'react';
import {
  Box,
  Flex,
  Grid,
  Heading,
  Text,
  Tab,
  TabList,
  TabPanel,
  TabPanels,
  Tabs,
  useColorModeValue,
  SimpleGrid,
  Button,
  Badge,
  Icon,
} from '@chakra-ui/react';
import { FiMessageCircle, FiUsers, FiClock, FiThumbsUp, FiAlertCircle } from 'react-icons/fi';
import { useAppData } from '../context/AppDataContext';
import ConversationList from '../components/ConversationList';
import MetricsCard from '../components/MetricsCard';

const Dashboard = () => {
  const { conversations, agents, loading, error } = useAppData();
  const [timeRange, setTimeRange] = useState('today');
  const [streamData, setStreamData] = useState(null);

  const cardBg = useColorModeValue('white', 'gray.800');

  // SSE Implementation for Real-Time Metrics Update (Every 2 seconds)
  useEffect(() => {
    const apiUrl = process.env.REACT_APP_API_URL || 'http://localhost:8080';
    const eventSource = new EventSource(`${apiUrl}/api/analytics/stream`);

    eventSource.onmessage = (event) => {
      try {
        const parsed = JSON.parse(event.data);
        if (parsed.activeConversations !== undefined) {
          setStreamData(parsed);
        }
      } catch (error) {
        console.error('Failed to parse SSE data:', error);
      }
    };

    eventSource.onerror = (error) => {
      console.error('SSE EventSource failed:', error);
      eventSource.close();
    };

    return () => {
      eventSource.close();
    };
  }, []);

  // Use StreamData if available, otherwise calculate from socket conversations as fallback
  const activeConversations = streamData?.activeConversations ?? conversations.filter(conv => conv.status === 'active').length;
  const escalatedConversations = streamData ? Math.round(streamData.escalationRate * streamData.activeConversations) : conversations.filter(conv => conv.status === 'escalated').length;
  const highAlertConversations = conversations.filter(conv => conv.alertLevel === 'high').length;
  
  const avgResponseTime = streamData?.avgResponseTime?.toFixed(1) + 's' || '12.4s';
  const sentimentPercentage = streamData?.avgSentiment 
    ? `${Math.round(streamData.avgSentiment * 100)}%`
    : (conversations.length > 0
      ? `${Math.round((conversations.reduce((sum, conv) => sum + (conv.metrics?.sentiment || 0), 0) / conversations.length) * 100)}%`
      : '0%');

  return (
    <Box>
      <Flex 
        direction={{ base: 'column', md: 'row' }} 
        justify="space-between" 
        align={{ base: 'flex-start', md: 'center' }} 
        mb={6}
        gap={4}
      >
        <Box>
          <Heading size="lg">Agent Supervisor Dashboard</Heading>
          <Text color="gray.500">Monitor and manage AI agent interactions</Text>
        </Box>
        
        <Flex gap={2} flexWrap="wrap">
          <Button
            size="sm"
            variant={timeRange === 'today' ? 'solid' : 'outline'}
            onClick={() => setTimeRange('today')}
          >
            Today
          </Button>
          <Button
            size="sm"
            variant={timeRange === 'week' ? 'solid' : 'outline'}
            onClick={() => setTimeRange('week')}
          >
            This Week
          </Button>
          <Button
            size="sm"
            variant={timeRange === 'month' ? 'solid' : 'outline'}
            onClick={() => setTimeRange('month')}
          >
            This Month
          </Button>
        </Flex>
      </Flex>
      
      <SimpleGrid columns={{ base: 1, sm: 2, lg: 4 }} spacing={4} mb={6}>
        <MetricsCard
          title="Active Conversations"
          value={activeConversations}
          icon={FiMessageCircle}
          change="Live SSE"
          changeType="increase"
          color="blue"
        />
        <MetricsCard
          title="Escalations"
          value={escalatedConversations}
          icon={FiAlertCircle}
          change="Live SSE"
          changeType={streamData?.escalationRate > 0.1 ? "increase" : "decrease"}
          color="orange"
        />
        <MetricsCard
          title="Avg Response Time"
          value={avgResponseTime}
          icon={FiClock}
          change="Live SSE"
          changeType="decrease"
          color="green"
        />
        <MetricsCard
          title="Customer Satisfaction"
          value={sentimentPercentage}
          icon={FiThumbsUp}
          change="Live SSE"
          changeType="increase"
          color="purple"
        />
      </SimpleGrid>
      
      <Tabs variant="enclosed" colorScheme="brand" isLazy>
        <TabList overflowX="auto" overflowY="hidden" whiteSpace="nowrap">
          <Tab>All Conversations</Tab>
          <Tab>
            Needs Attention{' '}
            {highAlertConversations > 0 && (
              <Badge ml={2} colorScheme="red" borderRadius="full">
                {highAlertConversations}
              </Badge>
            )}
          </Tab>
          <Tab>Agent Performance</Tab>
        </TabList>
        
        <TabPanels>
          <TabPanel px={{ base: 0, md: 4 }}>
            <Box overflowX="auto">
              <ConversationList 
                conversations={conversations}
                loading={loading.conversations}
                error={error.conversations}
              />
            </Box>
          </TabPanel>
          
          <TabPanel px={{ base: 0, md: 4 }}>
            <Box overflowX="auto">
              <ConversationList 
                conversations={conversations.filter(conv => conv.alertLevel === 'high')}
                loading={loading.conversations}
                error={error.conversations}
              />
            </Box>
          </TabPanel>
          
          <TabPanel px={{ base: 0, md: 4 }}>
            <SimpleGrid columns={{ base: 1, lg: 2 }} spacing={6}>
              {agents.map(agent => (
                <Box
                  key={agent.id}
                  bg={cardBg}
                  p={4}
                  borderRadius="lg"
                  boxShadow="sm"
                >
                  <Flex justify="space-between" align="center" mb={4}>
                    <Flex align="center">
                      <Box
                        w={3}
                        h={3}
                        borderRadius="full"
                        bg={agent.status === 'active' ? 'green.400' : 'gray.400'}
                        mr={3}
                      />
                      <Heading size="md">{agent.name}</Heading>
                    </Flex>
                    <Text fontSize="sm" color="gray.500">
                      {agent.model}
                    </Text>
                  </Flex>
                  
                  <SimpleGrid columns={2} spacing={4}>
                    <Box>
                      <Text color="gray.500" fontSize="sm">
                        Conversations
                      </Text>
                      <Text fontWeight="bold" fontSize="xl">
                        {agent.metrics?.conversations || 0}
                      </Text>
                    </Box>
                    <Box>
                      <Text color="gray.500" fontSize="sm">
                        Avg Response Time
                      </Text>
                      <Text fontWeight="bold" fontSize="xl">
                        {agent.metrics?.avgResponseTime || 0}s
                      </Text>
                    </Box>
                    <Box>
                      <Text color="gray.500" fontSize="sm">
                        Satisfaction
                      </Text>
                      <Text fontWeight="bold" fontSize="xl">
                        {agent.metrics?.satisfaction ? `${Math.round(agent.metrics.satisfaction * 100)}%` : 'N/A'}
                      </Text>
                    </Box>
                    <Box>
                      <Text color="gray.500" fontSize="sm">
                        Escalation Rate
                      </Text>
                      <Text fontWeight="bold" fontSize="xl">
                        {agent.metrics?.escalationRate ? `${Math.round(agent.metrics.escalationRate * 100)}%` : 'N/A'}
                      </Text>
                    </Box>
                  </SimpleGrid>
                </Box>
              ))}
            </SimpleGrid>
          </TabPanel>
        </TabPanels>
      </Tabs>
    </Box>
  );
};

export default Dashboard;