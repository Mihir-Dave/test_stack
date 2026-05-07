import React, { useState, useEffect } from 'react';
import {
  Box, Button, Flex, Heading, Select, Slider, SliderTrack,
  SliderFilledTrack, SliderThumb, Text, VStack, Checkbox,
  HStack, Input, Tag, TagLabel, TagCloseButton, useColorModeValue,
  useToast, Spinner, Center
} from '@chakra-ui/react';
import { useAppData } from '../context/AppDataContext';
import { updateAgentConfig } from '../api';

const AgentConfig = () => {
  const { agents, updateAgent } = useAppData();
  const toast = useToast();
  
  const [selectedAgentId, setSelectedAgentId] = useState('');
  const [currentConfig, setCurrentConfig] = useState(null);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (agents.length > 0 && !selectedAgentId) {
      setSelectedAgentId(agents[0].id);
    }
  }, [agents, selectedAgentId]);

  useEffect(() => {
    if (selectedAgentId) {
      const agent = agents.find(a => a.id === selectedAgentId);
      if (agent) {
        // Deep copy to avoid mutating context directly before save
        setCurrentConfig(JSON.parse(JSON.stringify(agent)));
      }
    }
  }, [selectedAgentId, agents]);

  const handleReset = () => {
    const agent = agents.find(a => a.id === selectedAgentId);
    if (agent) {
      setCurrentConfig(JSON.parse(JSON.stringify(agent)));
    }
  };

  const handleSave = async () => {
    if (!currentConfig) return;
    setIsSaving(true);
    try {
      const payload = {
        parameters: currentConfig.parameters,
        capabilities: currentConfig.capabilities.map(c => ({ id: c.id, enabled: c.enabled })),
        knowledgeBases: currentConfig.knowledgeBases.map(kb => ({ id: kb.id, enabled: kb.enabled })),
        escalationThresholds: currentConfig.escalationThresholds
      };
      
      const response = await updateAgentConfig(selectedAgentId, payload);
      updateAgent(selectedAgentId, response.agent);
      
      toast({
        title: "Configuration Saved",
        description: "Agent configuration has been successfully updated.",
        status: "success",
        duration: 3000,
        isClosable: true,
      });
    } catch (error) {
      toast({
        title: "Error saving configuration",
        status: "error",
        duration: 3000,
      });
    } finally {
      setIsSaving(false);
    }
  };

  const toggleCapability = (index) => {
    const newConfig = { ...currentConfig };
    newConfig.capabilities[index].enabled = !newConfig.capabilities[index].enabled;
    setCurrentConfig(newConfig);
  };

  const toggleKB = (index) => {
    const newConfig = { ...currentConfig };
    newConfig.knowledgeBases[index].enabled = !newConfig.knowledgeBases[index].enabled;
    setCurrentConfig(newConfig);
  };

  const updateParameter = (key, value) => {
    setCurrentConfig(prev => ({
      ...prev,
      parameters: { ...prev.parameters, [key]: value }
    }));
  };

  const cardBg = useColorModeValue('white', 'gray.800');
  const borderColor = useColorModeValue('gray.200', 'gray.700');

  if (!currentConfig) {
    return (
      <Center p={20}>
        <Spinner size="xl" />
      </Center>
    );
  }

  return (
    <Box p={10} maxW="1000px" mx="auto">
      <Flex justify="space-between" align="center" mb={8}>
        <Heading fontSize="2xl">Configure AI Agent</Heading>
        <HStack>
          <Button variant="outline" onClick={handleReset} isDisabled={isSaving}>Reset</Button>
          <Button colorScheme="purple" onClick={handleSave} isLoading={isSaving}>Save Changes</Button>
        </HStack>
      </Flex>

      <Box bg={cardBg} p={8} borderRadius="xl" boxShadow="lg" border={`1px solid ${borderColor}`}>
        <Box mb={8}>
          <Text fontSize="lg" fontWeight="semibold" mb={2}>Select Agent</Text>
          <Select 
            size="lg" 
            value={selectedAgentId} 
            onChange={(e) => setSelectedAgentId(e.target.value)} 
            maxW="300px"
          >
            {agents.map(agent => (
              <option key={agent.id} value={agent.id}>{agent.name}</option>
            ))}
          </Select>
        </Box>

        <Flex flexWrap="wrap" gap={8} mb={8}>
          <Box flex="1" minW="220px">
            <Text fontSize="md" mb={2}>Temperature</Text>
            <Slider 
              value={currentConfig.parameters?.temperature || 0} 
              onChange={(val) => updateParameter('temperature', val)} 
              min={0} max={1} step={0.01}
            >
              <SliderTrack><SliderFilledTrack bg="purple.500" /></SliderTrack>
              <SliderThumb />
            </Slider>
            <Text fontSize="sm" color="gray.600" mt={1}>{currentConfig.parameters?.temperature?.toFixed(2)}</Text>
          </Box>

          <Box flex="1" minW="220px">
            <Text fontSize="md" mb={2}>Top-p</Text>
            <Slider 
              value={currentConfig.parameters?.top_p || 0} 
              onChange={(val) => updateParameter('top_p', val)} 
              min={0} max={1} step={0.01}
            >
              <SliderTrack><SliderFilledTrack bg="purple.500" /></SliderTrack>
              <SliderThumb />
            </Slider>
            <Text fontSize="sm" color="gray.600" mt={1}>{currentConfig.parameters?.top_p?.toFixed(2)}</Text>
          </Box>

          <Box>
            <Text fontSize="md" mb={2}>Max Tokens</Text>
            <Input
              type="number"
              value={currentConfig.parameters?.max_tokens || 0}
              size="lg"
              onChange={(e) => updateParameter('max_tokens', Number(e.target.value))}
              w="120px"
            />
          </Box>
        </Flex>

        <Box mb={8}>
          <Text fontSize="lg" fontWeight="semibold" mb={2}>Capabilities</Text>
          <HStack spacing={4} wrap="wrap">
            {currentConfig.capabilities?.map((cap, idx) => (
              <Tag
                key={cap.id}
                size="lg"
                variant={cap.enabled ? 'solid' : 'outline'}
                colorScheme="purple"
                cursor="pointer"
                onClick={() => toggleCapability(idx)}
              >
                <TagLabel>{cap.name}</TagLabel>
                {cap.enabled && <TagCloseButton as="span" onClick={() => {}} />}
              </Tag>
            ))}
          </HStack>
        </Box>

        <Box mb={8}>
          <Text fontSize="lg" fontWeight="semibold" mb={2}>Knowledge Base Access</Text>
          <VStack align="start" spacing={3}>
            {currentConfig.knowledgeBases?.map((kb, idx) => (
              <Checkbox
                key={kb.id}
                isChecked={kb.enabled}
                onChange={() => toggleKB(idx)}
                colorScheme="purple"
              >
                {kb.name}
              </Checkbox>
            ))}
          </VStack>
        </Box>

        <Box>
          <Text fontSize="lg" fontWeight="semibold" mb={2}>Escalation Thresholds</Text>
          <Flex align="center" gap={4} wrap="wrap">
            <HStack>
              <Text>Low Confidence (below)</Text>
              <Input
                type="number" step="0.1" size="sm" w="80px"
                value={currentConfig.escalationThresholds?.lowConfidence || 0}
                onChange={(e) => setCurrentConfig(prev => ({
                  ...prev, escalationThresholds: { ...prev.escalationThresholds, lowConfidence: Number(e.target.value) }
                }))}
              />
            </HStack>
            <HStack>
              <Text>Response Time > </Text>
              <Input
                type="number" size="sm" w="80px"
                value={currentConfig.escalationThresholds?.responseTime || 0}
                onChange={(e) => setCurrentConfig(prev => ({
                  ...prev, escalationThresholds: { ...prev.escalationThresholds, responseTime: Number(e.target.value) }
                }))}
              />
              <Text>sec</Text>
            </HStack>
          </Flex>
        </Box>
      </Box>
    </Box>
  );
};

export default AgentConfig;
