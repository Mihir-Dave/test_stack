import React, { useEffect, useState } from 'react';
import {
  Box, Heading, SimpleGrid, Text, VStack, HStack, Stat,
  StatLabel, StatNumber, StatHelpText, StatArrow, useColorModeValue,
  Spinner, Center
} from '@chakra-ui/react';
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer
} from 'recharts';
import { getAnalyticsOverview } from '../api';

const Analysis = () => {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  
  const cardBg = useColorModeValue('white', 'gray.800');
  const borderColor = useColorModeValue('gray.200', 'gray.700');

  useEffect(() => {
    const fetchAnalytics = async () => {
      try {
        const result = await getAnalyticsOverview({ timeRange: 'week' });
        setData(result);
      } catch (err) {
        console.error("Failed to fetch analytics", err);
      } finally {
        setLoading(false);
      }
    };
    fetchAnalytics();
  }, []);

  if (loading) {
    return (
      <Center p={20}>
        <Spinner size="xl" color="purple.500" />
      </Center>
    );
  }

  if (!data) {
    return (
      <Center p={20}>
        <Text fontSize="lg" color="red.500">Failed to load analytics data.</Text>
      </Center>
    );
  }

  return (
    <Box p={8} maxW="1400px" mx="auto">
      <Heading fontSize="3xl" mb={8} color="gray.700">Analytics Dashboard</Heading>

      <SimpleGrid columns={{ base: 1, md: 2, lg: 4 }} spacing={6} mb={10}>
        <Stat bg={cardBg} p={6} borderRadius="xl" boxShadow="md" border={`1px solid ${borderColor}`}>
          <StatLabel fontSize="md" color="gray.500">Active Conversations</StatLabel>
          <StatNumber fontSize="3xl">{data.activeConversations}</StatNumber>
          <StatHelpText>
            <StatArrow type="increase" />
            12% since last week
          </StatHelpText>
        </Stat>

        <Stat bg={cardBg} p={6} borderRadius="xl" boxShadow="md" border={`1px solid ${borderColor}`}>
          <StatLabel fontSize="md" color="gray.500">Avg Response Time</StatLabel>
          <StatNumber fontSize="3xl">{data.avgResponseTime?.toFixed(1)}s</StatNumber>
          <StatHelpText>
            <StatArrow type="decrease" />
            5% improvement
          </StatHelpText>
        </Stat>

        <Stat bg={cardBg} p={6} borderRadius="xl" boxShadow="md" border={`1px solid ${borderColor}`}>
          <StatLabel fontSize="md" color="gray.500">Avg Sentiment</StatLabel>
          <StatNumber fontSize="3xl">{data.avgSentiment?.toFixed(2)}</StatNumber>
          <StatHelpText>
            <StatArrow type="increase" />
            0.05 since last week
          </StatHelpText>
        </Stat>

        <Stat bg={cardBg} p={6} borderRadius="xl" boxShadow="md" border={`1px solid ${borderColor}`}>
          <StatLabel fontSize="md" color="gray.500">Escalation Rate</StatLabel>
          <StatNumber fontSize="3xl">{(data.escalationRate * 100).toFixed(1)}%</StatNumber>
          <StatHelpText>
            <StatArrow type="decrease" />
            2% since last week
          </StatHelpText>
        </Stat>
      </SimpleGrid>

      <SimpleGrid columns={{ base: 1, xl: 2 }} spacing={8}>
        {/* Conversations Trend */}
        <Box bg={cardBg} p={6} borderRadius="xl" boxShadow="md" border={`1px solid ${borderColor}`}>
          <Text fontSize="xl" fontWeight="bold" mb={6}>Conversation Volume</Text>
          <Box h="300px">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={data.trends?.conversations}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="date" tick={{ fill: '#718096' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fill: '#718096' }} axisLine={false} tickLine={false} />
                <Tooltip 
                  contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px rgba(0,0,0,0.1)' }} 
                />
                <Legend />
                <Line 
                  type="monotone" 
                  dataKey="count" 
                  name="Conversations"
                  stroke="#805AD5" 
                  strokeWidth={3} 
                  dot={{ r: 4, strokeWidth: 2 }} 
                  activeDot={{ r: 6 }} 
                />
              </LineChart>
            </ResponsiveContainer>
          </Box>
        </Box>

        {/* Sentiment Trend */}
        <Box bg={cardBg} p={6} borderRadius="xl" boxShadow="md" border={`1px solid ${borderColor}`}>
          <Text fontSize="xl" fontWeight="bold" mb={6}>Customer Sentiment</Text>
          <Box h="300px">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={data.trends?.sentiment}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="date" tick={{ fill: '#718096' }} axisLine={false} tickLine={false} />
                <YAxis domain={[0, 1]} tick={{ fill: '#718096' }} axisLine={false} tickLine={false} />
                <Tooltip 
                  contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px rgba(0,0,0,0.1)' }} 
                />
                <Legend />
                <Line 
                  type="monotone" 
                  dataKey="value" 
                  name="Sentiment Score"
                  stroke="#38A169" 
                  strokeWidth={3} 
                  dot={{ r: 4, strokeWidth: 2 }} 
                  activeDot={{ r: 6 }} 
                />
              </LineChart>
            </ResponsiveContainer>
          </Box>
        </Box>

        {/* Response Time Trend */}
        <Box bg={cardBg} p={6} borderRadius="xl" boxShadow="md" border={`1px solid ${borderColor}`}>
          <Text fontSize="xl" fontWeight="bold" mb={6}>Average Response Time (s)</Text>
          <Box h="300px">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={data.trends?.responseTime}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="date" tick={{ fill: '#718096' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fill: '#718096' }} axisLine={false} tickLine={false} />
                <Tooltip 
                  contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px rgba(0,0,0,0.1)' }} 
                />
                <Legend />
                <Line 
                  type="monotone" 
                  dataKey="value" 
                  name="Response Time"
                  stroke="#DD6B20" 
                  strokeWidth={3} 
                  dot={{ r: 4, strokeWidth: 2 }} 
                  activeDot={{ r: 6 }} 
                />
              </LineChart>
            </ResponsiveContainer>
          </Box>
        </Box>

        {/* Escalation Trend */}
        <Box bg={cardBg} p={6} borderRadius="xl" boxShadow="md" border={`1px solid ${borderColor}`}>
          <Text fontSize="xl" fontWeight="bold" mb={6}>Escalation Rate</Text>
          <Box h="300px">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={data.trends?.escalations}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="date" tick={{ fill: '#718096' }} axisLine={false} tickLine={false} />
                <YAxis domain={[0, 1]} tick={{ fill: '#718096' }} axisLine={false} tickLine={false} tickFormatter={(val) => `${(val*100).toFixed(0)}%`} />
                <Tooltip 
                  contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px rgba(0,0,0,0.1)' }} 
                  formatter={(val) => `${(val*100).toFixed(1)}%`}
                />
                <Legend />
                <Line 
                  type="monotone" 
                  dataKey="value" 
                  name="Escalation %"
                  stroke="#E53E3E" 
                  strokeWidth={3} 
                  dot={{ r: 4, strokeWidth: 2 }} 
                  activeDot={{ r: 6 }} 
                />
              </LineChart>
            </ResponsiveContainer>
          </Box>
        </Box>
      </SimpleGrid>
    </Box>
  );
};

export default Analysis;
