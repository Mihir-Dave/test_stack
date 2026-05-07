import React, { useState, useEffect } from 'react';
import {
  Box, Flex, Heading, Text, Button, VStack, HStack, Input, Textarea,
  Select, Tag, IconButton, useToast, SimpleGrid, Badge, Checkbox, useColorModeValue
} from '@chakra-ui/react';
import { FiPlus, FiTrash2, FiShare2, FiEdit2 } from 'react-icons/fi';
import { getTemplates, createTemplate, deleteTemplate } from '../api';

const categories = ['Shipping', 'Returns', 'Technical Support', 'Billing', 'General Apology'];

const TemplateManager = () => {
  const [templates, setTemplates] = useState([]);
  const [loading, setLoading] = useState(true);
  
  const [isCreating, setIsCreating] = useState(false);
  const [newTemplate, setNewTemplate] = useState({
    name: '',
    category: 'Shipping',
    content: '',
    isShared: false
  });

  const toast = useToast();
  const cardBg = useColorModeValue('white', 'gray.800');
  const borderColor = useColorModeValue('gray.200', 'gray.700');

  useEffect(() => {
    loadTemplates();
  }, []);

  const loadTemplates = async () => {
    setLoading(true);
    try {
      const data = await getTemplates();
      setTemplates(data);
    } catch (error) {
      toast({ title: 'Error loading templates', status: 'error' });
    } finally {
      setLoading(false);
    }
  };

  const extractVariables = (content) => {
    const regex = /{{\s*(.*?)\s*}}/g;
    const vars = [];
    let match;
    while ((match = regex.exec(content)) !== null) {
      if (!vars.includes(match[1])) vars.push(match[1]);
    }
    return vars;
  };

  const handleSave = async () => {
    if (!newTemplate.name || !newTemplate.content) {
      toast({ title: 'Name and content are required', status: 'warning' });
      return;
    }
    
    try {
      const variables = extractVariables(newTemplate.content);
      await createTemplate({ ...newTemplate, variables });
      toast({ title: 'Template created', status: 'success' });
      setIsCreating(false);
      setNewTemplate({ name: '', category: 'Shipping', content: '', isShared: false });
      loadTemplates();
    } catch (error) {
      toast({ title: 'Failed to create template', status: 'error' });
    }
  };

  const handleDelete = async (id) => {
    try {
      await deleteTemplate(id);
      toast({ title: 'Template deleted', status: 'info' });
      loadTemplates();
    } catch (error) {
      toast({ title: 'Failed to delete', status: 'error' });
    }
  };

  return (
    <Box p={6} maxW="1200px" mx="auto">
      <Flex justify="space-between" align="center" mb={8}>
        <Box>
          <Heading size="lg">Response Templates</Heading>
          <Text color="gray.500">Create templates with {"{{variable_name}}"} syntax</Text>
        </Box>
        <Button leftIcon={<FiPlus />} colorScheme="purple" onClick={() => setIsCreating(!isCreating)}>
          {isCreating ? 'Cancel' : 'New Template'}
        </Button>
      </Flex>

      {isCreating && (
        <Box bg={cardBg} p={6} borderRadius="xl" boxShadow="md" mb={8} border={`1px solid ${borderColor}`}>
          <VStack spacing={4} align="stretch">
            <HStack>
              <Input 
                placeholder="Template Name (e.g., Shipping Delay Apology)" 
                value={newTemplate.name}
                onChange={(e) => setNewTemplate({...newTemplate, name: e.target.value})}
              />
              <Select 
                w="300px"
                value={newTemplate.category}
                onChange={(e) => setNewTemplate({...newTemplate, category: e.target.value})}
              >
                {categories.map(c => <option key={c} value={c}>{c}</option>)}
              </Select>
            </HStack>
            <Textarea 
              rows={4}
              placeholder="Hi {{customer_name}}, we apologize for the delay on your order {{order_number}}..."
              value={newTemplate.content}
              onChange={(e) => setNewTemplate({...newTemplate, content: e.target.value})}
            />
            <Flex justify="space-between" align="center">
              <Checkbox 
                colorScheme="purple"
                isChecked={newTemplate.isShared}
                onChange={(e) => setNewTemplate({...newTemplate, isShared: e.target.checked})}
              >
                Share with entire team
              </Checkbox>
              <Button colorScheme="purple" onClick={handleSave}>Save Template</Button>
            </Flex>
          </VStack>
        </Box>
      )}

      <SimpleGrid columns={{ base: 1, md: 2, lg: 3 }} spacing={6}>
        {templates.map(t => (
          <Box key={t.id} bg={cardBg} p={5} borderRadius="xl" boxShadow="sm" border={`1px solid ${borderColor}`}>
            <Flex justify="space-between" align="start" mb={3}>
              <Box>
                <Heading size="md" mb={1}>{t.name}</Heading>
                <Badge colorScheme="blue">{t.category}</Badge>
                {t.isShared && <Badge colorScheme="green" ml={2}><FiShare2 style={{display: 'inline'}}/> Shared</Badge>}
              </Box>
              <IconButton size="sm" colorScheme="red" variant="ghost" icon={<FiTrash2 />} onClick={() => handleDelete(t.id)} />
            </Flex>
            <Text color="gray.600" fontSize="sm" mb={4} noOfLines={3}>
              {t.content}
            </Text>
            {t.variables && t.variables.length > 0 && (
              <Box>
                <Text fontSize="xs" fontWeight="bold" color="gray.500" mb={1}>VARIABLES:</Text>
                <Flex flexWrap="wrap" gap={1}>
                  {t.variables.map(v => (
                    <Tag size="sm" key={v} colorScheme="purple">{"{{"}{v}{"}}"}</Tag>
                  ))}
                </Flex>
              </Box>
            )}
          </Box>
        ))}
      </SimpleGrid>
      
      {!loading && templates.length === 0 && (
        <Text textAlign="center" color="gray.500" mt={10}>No templates created yet.</Text>
      )}
    </Box>
  );
};

export default TemplateManager;
